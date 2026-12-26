// 練習する木の一覧（下の TREES）と、ケヤキ以外の骨組み。ケヤキの骨組みは keyaki.js。
// 骨組みは高さを1とした線の集まりで、部品（treegen.js）が枝と葉を付ける。植えて年数のたった木の写真から、樹冠の輪郭（枝張り÷樹高、葉の下がり、ふくらむ高さ）と
// 幹の分かれ方を取り、輪郭まで枝を届かせる。太さは、その枝の先に付く枝の数で決める（元が太く、分かれるたびに細くなる）。
// 長さはすべて、樹高を1とした割合。線を足すときは最後に足す（途中に入れると枝の番号がずれ、端末に残した切り口が別の枝に付く）。
function boneMaker(seed, trunkRadius) {
  let s = seed >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const j = (a) => (rnd() - 0.5) * 2 * a
  const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len: (a) => Math.hypot(...a), unit: (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l) }, dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mix: (a, b, k) => a.map((x, i) => x + (b[i] - x) * k) }
  // 向き：az はまわりの角度、open は真上からの開き
  const dir = (az, open) => [Math.sin(open) * Math.cos(az), Math.cos(open), Math.sin(open) * Math.sin(az)]
  const limbs = []
  // 折れ線を、同じ長さの刻みに直す
  function even(path, n) {
    const d = [0]
    for (let i = 1; i < path.length; i++) d.push(d[i - 1] + V.len(V.sub(path[i], path[i - 1])))
    const total = d.at(-1)
    return Array.from({ length: n + 1 }, (_, k) => {
      const want = (total * k) / n
      let i = 1
      while (i < path.length - 1 && d[i] < want) i++
      return V.mix(path[i - 1], path[i], (want - d[i - 1]) / (d[i] - d[i - 1] || 1))
    })
  }
  const at = (m, t) => {
    const n = m.pts.length - 1, q = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(q)
    return { p: V.mix(m.pts[i], m.pts[i + 1], q - i), d: V.unit(V.sub(m.pts[i + 1], m.pts[i])) }
  }
  const length = (pts) => pts.slice(1).reduce((a, p, i) => a + V.len(V.sub(p, pts[i])), 0)
  function trunk(points) {
    const path = [[0, 0, 0], ...points], fine = []
    // なめらかな曲線にしてから、同じ長さに刻む
    for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < 8; k++) {
      const [a, b, c, d] = [path[Math.max(0, i - 1)], path[i], path[i + 1], path[Math.min(path.length - 1, i + 2)]], t = k / 8
      fine.push(b.map((_, x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * t + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * t * t + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * t * t * t)))
    }
    fine.push(path.at(-1))
    const pts = even(fine, 24)
    limbs.push({ id: 0, pts, len: length(pts), order: 0, load: 0 })
    return limbs[0]
  }
  // 枝を1本：出る向き start、着く所 end、着くときの向き finish。wave はくねり
  function grow(host, t, start, end, finish, { wave = 0.03, bow = 0.33, stout = 1, shoots = 4, reach = 1, taper = 0.07, foliage = 1, order = host.order + 1, n = 9 } = {}) {
    const a = at(host, t).p, L = V.len(V.sub(end, a)), b = V.add(a, V.unit(start), L * bow), c = V.add(end, V.unit(finish), -L * bow)
    const w = [rnd() * 6, rnd() * 6, rnd() * 6], path = []
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, v = 1 - u, fade = Math.sin(Math.PI * u)
      path.push([0, 1, 2].map((x) => v * v * v * a[x] + 3 * v * v * u * b[x] + 3 * v * u * u * c[x] + u * u * u * end[x] + wave * L * fade * Math.sin(w[x] + u * (x === 1 ? 7 : 9)) * (x === 1 ? 0.6 : 1)))
    }
    const pts = even(path, n), m = { id: limbs.length, host, t, pts, len: length(pts), order, shoots, reach, taper, foliage, stout, load: 0 }
    limbs.push(m)
    return m
  }
  // 樹冠のすき間へ枝を伸ばす。goals は輪郭の上の点。それぞれ、無理なく届く枝を選んで分かれさせる
  function fill(goals, hosts, { from = 0.25, to = 0.95, spread = [0.45, 1.15], finish, pair = 0, gap = 0.06, far = 0.6, sag = 0.3, ...look }) {
    const made = []
    for (const goal of goals) {
      let best = null
      for (const m of hosts) for (let t = from; t <= to; t += 0.035) {
        if (m.used?.some((u) => Math.abs(u - t) * m.len < gap)) continue
        const { p, d } = at(m, t), v = V.sub(goal, p), L = V.len(v), turn = Math.acos(Math.max(-1, Math.min(1, V.dot(V.unit(v), d))))
        if (L > far * Math.max(0.12, m.len) || L < 0.05) continue
        const off = Math.max(0, spread[0] - turn, turn - spread[1])
        const u = V.unit(v), inward = Math.max(0, 0.35 - V.dot(u, flat(goal))), low = Math.max(0, -u[1] - sag)
        const cost = L * (1 + 2.5 * off + 1.6 * inward + 4 * low) + 0.05 * Math.abs(t - 0.6)
        if (!best || cost < best.cost) best = { cost, m, t, d, v, L }
      }
      if (!best) continue
      const { m, t, d, v, L } = best
      ;(m.used ||= []).push(t)
      const soft = (p, u) => V.add(finish(p, u), u, 1.1)
      made.push(grow(m, t, V.add(V.unit(v), d, 0.35), goal, soft(goal, V.unit(v)), look))
      if (pair) { // 対生：同じ節の反対側にも、向かい合う枝
        const side = V.sub(V.unit(v), d.map((x) => x * V.dot(V.unit(v), d))), other = V.unit(V.add(d.map((x) => x * V.dot(V.unit(v), d)), side, -1)); other[1] = Math.max(other[1], -0.1) * 0.5 + V.unit(v)[1] * 0.5
        const end = V.add(at(m, t).p, V.unit(other), L * pair * (1 + j(0.15)))
        made.push(grow(m, Math.min(0.985, t + 0.006), V.add(V.unit(other), d, 0.35), end, soft(end, V.unit(other)), look))
      }
    }
    return made
  }
  // 輪郭の上へ、点をむらなく置く。shape(y) は高さ y での半径。k は輪郭に対する割合
  function shell(count, low, high, shape, k = 1, phase = 0, centre = () => [0, 0]) {
    const rows = 60, area = Array.from({ length: rows }, (_, i) => shape(low + ((i + 0.5) / rows) * (high - low))), sum = area.reduce((a, b) => a + b, 0)
    let i = 0, acc = 0
    return Array.from({ length: count }, (_, n) => {
      const want = ((n + 0.5) / count) * sum
      while (i < rows - 1 && acc + area[i] < want) acc += area[i++]
      const y = low + ((i + (want - acc) / area[i]) / rows) * (high - low), az = phase + n * 2.39996 + j(0.12), r = shape(y) * k * (1 + j(0.05)), c = centre(y)
      return [c[0] + r * Math.cos(az), y + j(0.012), c[1] + r * Math.sin(az)]
    })
  }
  // 太さ：先に付く枝の重さを、先から元へ足していく
  function finish(height, power = 2.3, thin = 1) {
    const load = (m) => m.len * (1 + m.shoots * 0.35) + 0.02
    for (let i = limbs.length - 1; i > 0; i--) { const m = limbs[i]; m.load += load(m); m.host.load += m.load }
    limbs[0].load += 0.2
    limbs[0].r = trunkRadius
    const branches = limbs.slice(1).map((m) => {
      const base = Math.max(height * 0.00065, Math.min(m.host.r * (1 - 0.92 * m.t) * 0.59, m.len * height * 0.032))
      const want = trunkRadius * thin * m.stout * Math.pow(m.load / limbs[0].load, 1 / power), width = Math.min(3, Math.max(0.3, Math.min(want, m.host.r * (1 - 0.6 * m.t) * 0.92) / base))
      m.r = width * base
      const a = m.pts[0]
      return { id: m.id, parent: m.host.id, path: [], t: Math.min(0.99, m.t), points: m.pts.slice(1).map((p) => V.sub(p, a).map((x) => +x.toFixed(4))), width: +width.toFixed(3), taper: m.taper, shoots: m.shoots, reach: m.reach, foliage: m.foliage, variation: m.id }
    })
    return { trunk: { points: limbs[0].pts.slice(1).map((p) => p.map((x) => +x.toFixed(4))), width: 1, taper: 0.06, shoots: 0, foliage: 0 }, branches }
  }
  return { rnd, j, V, dir, at, trunk, grow, fill, shell, finish, limbs }
}
const flat = (p) => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] / l, 0, p[2] / l] }

// イロハモミジ：短い幹が低い所で何本もの斜めの大枝に分かれ、弓なりに外へ開く。枝先は向かい合わせに出て、水平な段になる。傘形で、枝張りは樹高より広い
function momijiSketch(seed) {
  const B = boneMaker(seed, 0.17), { j, V, dir, at, grow, fill, shell } = B
  const trunk = B.trunk([[0.006, 0.07, 0.002], [0.02, 0.15, 0.008], [0.045, 0.23, 0.012], [0.06, 0.32, -0.006], [0.05, 0.43, -0.035], [0.075, 0.55, -0.05], [0.13, 0.68, -0.035], [0.15, 0.82, -0.05], [0.2, 0.93, -0.04]])
  const shape = (y) => 0.6 * (y > 0.5 ? Math.sqrt(Math.max(0, 1 - ((y - 0.5) / 0.52) ** 2)) : 0.9 + 0.1 * Math.cos(((0.5 - y) / 0.2) * 1.4))
  const top = (p, v) => V.unit(V.add(V.add(flat(p), v, 0.35), [0, 1, 0], p[1] > 0.7 ? 0.25 : p[1] < 0.45 ? -0.12 : 0.02))
  const mains = [[0.21, 2.75, 0.8, 0.62], [0.25, 5.1, 0.78, 0.56], [0.29, 1.35, 0.72, 0.68], [0.34, 3.75, 0.55, 0.8], [0.42, 0.3, 0.75, 0.62], [0.5, 2.1, 0.5, 0.86]].map(([t, az, open, y]) => {
    const r = shape(y) * 0.8, end = [0.03 + r * Math.cos(az), y, r * Math.sin(az)]
    return grow(trunk, t, dir(az, open), end, V.add(dir(az, 1.25), [0, 0, 0]), { wave: 0.05, bow: 0.42, shoots: 2, reach: 0.6, n: 12 })
  })
  const seconds = fill(shell(17, 0.34, 0.95, shape, 0.74, 1.1), [trunk, ...mains], { from: 0.34, spread: [0.5, 1.1], finish: top, pair: 0.8, gap: 0.075, far: 0.75, wave: 0.04, shoots: 2, reach: 0.8, n: 8 })
  fill(shell(66, 0.3, 0.99, shape, 1, 0.4), [trunk, ...mains, ...seconds], { from: 0.3, spread: [0.45, 1.1], finish: top, pair: 0.72, gap: 0.035, far: 0.9, wave: 0.03, shoots: 2, reach: 1.15, n: 6 })
  return B.finish(6, 2.3)
}

// シラカシ：幹がまっすぐ通り、低い所から枝が斜め上へ立つ。丸みのある卵形で、内側まで枝が込む
function kashiSketch(seed) {
  const B = boneMaker(seed, 0.24), { j, V, dir, grow, fill, shell } = B
  const trunk = B.trunk([[0.002, 0.1, 0], [-0.003, 0.2, 0.004], [0.006, 0.32, 0.008], [0.018, 0.44, 0], [0.008, 0.56, -0.014], [-0.006, 0.68, -0.008], [0.008, 0.8, 0.008], [0.016, 0.95, 0.004]])
  const shape = (y) => 0.38 * (y > 0.46 ? Math.pow(Math.max(0, 1 - ((y - 0.46) / 0.56) ** 2.2), 0.55) : Math.sqrt(Math.max(0.1, 1 - ((0.46 - y) / 0.36) ** 2)))
  const rise = (p, v) => V.unit(V.add(V.add(flat(p), v, 0.6), [0, 1, 0], 0.55 + 0.5 * p[1]))
  const mains = []
  for (let k = 0; k < 15; k++) {
    const u = k / 14, t = 0.17 + 0.62 * u + j(0.012), az = 0.8 + k * 2.39996 + j(0.2), big = k === 2 || k === 4 || k === 7 // 途中から立つ、芯と競う枝
    const y = big ? 0.88 + j(0.03) : t + 0.24 + 0.04 * u, r = shape(y) * (big ? 0.62 : 0.84)
    mains.push(grow(trunk, t, dir(az, big ? 0.6 : 1.0 - 0.4 * u), [r * Math.cos(az), y, r * Math.sin(az)], dir(az, big ? 0.15 : 0.72 - 0.3 * u), { wave: 0.03, stout: big ? 1.35 : 1.05, shoots: 2, reach: 0.8, n: 10 }))
  }
  const seconds = fill(shell(44, 0.24, 0.97, shape, 0.78, 2), [trunk, ...mains], { from: 0.28, spread: [0.4, 1], finish: rise, gap: 0.05, far: 0.75, sag: 0, wave: 0.03, shoots: 2, reach: 0.95, n: 7 })
  fill(shell(120, 0.2, 1, shape, 1, 0.3), [trunk, ...mains, ...seconds], { from: 0.3, spread: [0.4, 1], finish: rise, gap: 0.035, far: 0.9, sag: 0.05, wave: 0.025, shoots: 3, reach: 1.1, n: 6 })
  return B.finish(10, 2.3)
}

// クロマツ：幹が曲がりながら立ち、曲がりの外側から枝が出る。下の枝ほど長く、上へいくほど短い段々。
// 枝は少し下がりながら前へ出て、先でふわっと上がる。1本の枝が1枚の棚になり、棚と棚の間はすく
function matsuSketch(seed) {
  const B = boneMaker(seed, 0.23), { j, V, dir, at, grow } = B
  const trunk = B.trunk([[0.03, 0.07, 0.004], [0.085, 0.15, 0.01], [0.13, 0.24, 0.004], [0.13, 0.34, -0.02], [0.085, 0.43, -0.04], [0.035, 0.53, -0.03], [0.03, 0.63, 0.004], [0.065, 0.72, 0.03], [0.085, 0.81, 0.02], [0.07, 0.9, 0], [0.075, 0.96, 0]])
  // [幹の高さ, 向き, 長さ, 下がり]
  const shelves = [[0.28, 0.1, 0.5, 0.075], [0.33, 3.35, 0.53, 0.085], [0.39, 1.7, 0.4, 0.05], [0.43, 4.8, 0.43, 0.05], [0.5, 2.75, 0.42, 0.03], [0.55, 6.0, 0.4, 0.02], [0.61, 1.25, 0.33, 0], [0.66, 4.05, 0.34, -0.01], [0.71, 5.6, 0.29, -0.03], [0.75, 2.5, 0.28, -0.04], [0.81, 0.6, 0.22, -0.05], [0.85, 4.3, 0.21, -0.06], [0.9, 2.2, 0.16, -0.07], [0.93, 5.9, 0.14, -0.07], [0.965, 0.9, 0.09, -0.06], [0.975, 3.6, 0.09, -0.06]]
  for (const [t, az, len, drop] of shelves) {
    const from = at(trunk, t).p, turn = j(0.25), end = V.add(from, [len * Math.cos(az + turn), -drop + 0.02, len * Math.sin(az + turn)])
    const main = grow(trunk, t, dir(az, 1.42 + drop * 3.4), end, dir(az + turn * 2, 1.15), { wave: 0.055, bow: 0.34, shoots: 2, reach: 0.6, n: 11 })
    // 棚：左右へ交互に、付け根から3割ほど離れた所から。まん中あたりが一番広い
    const count = len < 0.1 ? 0 : Math.max(2, Math.round(len * 13))
    for (let k = 0; k < count; k++) {
      const u = (k + 0.5) / count, q = 0.26 + 0.68 * u, side = k % 2 ? 1 : -1, { p, d } = at(main, q), head = Math.atan2(d[2], d[0])
      const L = len * (0.5 * Math.sin(Math.PI * (0.24 + 0.62 * u))) * (1 + j(0.12)) + 0.02, a = head + side * (1.0 - 0.3 * u + j(0.12))
      const sub = grow(main, q, dir(a, 1.4), V.add(p, [L * Math.cos(a - side * 0.12), 0.012 + 0.05 * L, L * Math.sin(a - side * 0.12)]), dir(a - side * 0.3, 1.02), { wave: 0.05, shoots: 3, reach: 1, n: 6 })
      if (L > 0.13) for (const s2 of [1, -1]) {
        const w = 0.42 + 0.14 * (s2 + 1) + j(0.08), c = at(sub, w), b = a + s2 * (0.75 + j(0.12)), l = L * (0.44 + j(0.05))
        grow(sub, w, dir(b, 1.35), V.add(c.p, [l * Math.cos(b), 0.02 + 0.08 * l, l * Math.sin(b)]), dir(b, 0.95), { wave: 0.04, shoots: 3, reach: 1.15, n: 5 })
      }
    }
  }
  return B.finish(7, 2.2)
}

// マテバシイ：街路樹・公園樹の一本立ち。まっすぐな幹が、樹高の3割ほどの所で太い大枝に分かれ、大枝は弓なりに外へ張る。
// 枝張りと樹高がほぼ同じ、丸くこんもりした樹冠
function matebaSketch(seed) {
  const B = boneMaker(seed, 0.21), { j, V, dir, grow, fill, shell } = B
  const trunk = B.trunk([[0.002, 0.09, 0], [0.006, 0.18, 0.004], [0.004, 0.28, 0.006], [-0.012, 0.38, 0], [-0.03, 0.49, -0.014], [-0.02, 0.6, -0.022], [0.012, 0.71, -0.01], [0.02, 0.82, 0.012], [0.012, 0.93, 0.016]])
  const shape = (y) => 0.48 * (y > 0.56 ? Math.pow(Math.max(0, 1 - ((y - 0.56) / 0.46) ** 2.3), 0.5) : Math.sqrt(Math.max(0.3, 1 - ((0.56 - y) / 0.33) ** 2)))
  const cap = (p, v) => V.unit(V.add(V.add(flat(p), v, 0.5), [0, 1, 0], 0.2 + 0.8 * p[1]))
  // [幹の高さ, 向き, 出る角度, 先の高さ, 輪郭に対する張り]
  const limbs = [[0.29, 0.15, 0.85, 0.64, 0.84, 1.5], [0.33, 2.75, 0.8, 0.66, 0.82, 1.35], [0.38, 4.55, 0.78, 0.7, 0.8, 1.25], [0.43, 1.45, 0.72, 0.76, 0.76, 1.2], [0.5, 3.6, 0.66, 0.83, 0.68, 1.1], [0.57, 5.7, 0.62, 0.87, 0.64, 1.05], [0.65, 2.1, 0.55, 0.91, 0.56, 1]].map(([t, az, open, y, k, stout]) => {
    const r = shape(y) * k
    return grow(trunk, t, dir(az, open), [r * Math.cos(az), y, r * Math.sin(az)], dir(az + j(0.25), 0.6), { wave: 0.045, bow: 0.4, stout, shoots: 1, reach: 0.5, n: 12 })
  })
  // 大枝から横へ張る枝。下の大枝ほど長い
  const arms = limbs.slice(0, 5).flatMap((m) => [[0.36, -0.75, 0.46], [0.55, 0.75, 0.58]].map(([t, turn, y]) => {
    const end = m.pts.at(-1), az = Math.atan2(end[2], end[0]) + turn + j(0.12), h = y + 0.35 * m.t - 0.1 + j(0.03), r = shape(h) * 0.84
    return grow(m, t + j(0.02), dir(az, 1), [r * Math.cos(az), h, r * Math.sin(az)], dir(az, 0.95), { wave: 0.04, stout: 1.1, shoots: 2, reach: 0.7, n: 8 })
  }))
  const seconds = fill(shell(40, 0.32, 0.97, shape, 0.78, 0.7), [trunk, ...limbs, ...arms], { from: 0.34, spread: [0.45, 1.05], finish: cap, gap: 0.055, far: 0.75, sag: 0.1, wave: 0.035, shoots: 2, reach: 0.9, n: 7 })
  fill(shell(120, 0.27, 0.99, shape, 1, 0.2), [trunk, ...limbs, ...arms, ...seconds], { from: 0.32, spread: [0.45, 1.1], finish: cap, gap: 0.035, far: 0.9, sag: 0.2, wave: 0.03, shoots: 2, reach: 1.15, n: 6 })
  // 芯の先：とがって終わらないよう、分かれて丸く納める
  for (const [q, az] of [[0.86, 0.9], [0.91, 3.1], [0.95, 5.2], [0.985, 1.9]]) grow(trunk, q, dir(az, 0.6), [0.012 + 0.13 * Math.cos(az), 0.985 + j(0.015), 0.016 + 0.13 * Math.sin(az)], dir(az, 0.7), { shoots: 3, reach: 1.1, n: 5 })
  return B.finish(8, 2.3)
}

// ソメイヨシノ：太く短い幹が、低い所で3〜5本の大枝に分かれる。大枝はくねりながら横へ広く張り、枝先は少し垂れる。
// 枝張りは樹高の1.2倍ほど。盃をふせたような、横に広い樹冠
function sakuraSketch(seed) {
  const B = boneMaker(seed, 0.27), { j, V, dir, grow, fill, shell } = B
  const trunk = B.trunk([[0.008, 0.07, 0.002], [0.025, 0.14, 0.006], [0.05, 0.21, 0.004], [0.06, 0.3, -0.016], [0.035, 0.4, -0.045], [0.045, 0.51, -0.07], [0.09, 0.62, -0.07], [0.11, 0.74, -0.04], [0.15, 0.86, -0.035], [0.16, 0.95, -0.02]])
  const shape = (y) => 0.61 * (y > 0.52 ? Math.pow(Math.max(0, 1 - ((y - 0.52) / 0.5) ** 2.2), 0.55) : Math.sqrt(Math.max(0.55, 1 - ((0.52 - y) / 0.36) ** 2)))
  // 枝先の向き：上のほうは立ち、下のほうは水平から少し垂れる
  const hang = (p, v) => V.unit(V.add(V.add(flat(p), v, 0.5), [0, 1, 0], p[1] > 0.75 ? 0.55 : p[1] > 0.5 ? 0.12 : -0.22))
  // [幹の高さ, 向き, 出る角度, 先の高さ, 輪郭に対する張り, 太さ]
  const limbs = [[0.2, 3.0, 0.85, 0.62, 0.86, 1.6], [0.235, 0.35, 0.95, 0.52, 0.88, 1.5], [0.27, 4.75, 0.8, 0.66, 0.84, 1.4], [0.33, 1.7, 0.75, 0.7, 0.84, 1.35], [0.46, 5.75, 0.7, 0.8, 0.72, 1.15], [0.56, 2.6, 0.65, 0.87, 0.62, 1.05]].map(([t, az, open, y, k, stout]) => {
    const r = shape(y) * k
    return grow(trunk, t, dir(az, open), [0.04 + r * Math.cos(az), y, r * Math.sin(az)], dir(az + j(0.4), 1.3), { wave: 0.075, bow: 0.42, stout, shoots: 1, reach: 0.5, n: 14 })
  })
  // 大枝から横へ出る太い枝。左右に振れながら、すき間を埋める
  const arms = limbs.slice(0, 5).flatMap((m, i) => [[0.3, -0.7, 0.44], [0.48, 0.65, 0.62], [0.66, -0.45, 0.78]].map(([t, turn, y], k) => {
    const end = m.pts.at(-1), az = Math.atan2(end[2], end[0]) + turn * (i % 2 ? -1 : 1) + j(0.12), h = y + j(0.04), r = shape(h) * (0.9 - 0.06 * k)
    return grow(m, t + j(0.02), dir(az, 1.05 - 0.2 * k), [0.03 + r * Math.cos(az), h, r * Math.sin(az)], dir(az, k === 2 ? 0.8 : 1.45), { wave: 0.065, stout: 1.1, shoots: 2, reach: 0.7, n: 9 })
  }))
  const seconds = fill(shell(42, 0.34, 0.97, shape, 0.8, 0.9), [trunk, ...limbs, ...arms], { from: 0.32, spread: [0.45, 1.1], finish: hang, gap: 0.055, far: 0.8, sag: 0.2, wave: 0.05, shoots: 2, reach: 0.9, n: 7 })
  fill(shell(122, 0.3, 0.99, shape, 1, 0.5), [trunk, ...limbs, ...arms, ...seconds], { from: 0.3, spread: [0.45, 1.1], finish: hang, gap: 0.035, far: 0.9, sag: 0.3, wave: 0.04, shoots: 2, reach: 1.15, n: 6 })
  return B.finish(9, 2.3)
}

// イチョウ：芯がてっぺんまでまっすぐ通る。枝はくねらず、斜め上へまっすぐ立つ。下ほど長く、上へいくほど短い円錐形（枝張りは樹高の半分ほど）
function ityoSketch(seed) {
  const B = boneMaker(seed, 0.23), { j, V, dir, grow, fill, shell } = B
  const trunk = B.trunk([[0.001, 0.12, 0], [-0.001, 0.25, 0.002], [0.002, 0.4, 0], [0.004, 0.55, -0.003], [0, 0.7, -0.002], [0.002, 0.85, 0.002], [0.003, 0.99, 0]])
  const shape = (y) => 0.27 * (y > 0.42 ? Math.pow(Math.max(0, 1 - ((y - 0.42) / 0.61) ** 1.25), 0.85) : Math.sqrt(Math.max(0.3, 1 - ((0.42 - y) / 0.23) ** 2)))
  const rise = (p, v) => V.unit(V.add(V.add(flat(p), v, 0.9), [0, 1, 0], 1.25))
  const mains = []
  for (let k = 0; k < 30; k++) { // 芯のまわりを、らせんに上っていく
    const u = k / 29, t = 0.17 + 0.71 * Math.pow(u, 0.95) + j(0.008), az = 0.5 + k * 2.39996 + j(0.2), y = Math.min(0.99, t + 0.29 - 0.18 * u + j(0.015)), r = shape(y) * (0.98 + j(0.05))
    mains.push(grow(trunk, t, dir(az, 0.82 - 0.25 * u), [r * Math.cos(az), y, r * Math.sin(az)], dir(az, 0.5 - 0.2 * u), { wave: 0.014, bow: 0.33, stout: 1.1, shoots: 4, reach: 0.6, n: 9 }))
  }
  const seconds = fill(shell(50, 0.27, 0.95, shape, 0.82, 1.4), mains, { from: 0.18, spread: [0.4, 0.95], finish: rise, gap: 0.05, far: 0.85, sag: 0, wave: 0.014, shoots: 3, reach: 0.9, n: 6 })
  fill(shell(108, 0.22, 0.97, shape, 1.02, 0.2), [...mains, ...seconds], { from: 0.24, spread: [0.35, 0.95], finish: rise, gap: 0.035, far: 0.95, sag: 0, wave: 0.014, shoots: 3, reach: 1, n: 5 })
  return B.finish(12, 2.3)
}

// 練習する木。木を増やすときは、ここに1つ足し、nobi.js に伸び方と説明を足す。
// form は骨組みの版。形を変えて枝の番号がずれたら1つ上げる（端末に残した切り口が、別の枝に付かないように）。
// thin は何本に1本を間引くか（0は間引かない）、far は全体を見たときに見せる枝の細かさ（大きいほど太い枝だけ）、leaf は最初から葉を付けるか、wide は葉の分だけ画面の幅にとる余裕
const SMOOTH = { resolution: 256, curveRes: 0.6, ringRes: 0.6, seed: 7 }
const TREES = [
  { id: 'keyaki', form: 3, name: 'ケヤキ', note: '落葉樹・約12m。ほうき状に開く', recipe: KEYAKI, sketch: () => keyakiSketch(12), thin: { core: 3, sub: 3, shoot: 4 }, far: 1.05 },
  { id: 'sakura', form: 4, name: 'サクラ', note: 'ソメイヨシノ・約9m。低く分かれ、横に広く張る', recipe: { ...SMOOTH, species: 'Cherry Bloom', shape: 'oval', height: 9, radius: 0.27, density: 0.6, leaf: '#4f7f38', tips: '#86a856' }, sketch: () => sakuraSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 0.9, wide: 1.13 },
  { id: 'ityo', form: 4, name: 'イチョウ', note: '落葉樹・約12m。芯が通り、円錐形に立つ', recipe: { ...SMOOTH, species: 'Ginkgo', height: 12, radius: 0.23, density: 0.7, leaf: '#6f9a3e', tips: '#a5bf5a' }, sketch: () => ityoSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 1.05, wide: 1.13 },
  { id: 'momiji', form: 4, name: 'モミジ', note: '落葉樹・約6m。低い所で分かれ、傘のように開く', recipe: { ...SMOOTH, species: 'Japanese Maple', height: 6, radius: 0.17, droop: 0.3, density: 0.6, leaf: '#6a9a3c', tips: '#9dbf58' }, sketch: () => momijiSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 0.95, wide: 1.13 },
  { id: 'kashi', form: 4, name: 'シラカシ', note: '常緑樹・約10m。幹が通り、丸みのある卵形', recipe: { ...SMOOTH, species: 'Japanese Evergreen Oak', height: 10, radius: 0.24, density: 0.85 }, sketch: () => kashiSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 1.05, wide: 1.13 },
  { id: 'matsu', form: 4, name: 'クロマツ', note: '常緑樹・約7m。幹が曲がり、棚が段々になる', recipe: { ...SMOOTH, species: 'Japanese Black Pine', height: 7, radius: 0.23, droop: 0 }, sketch: () => matsuSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 0.85, wide: 1.13, leaf: true },
  { id: 'mateba', form: 5, name: 'マテバシイ', note: '常緑樹・約8m。一本立ちで、丸くこんもり茂る', recipe: { ...SMOOTH, species: 'Japanese Blue Oak', height: 8, radius: 0.21, density: 0.75, leafSize: 0.25, leaf: '#3f6b34', tips: '#7f9f4e', underside: '#7d8a55', undersideMix: 0.35 }, sketch: () => matebaSketch(4), thin: { core: 0, sub: 0, shoot: 0 }, far: 0.85, wide: 1.13 },
]
