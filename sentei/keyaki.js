// ケヤキの骨組み。seed を変えると別の枝ぶりになる。高さを1とした線の集まりで、部品（treegen.js）が枝と葉を付ける。
// 幹は3〜4mで何本もの立ち枝に分かれ、上へいくほど外へ弓なりに開く「ほうき状」にする。
function keyakiSketch(seed) {
  let s = seed >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const j = (a) => (rnd() - 0.5) * 2 * a
  const out = []
  let id = 0
  // 上へ立ち、先で外へ開いて最後にふわっと上がる一本の枝
  function arc(len, az, open0, open1, n = 9) {
    const pts = []
    let x = 0, y = 0, z = 0, a = az
    const w1 = rnd() * 6, w2 = rnd() * 6
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const open = open0 + (open1 - open0) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) - 0.16 * Math.max(0, t - 0.75) * 4 * 0.6
      a = az + 0.16 * Math.sin(w1 + t * 5)
      const o = open + 0.07 * Math.sin(w2 + t * 7)
      const d = len / n
      x += d * Math.sin(o) * Math.cos(a); z += d * Math.sin(o) * Math.sin(a); y += d * Math.cos(o)
      pts.push([+x.toFixed(4), +y.toFixed(4), +z.toFixed(4)])
    }
    return pts
  }
  function add(parent, t, len, az, o0, o1, opt) {
    out.push({ id: ++id, parent, path: [], t, points: arc(len, az, o0, o1, opt.n), width: opt.width, taper: opt.taper, shoots: opt.shoots, reach: opt.reach, foliage: opt.foliage ?? 1, variation: id })
    return id
  }
  const trunk = { points: [[0, 0.09, 0], [0.004, 0.19, -0.003], [0.012, 0.28, -0.012], [0.03, 0.4, -0.02], [0.054, 0.53, -0.022], [0.064, 0.66, -0.006], [0.054, 0.79, 0.014], [0.064, 0.92, 0.034]], width: 1, taper: 0.05, shoots: 0, foliage: 0 }
  const G = 2.39996
  // 立ち枝（大枝）
  const leaders = [[0.235, 0.74], [0.265, 0.72], [0.295, 0.7], [0.33, 0.66], [0.385, 0.58]]
  const az0 = 2.6
  const CORE = 0.97 / 0.92 // 芯の長さを変えても、立ち枝の出る高さは変えない
  const mains = leaders.map(([t, len], i) => {
    const az = az0 + (i * 2 * Math.PI) / 5 * 2 + j(0.18)
    return { id: add(0, t * CORE, len * (1 + j(0.05)), az, 0.36 + j(0.05), 0.62 + j(0.07), { n: 12, width: 1.25, taper: 0.06, shoots: 5, reach: 0.72 }), az, len, o: 0.5 }
  })
  mains.push({ id: 0, az: az0 + 1, len: 0.72, o: 0.2, trunk: true })
  // 枝先：先端がとがって終わらないよう、先で二つに分ける
  for (const m of mains) for (const [t, w] of [[0.86, 1], [0.94, -1]])
    add(m.id, t, m.len * 0.17, m.az + w * 0.8, m.o * 0.6 + 0.15, 0.7, { n: 5, width: 1.6, taper: 0.1, shoots: 4, reach: 1.1 })
  // 中枝：外側と左右へ振り分け、先へいくほど短く
  for (const m of mains) {
    const n = m.trunk ? 9 : 5
    for (let k = 0; k < n; k++) {
      const t = m.trunk ? 0.47 + 0.46 * (k + j(0.2)) / n : 0.24 + 0.7 * (k + 0.3 + j(0.2)) / n
      const len = m.len * (0.6 - (m.trunk ? 0.27 : 0.34) * (k / n)) * (1 + j(0.12))
      const side = m.trunk ? k * G + 1 : m.az + (k % 2 ? 1 : -1) * (1 + j(0.35))
      const mid = add(m.id, t, len, side, m.o * 0.95 + j(0.08), 0.86 + j(0.12), { n: 8, width: 1.25, taper: 0.07, shoots: 5, reach: 0.95 })
      // 小枝：中枝からもう一段
      const c = len > (m.trunk ? 0.25 : 0.2) ? 2 : 1
      for (let q = 0; q < c; q++)
        add(mid, 0.3 + 0.36 * (q + 0.4 + j(0.2)) / c, len * (0.6 - 0.1 * q), side + (q % 2 ? 1 : -1) * (0.7 + j(0.3)), 0.55 + j(0.12), 0.9 + j(0.16), { n: 6, width: 1.35, taper: 0.08, shoots: 4, reach: 1.05 })
    }
  }
  return { trunk, branches: out }
}

const KEYAKI = { species: 'Japanese Zelkova', seed: 7, height: 12, radius: 0.3, resolution: 256, curveRes: 0.6, ringRes: 0.6, density: 0.55, leaf: '#5f8f3a', tips: '#93b84f' }
