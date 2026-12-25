// 練習する木の一覧（下の TREES）と、もみじ・かし・まてばしいの骨組み。ケヤキの骨組みは keyaki.js、松は部品の形をそのまま使う。
// 骨組みは、高さを1とした線の集まりで、部品（treegen.js）が枝と葉を付ける。
// 線を足すときは最後に足す（途中に入れると枝の番号がずれ、端末に残した切り口が別の枝に付く）。
function boneMaker(seed) {
  let s = seed >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const j = (a) => (rnd() - 0.5) * 2 * a
  const out = []
  // 一本の枝。open は真上からの開き（出始め→先）、wave はくねり
  function arc(len, az, o0, o1, n, wave, lift) {
    const pts = [], w1 = rnd() * 6, w2 = rnd() * 6, d = len / n
    let x = 0, y = 0, z = 0
    for (let i = 1; i <= n; i++) {
      const t = i / n, a = az + wave * Math.sin(w1 + t * 6)
      const o = o0 + (o1 - o0) * Math.sin(t * Math.PI * 0.5) + wave * 0.6 * Math.sin(w2 + t * 8) - lift * Math.max(0, t - 0.7)
      x += d * Math.sin(o) * Math.cos(a); z += d * Math.sin(o) * Math.sin(a); y += d * Math.cos(o)
      pts.push([+x.toFixed(4), +y.toFixed(4), +z.toFixed(4)])
    }
    return pts
  }
  const add = (parent, t, len, az, o0, o1, { n = 7, wave = 0.08, lift = 0.3, width = 1.25, taper = 0.07, shoots = 4, reach = 1 } = {}) => {
    const id = out.length + 1
    out.push({ id, parent, path: [], t: Math.min(0.985, t), points: arc(len, az, o0, o1, n, wave, lift), width, taper, shoots, reach, foliage: 1, variation: id })
    return id
  }
  return { rnd, j, add, out }
}

// イロハモミジ：低い所で分かれ、くねりながら横へ広がる。枝は向かい合わせ（対生）に出て、水平な段になる
function momijiSketch(seed) {
  const { j, add, out } = boneMaker(seed)
  const trunk = { points: [[0.004, 0.06, 0], [0.014, 0.12, 0.004], [0.028, 0.19, 0.012], [0.05, 0.31, 0.03], [0.07, 0.44, 0.025], [0.05, 0.57, -0.02], [0.03, 0.71, -0.04], [0.05, 0.85, -0.02]], width: 1, taper: 0.06, shoots: 0, foliage: 0 }
  const stems = [[0.19, 0.66, 2.75, 0.75, 0.72], [0.25, 0.7, 4.6, 0.7, 0.68], [0.32, 0.62, 1.25, 0.72, 0.74], [0.42, 0.52, 5.9, 0.72, 0.7]].map(([t, len, az, o0, o1]) =>
    ({ id: add(0, t, len, az, o0, o1, { n: 11, wave: 0.2, lift: 0.5, width: 1.4, taper: 0.06, shoots: 3, reach: 0.7 }), len, az }))
  stems.push({ id: 0, len: 0.66, az: 0.1, trunk: true })
  for (const m of stems) {
    // 枝先は向かい合う2本に分かれて終わる
    for (const side of [1, -1]) add(m.id, 0.955 + side * 0.01, m.len * 0.2, m.az + side * 0.9, 0.85, 1.15, { n: 5, wave: 0.14, lift: 0.5, width: 1.5, shoots: 4, reach: 1.1 })
    for (let k = 0; k < 4; k++) {
      const t = m.trunk ? 0.46 + 0.135 * k + j(0.012) : 0.26 + 0.185 * k + j(0.025), len = m.len * (0.6 - 0.105 * k)
      for (const side of [1, -1]) {
        const long = (k + (side > 0 ? 0 : 1)) % 2 ? 1 : 0.74, L = len * long * (1 + j(0.08)), az = m.az + side * (m.trunk ? 1.57 : 1.2) + (k % 2 ? 0.45 : -0.1) + j(0.18)
        const mid = add(m.id, t + side * 0.004, L, az, 1.0 + j(0.1), 1.36 + j(0.08), { n: 7, wave: 0.16, lift: 0.55, shoots: 5, reach: 1.05 })
        if (L > 0.17) for (const s2 of [1, -1]) add(mid, 0.5 + j(0.06), L * (0.54 + j(0.06)), az + s2 * (0.8 + j(0.2)), 1.12 + j(0.1), 1.36 + j(0.08), { n: 5, wave: 0.14, lift: 0.55, width: 1.35, shoots: 4, reach: 1.15 })
      }
    }
  }
  return { trunk, branches: out }
}

// シラカシ：幹が通り、枝が斜め上へ立つ。縦に長い卵形で、枝が込みやすい
function kashiSketch(seed) {
  const { j, add, out } = boneMaker(seed)
  const trunk = { points: [[0.002, 0.1, 0], [-0.004, 0.22, 0.004], [0.004, 0.36, 0.01], [0.012, 0.5, 0.004], [0.004, 0.64, -0.008], [-0.012, 0.78, -0.004], [-0.004, 0.94, 0.01]], width: 1, taper: 0.05, shoots: 0, foliage: 0 }
  const G = 2.39996
  for (const [t, az] of [[0.9, 0.6], [0.95, 3.4], [0.975, 5.2]]) add(0, t, 0.12, az, 0.35, 0.6, { n: 5, width: 1.7, shoots: 4, reach: 1.1 })
  // 途中から立つ、芯と競う枝
  const rivals = [[0.42, 0.42, 1.1], [0.56, 0.33, 4.0]].map(([t, len, az]) => ({ id: add(0, t, len, az, 0.42, 0.2, { n: 9, width: 1.5, shoots: 4, reach: 0.8 }), len, az }))
  const mids = []
  for (let k = 0; k < 21; k++) {
    const u = k / 20, t = 0.2 + 0.68 * u + j(0.012), len = 0.39 * Math.sin(Math.PI * (0.26 + 0.62 * u)) * (1 + j(0.12)), az = k * G + j(0.25)
    mids.push({ id: add(0, t, len, az, 1.0 - 0.25 * u + j(0.08), 0.62 - 0.1 * u + j(0.08), { n: 8, wave: 0.09, lift: 0.3, width: 1.25, shoots: 5, reach: 0.95 }), len, az })
  }
  for (const m of rivals) for (let k = 0; k < 4; k++) mids.push({ id: add(m.id, 0.35 + 0.17 * k, m.len * (0.5 - 0.07 * k), m.az + k * G, 0.85, 0.5, { shoots: 4 }), len: m.len * 0.4, az: m.az + k * G })
  for (const m of mids) if (m.len > 0.17) for (const [t, side, f] of [[0.38, 1, 0.55], [0.62, -1, 0.42]])
    add(m.id, t + j(0.05), m.len * f * (1 + j(0.12)), m.az + side * (0.75 + j(0.2)), 0.85 + j(0.1), 0.55 + j(0.1), { n: 6, width: 1.3, shoots: 4, reach: 1.05 })
  return { trunk, branches: out }
}

// マテバシイ：根元近くから何本も立ち、丸く広がる。太い枝先に枝が車のように集まって出る
function matebaSketch(seed) {
  const { j, add, out } = boneMaker(seed)
  const trunk = { points: [[0.004, 0.05, 0], [0.012, 0.11, 0.004], [0.03, 0.2, 0.012], [0.055, 0.33, 0.02], [0.07, 0.47, 0.012], [0.09, 0.62, 0.004], [0.1, 0.78, 0.016], [0.12, 0.92, 0.02]], width: 1, taper: 0.06, shoots: 0, foliage: 0 }
  const stems = [[0.1, 0.8, 2.6, 0.5, 0.46], [0.13, 0.78, 4.2, 0.46, 0.44], [0.16, 0.74, 1.2, 0.5, 0.48], [0.2, 0.72, 5.5, 0.44, 0.4], [0.3, 0.6, 3.4, 0.22, 0.16]].map(([t, len, az, o0, o1]) =>
    ({ id: add(0, t, len, az, o0, o1, { n: 11, wave: 0.1, lift: 0.3, width: 1.5, taper: 0.07, shoots: 2, reach: 0.6 }), len, az }))
  stems.push({ id: 0, len: 0.78, az: 0.3, trunk: true })
  for (const m of stems) [[0.4, 0.42], [0.62, 0.34], [0.82, 0.25], [0.96, 0.17]].forEach(([t0, f], k) => {
    const t = m.trunk ? 0.46 + t0 * 0.52 : t0, turn = k * 1.1 + j(0.3)
    for (let w = 0; w < 3; w++) {
      const L = m.len * f * 1.08 * [1, 0.84, 0.7][(w + k) % 3] * (1 + j(0.08)), az = m.az + turn + (w * Math.PI * 2) / 3 + j(0.2)
      const mid = add(m.id, t + w * 0.008, L, az, 0.95 + j(0.1), 0.88 + j(0.1), { n: 6, wave: 0.09, lift: 0.7, width: 1.4, taper: 0.1, shoots: 4, reach: 0.9 })
      if (L > 0.19) for (let q = 0; q < 2; q++) add(mid, 0.66 + q * 0.03, L * (0.5 + j(0.06)), az + (q ? -1 : 1) * (0.95 + j(0.2)), 0.85, 0.7, { n: 5, lift: 0.7, width: 1.5, taper: 0.12, shoots: 3, reach: 0.95 })
    }
  })
  return { trunk, branches: out }
}

// 練習する木。木を増やすときは、ここに1つ足し、nobi.js に伸び方と説明を足す。
// thin は何本に1本を間引くか（0は間引かない）、far は全体を見たときに見せる枝の細かさ（大きいほど太い枝だけ）、leaf は最初から葉を付けるか
const SMOOTH = { resolution: 256, curveRes: 0.6, ringRes: 0.6 }
const TREES = [
  { id: 'keyaki', name: 'ケヤキ', note: '落葉樹・約12m。ほうき状に開く', recipe: KEYAKI, sketch: () => keyakiSketch(12), thin: { core: 3, sub: 3, shoot: 4 }, far: 1.05 },
  { id: 'momiji', name: 'モミジ', note: '落葉樹・約6m。横へ段になって広がる', recipe: { ...SMOOTH, species: 'Japanese Maple', seed: 7, height: 6, radius: 0.13, density: 0.6, leaf: '#6a9a3c', tips: '#9dbf58' }, sketch: () => momijiSketch(4), thin: { core: 0, sub: 0, shoot: 3 }, far: 1.05 },
  { id: 'kashi', name: 'シラカシ', note: '常緑樹・約10m。縦に長い卵形', recipe: { ...SMOOTH, species: 'Japanese Evergreen Oak', seed: 7, height: 10, radius: 0.17, density: 0.6 }, sketch: () => kashiSketch(4), thin: { core: 0, sub: 0, shoot: 5 }, far: 1.05 },
  { id: 'matsu', name: 'クロマツ', note: '常緑樹・約7m。棚を作って段々にする', recipe: { ...SMOOTH, species: 'Japanese Black Pine', seed: 7, height: 7, radius: 0.2 }, thin: { core: 0, sub: 0, shoot: 0 }, far: 1.05, leaf: true },
  { id: 'mateba', name: 'マテバシイ', note: '常緑樹・約8m。何本も立ち、丸く茂る', recipe: { ...SMOOTH, species: 'Japanese Blue Oak', seed: 7, height: 8, radius: 0.22, density: 0.55, leafSize: 0.25, leaf: '#35683a', tips: '#6d9a4c' }, sketch: () => matebaSketch(4), thin: { core: 0, sub: 0, shoot: 5 }, far: 1.6 },
]
