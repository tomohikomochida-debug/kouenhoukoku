// 切ったあと、1年でどう伸びるかのルール。ここの数字を変えると伸び方が変わる。
// 長さと太さの単位は m（太さは半径）。向き ang は、枝の上側を0としたまわりの角度。
const NOBI = {
  lastYear: 3, // 何年後まで進められるか
  color: ['#62a51f', '#1f74dc', '#b03fc6'], // 1年目・2年目・3年目に伸びた枝の色
  third: 1 / 3, // 残した枝が切り口の何倍以上の太さなら、先に立って伸びるか
  leafLimit: 0.25, // 1年で落としてよい葉の割合。これを超えると胴吹きが増える
  radius: (len) => 0.002 + len * 0.007, // 伸びた枝の付け根の太さ
  // 枝の種類ごとの向き：[出始めの 枝なり, 外向き, 伸びた先の 枝なり, 外向き, 上向き]
  way: {
    stop: [0.75, 0.7, 0.25, 0.28, 0.95], // 途中で止めた所から立つ枝
    thin: [0.75, 0.7, 0.3, 0.3, 0.9], // 残した枝が細すぎて吹いた枝
    lead: [1, 0.12, 0.8, 0.08, 0.35], // 残した枝の先の伸び
    base: [0.3, 0.9, 0.15, 0.4, 1], // 付け根で抜いた所のまわりの胴吹き
    flush: [0.25, 0.95, 0.1, 0.4, 1], // 切りすぎたときの幹・大枝の胴吹き
    next: [1, 0.05, 0.75, 0.1, 0.4], // 去年の枝の先の伸び
    side: [0.7, 0.75, 0.6, 0.45, 0.35], // 去年の枝から出る横枝
  },
}

// 同じ切り方なら、いつも同じ伸び方になるさいころ
function nobiDice(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 途中で止めた所：先の芽がなくなり、切り口に近い芽がいっせいに立つ。
// 太い枝ほど本数が多く長い。切り口に近い芽と、枝の上側の芽ほど強い。
function nobiStop(R, power, dice, share = 1) {
  const n = Math.max(2, Math.round(Math.min(8, 3 + 35 * R) * share))
  return Array.from({ length: n }, (_, k) => {
    const ang = k * 2.4 + (dice() - 0.5) * 0.8, up = 0.5 + 0.5 * Math.cos(ang)
    const len = Math.min(2, (0.45 + 11 * R) * power) * (1 - 0.07 * k) * (0.8 + 0.35 * dice()) * (0.65 + 0.5 * up) * Math.sqrt(share)
    return { down: 0.05 + k * 0.08 + dice() * 0.04, ang, len }
  })
}

// 残した枝の先の伸び：流れを引き継いで、すなおに伸びる
const nobiLead = (power, dice) => 0.4 * power * (0.8 + 0.5 * dice())

// 付け根で抜いた所：ほとんど出ない。太い枝を抜いた所だけ、まわりから少し吹く
function nobiBase(R, power, dice) {
  const n = R > 0.06 ? 2 : R > 0.035 ? 1 : 0
  return Array.from({ length: n }, (_, k) => ({ along: (k ? -1 : 1) * R * 1.6, ang: (dice() - 0.5) * 2.4, len: (0.3 + 0.3 * dice()) * power }))
}

// 葉を落としすぎたとき：幹や大枝に出る胴吹きの本数
const nobiFlush = (loss) => (loss <= NOBI.leafLimit ? 0 : Math.min(70, Math.round((loss - NOBI.leafLimit) * 130)))
