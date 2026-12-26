{
'use strict'
const $ = (id) => document.getElementById(id)
const showError = (text) => { $('err').textContent = text; $('err').hidden = false }
addEventListener('error', (e) => /ResizeObserver/.test(e.message) || showError('うまく動いていません。画面を開き直してください。（' + (e.message || '読み込みの失敗') + '）'))
addEventListener('unhandledrejection', (e) => showError('うまく動いていません。画面を開き直してください。（' + (e.reason?.message || e.reason) + '）'))

/* ---------- どの木を練習するか ---------- */
// 木を選ぶと #名前 を付けて開き直す。次からは前に選んだ木で始まる。
const TREE = (() => {
  const by = (id) => TREES.find((t) => t.id === id)
  let last = ''
  try { last = localStorage.getItem('sentei_tree') } catch {}
  const t = by(location.hash.slice(1)) || by(last) || TREES[0]
  try { localStorage.setItem('sentei_tree', t.id) } catch {}
  return t
})()
const RULE = NOBI_KI[TREE.id], SAY = { ...NOBI_SAY, ...NOBI_SAY_KI[TREE.id] }
$('tree').textContent = TREE.name
$('loadText').textContent = TREE.name + 'を用意しています'

/* ---------- 残しておくもの ---------- */
// 切った所は { 枝の番号: 切る位置 }。伸びた枝は shoots に足していき、n 本目までが今の木にある枝。
// y は何年後か、p は1年進めたときに切ってあった所、w はその年の伸び方の説明に使う数、dead は枯れた枝 { 枝の番号: ここから先 }。
// 取り消しは、cuts・n・y・p・w・dead の控えを積んでおく。木ごとに別々に残す。
const keyOf = (t) => 'sentei_' + t.id + '_' + t.form
const KEY = keyOf(TREE)
const FIRST = { cuts: {}, n: 0, y: 0, p: {}, w: null, dead: {} }
let state = { ...FIRST, shoots: [], undo: [], redo: [], leaf: !!TREE.leaf }
let saved = true
const valid = (s) => s && typeof s.cuts === 'object' && Array.isArray(s.undo) && Array.isArray(s.redo)
try {
  const read = (k) => { const s = JSON.parse(localStorage.getItem(k)); return valid(s) ? s : null }
  // 前の形で残した木を引き継ぐ。1 は芯の枝を足す前なので、形が変わった芯の切り口だけは外す
  const same = (cuts) => Object.fromEntries(Object.entries(cuts).filter(([i]) => +i > 0 && +i < 2657))
  const older = (s, fix) => s && { ...FIRST, shoots: [], cuts: fix(s.cuts), undo: s.undo.map((c) => ({ ...FIRST, cuts: fix(c) })), redo: s.redo.map((c) => ({ ...FIRST, cuts: fix(c) })), leaf: !!s.leaf }
  state = read(KEY) || (TREE.id !== 'keyaki' ? null : older(read('sentei_keyaki_2'), (c) => c) || older(read('sentei_keyaki_1'), same)) || state
  if (!state.dead) state.dead = {}
} catch {}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saved = true } catch { saved = false }
}

/* ---------- メニューと、木を選ぶ画面（スマホの「戻る」でも閉じる） ---------- */
const SHEETS = ['menu', 'ki']
const openSheet = (name) => {
  for (const id of SHEETS) $(id).hidden = id !== name
  if (name) $(name).querySelector('.close').focus({ preventScroll: true })
}
addEventListener('hashchange', () => openSheet(SHEETS.find((id) => location.hash === '#' + id)))
const showSheet = (name) => { location.hash = name; openSheet(name) }
const closeMenu = () => { try { history.replaceState(null, '', location.pathname + location.search) } catch {} openSheet() }
$('menuBtn').onclick = () => showSheet('menu')
$('treeBtn').onclick = () => { listTrees(); showSheet('ki') }
for (const id of SHEETS) {
  $(id).querySelector('.close').onclick = closeMenu
  $(id).onclick = (e) => { if (e.target === $(id)) closeMenu() }
}
function listTrees() {
  $('kiList').replaceChildren(...TREES.map((t) => {
    const b = document.createElement('button'), name = document.createElement('b'), note = document.createElement('span'), now = document.createElement('small')
    b.type = 'button'; b.className = 'pickTree'
    if (t === TREE) b.setAttribute('aria-current', 'true')
    name.textContent = t.name; note.textContent = t.note
    let s = t === TREE ? state : null
    if (!s) try { s = JSON.parse(localStorage.getItem(keyOf(t))) } catch {}
    const n = Object.keys(s?.cuts || {}).length
    now.textContent = (t === TREE ? '練習中' : '') + (n || s?.y ? (t === TREE ? '・' : '') + '切った所 ' + n + 'か所' + (s.y ? '・' + s.y + '年後' : '') : '')
    b.append(name, note, now)
    b.onclick = () => {
      if (t === TREE) return closeMenu()
      try { localStorage.setItem('sentei_tree', t.id) } catch {}
      try { history.replaceState(null, '', '#' + t.id) } catch { location.hash = t.id }
      location.reload()
    }
    return b
  }))
}
$('tips').replaceChildren(...NOBI_TIPS[TREE.id].map((text) => { const li = document.createElement('li'); li.textContent = text; return li }))
$('tipsTitle').textContent = TREE.name + 'の切り方'
for (const d of document.querySelectorAll('details')) {
  const k = 'sentei_fold_' + d.id
  try { const v = localStorage.getItem(k); if (v) d.open = v === '1' } catch {}
  d.addEventListener('toggle', () => { try { localStorage.setItem(k, d.open ? '1' : '0') } catch {} })
}
closeMenu()

/* ---------- 下から出るお知らせ ---------- */
let toastTimer
function toast(text, label, act) {
  clearTimeout(toastTimer)
  $('toastText').textContent = text
  $('toastBtn').hidden = !label
  $('toastBtn').textContent = label || ''
  $('toastBtn').onclick = () => { $('toast').hidden = true; act?.() }
  $('toast').hidden = false
  toastTimer = setTimeout(() => ($('toast').hidden = true), label ? 6000 : 3000)
}

/* ---------- 部品の読み込み ---------- */
async function loadParts() {
  const SIZE = 3262423
  try {
    const res = await fetch('treegen.js')
    if (!res.ok) throw 0
    const reader = res.body.getReader(), chunks = []
    let got = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value); got += value.length
      $('loadBar').style.width = Math.min(92, (got / SIZE) * 92) + '%'
    }
    const s = document.createElement('script')
    s.textContent = await new Blob(chunks).text()
    document.head.append(s)
    if (!globalThis.KI) throw 0
  } catch {
    await new Promise((ok, ng) => {
      const s = document.createElement('script')
      s.src = 'treegen.js'; s.onload = ok
      s.onerror = () => ng(Error('電波を確認して、もう一度お試しください'))
      document.head.append(s)
    })
  }
}

async function start() {
  await loadParts()
  $('loadText').textContent = '枝と葉を作っています'
  $('loadBar').style.width = '96%'
  await new Promise((r) => setTimeout(r, 60))
  const { THREE: T, OrbitControls, createTree } = KI

  /* ---------- 場面 ---------- */
  const canvas = $('view'), stage = $('stage')
  let R
  try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }) }
  catch { $('load').hidden = true; return showError('この端末では立体の表示ができません。別の端末で開いてください。') }
  canvas.addEventListener('webglcontextlost', () => showError('表示が止まりました。画面を開き直してください。切った所は残っています。'))
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
  R.shadowMap.enabled = true
  R.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const sun = new T.DirectionalLight(0xfff1d8, 3.1)
  sun.position.set(9, 17, 11)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 11, bottom: -9, near: 1, far: 50 })
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.02
  sun.target.position.set(0, 5, 0)
  scene.add(sun, sun.target, new T.HemisphereLight(0xe6f0ff, 0xcbbf9f, 1.75))
  { // 地面。ふちは空にとける
    const g = new T.RingGeometry(0.01, 17, 72, 10), p = g.attributes.position, c = new Float32Array(p.count * 4)
    const col = new T.Color('#c9c39b')
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i), p.getY(i)) / 17
      c.set([col.r, col.g, col.b, Math.max(0, 1 - d ** 1.6)], i * 4)
    }
    g.setAttribute('color', new T.BufferAttribute(c, 4))
    const ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, depthWrite: false }))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    ground.renderOrder = -1
    scene.add(ground)
  }

  const cam = new T.PerspectiveCamera(32, 1, 0.05, 120)
  const ctl = new OrbitControls(cam, canvas)

  /* ---------- 木 ---------- */
  const t0 = performance.now()
  const tree = createTree({ ...TREE.recipe, ...(TREE.sketch && { branchSketch: TREE.sketch() }) })
  const madeMs = performance.now() - t0
  scene.add(tree)
  const bark = tree.getObjectByName('bark'), leaf = tree.getObjectByName('leaf')
  const wood = bark.geometry, crown = leaf.geometry

  // 枝は「輪」を積んだ筒。枝ごとの輪の数・角の数と、どの枝のどこから出たかが分かる。
  // 伸びた枝は、木の枝の続きの番号で足す。そのための場所を MORE 本ぶん空けておく。
  const grid = wood.lodGrids, link = wood.rigLinks, N0 = grid.length / 3
  const MORE = 700, SR = 6, SS = 5, CAP = N0 + MORE
  let N = N0
  const rows = new Uint16Array(CAP).fill(SR), sides = new Uint16Array(CAP).fill(SS), first = new Uint32Array(CAP + 1)
  const host = new Int32Array(CAP), seat = new Float32Array(CAP), skip = new Uint8Array(CAP)
  for (let i = 0; i < N; i++) {
    rows[i] = grid[3 * i]; sides[i] = grid[3 * i + 1]
    host[i] = i ? link[3 * i] : -1
    skip[i] = link[3 * i + 2]
  }
  for (let i = 0; i < CAP; i++) first[i + 1] = first[i] + (rows[i] + 1) * (sides[i] + 1)
  for (let i = 1; i < N; i++) if (host[i] >= 0) { const h = host[i]; seat[i] = skip[h] + link[3 * i + 1] * (rows[h] - skip[h]) }
  // 混み具合。枝の番号は変えず、間引く枝だけを決める（数を小さくすると、もっとすける）
  const THIN = TREE.thin // 何本に1本を間引くか：芯の枝・枝の枝・小枝
  const drop = new Uint8Array(CAP)
  {
    const depth = new Uint8Array(N), core = new Uint8Array(N), n = { core: 0, sub: 0, shoot: 0 }
    const every = (kind) => (++n[kind] % THIN[kind] === THIN[kind] - 1 ? 1 : 0)
    for (let i = 1; i < N; i++) {
      const h = host[i], level = grid[3 * i + 2], t = link[3 * i + 1]
      if (h < 0) continue
      depth[i] = depth[h] + 1
      core[i] = h ? core[h] : t > 0.45 ? 1 : 0
      if (level === 1 && !h && core[i] && t < 0.85) drop[i] = every('core')
      else if (level === 1 && depth[i] === (core[i] ? 2 : 3)) drop[i] = every('sub')
      else if (level === 2) drop[i] = every('shoot')
    }
  }
  const lost = (i) => { for (; i > 0; i = host[i]) if (drop[i]) return true; return false }
  const clean = (cuts) => Object.fromEntries(Object.entries(cuts).filter(([i]) => !lost(+i)))
  const cleanAll = (list) => list.map((s) => ({ ...s, cuts: clean(s.cuts) }))
  Object.assign(state, { cuts: clean(state.cuts), undo: cleanAll(state.undo), redo: cleanAll(state.redo) })
  for (const [k, a] of Object.entries(wood.attributes)) {
    const big = new a.array.constructor(first[CAP] * a.itemSize)
    big.set(a.array)
    if (k === 'youngSkin') big.fill(1, first[N0])
    wood.setAttribute(k, new T.BufferAttribute(big, a.itemSize))
  }
  const swell = new T.BufferAttribute(new Float32Array(first[CAP]), 1) // 伸びた枝だけ 1。年ごとの色で塗り、遠くで太く見せる印
  wood.setAttribute('swell', swell)
  const pos = wood.attributes.position, orig = pos.array.slice()
  const ringAt = new Uint32Array(CAP + 1)
  for (let i = 0; i < CAP; i++) ringAt[i + 1] = ringAt[i] + rows[i] + 1
  const mid = new Float32Array(ringAt[CAP] * 3), thick = new Float32Array(ringAt[CAP])
  for (let i = 0; i < N; i++) for (let r = 0; r <= rows[i]; r++) {
    const a = 3 * (first[i] + r * (sides[i] + 1)), m = ringAt[i] + r
    let x = 0, y = 0, z = 0
    for (let s = 0; s < sides[i]; s++) { x += orig[a + 3 * s]; y += orig[a + 3 * s + 1]; z += orig[a + 3 * s + 2] }
    x /= sides[i]; y /= sides[i]; z /= sides[i]
    mid.set([x, y, z], 3 * m)
    let d = 0
    for (let s = 0; s < sides[i]; s++) d += Math.hypot(orig[a + 3 * s] - x, orig[a + 3 * s + 1] - y, orig[a + 3 * s + 2] - z)
    thick[m] = d / sides[i]
  }
  const V = T.Vector3
  // 木の大きさと真ん中。画面に収める広さや、見せる範囲の広さに使う
  const box = new T.Box3()
  for (let m = 0; m < ringAt[N0]; m++) box.expandByPoint(new V(mid[3 * m], mid[3 * m + 1], mid[3 * m + 2]))
  const TOP = box.max.y, WIDE = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * (TREE.wide || 1.02), MID = box.getCenter(new V()), SCALE = TOP / 12.5
  const centre = (i, q, out = new V()) => {
    const r = Math.min(rows[i] - 1, Math.floor(q)), f = q - r, m = 3 * (ringAt[i] + r)
    return out.set(mid[m] + (mid[m + 3] - mid[m]) * f, mid[m + 1] + (mid[m + 4] - mid[m + 1]) * f, mid[m + 2] + (mid[m + 5] - mid[m + 2]) * f)
  }
  const girth = (i, q) => { const r = Math.min(rows[i] - 1, Math.floor(q)), m = ringAt[i] + r; return thick[m] + (thick[m + 1] - thick[m]) * (q - r) }
  const lengthFrom = (i, q) => {
    const a = centre(i, q), b = new V()
    let sum = 0
    for (let r = Math.floor(q) + 1; r <= rows[i]; r++) { centre(i, r, b); sum += a.distanceTo(b); a.copy(b) }
    return sum
  }

  // 遠くでは太い枝だけ、近づくほど細い枝まで見せる。元の枝が見えない枝は出さない
  const size = new Float32Array(CAP)
  for (let i = 0; i < N; i++) size[i] = host[i] < 0 ? Infinity : Math.min(size[host[i]], thick[ringAt[i] + skip[i]])
  const sizeOfTree = size.slice(0, N0)
  let order = Array.from({ length: N }, (_, i) => i).sort((a, b) => size[b] - size[a] || a - b)
  // 画面の上で、枝の半径がこの大きさ（点）より細くなったら隠す。全体を見たときは FAR、近づくほど NEAR に寄る
  const FAR = TREE.far, NEAR = 0.35
  let wholeDistance = 26
  let finest = 0 // いま見えている一番細い枝の半径（m）
  const countOver = (r) => { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; size[order[m]] >= r ? (a = m + 1) : (b = m) } return a }

  // 切ってよい位置。付け根（枝のえりを残した所）と、枝分かれのすぐ先だけ。
  const kids = Array.from({ length: CAP }, () => [])
  for (let i = 1; i < N; i++) if (host[i] >= 0 && !drop[i]) kids[host[i]].push(i)
  const kidsOfTree = kids.map((k) => k.length)
  const baseCache = []
  const forkEnd = (i, k) => {
    const q = seat[k], step = centre(i, Math.min(rows[i], q + 0.5)).distanceTo(centre(i, Math.max(0, q - 0.5))) || 0.1
    return q + (thick[ringAt[k] + skip[k]] * 1.25 + girth(i, q) * 0.4) / step
  }
  function baseStop(i) {
    const h = host[i], p = new V(), a = new V(), b = new V(), ab = new V()
    const lo = Math.max(0, Math.floor(seat[i]) - 2), hi = Math.min(rows[h], Math.ceil(seat[i]) + 3)
    for (let q = skip[i]; q < rows[i] * 0.6; q += 0.05) {
      centre(i, q, p)
      let near = Infinity
      for (let r = lo; r < hi; r++) {
        centre(h, r, a); centre(h, r + 1, b); ab.subVectors(b, a)
        const f = T.MathUtils.clamp(p.clone().sub(a).dot(ab) / (ab.lengthSq() || 1), 0, 1)
        near = Math.min(near, a.addScaledVector(ab, f).distanceTo(p) - girth(h, r + f))
      }
      if (near > girth(i, q) * 0.7) return q
    }
    return Math.min(rows[i] * 0.6, skip[i] + 0.5)
  }
  function stops(i) {
    const list = i ? [baseCache[i] ??= baseStop(i)] : []
    // 見えていない細い枝の分かれ目は数えない
    const forks = kids[i].filter((k) => size[k] >= finest).map((k) => ({ q: seat[k], end: forkEnd(i, k) })).sort((a, b) => a.q - b.q)
    forks.forEach((f, n) => {
      const next = forks[n + 1]
      if (f.end < rows[i] - 0.25 && !(next && next.q <= f.end + 0.05) && !(list.length && f.end < list.at(-1) + 0.15)) list.push(f.end)
    })
    return list
  }

  /* ---------- 切った形を作る ---------- */
  const treeTris = wood.index.count / 3, woodIndex = new Uint32Array((treeTris + MORE * SR * SS * 2) * 3)
  woodIndex.set(wood.index.array)
  const leafIndex = crown.index.array.slice()
  const triLimb = new Int32Array(treeTris), triRow = new Uint16Array(woodIndex.length / 3)
  for (let k = 0; k < triLimb.length; k++) {
    const v = Math.min(woodIndex[3 * k], woodIndex[3 * k + 1], woodIndex[3 * k + 2])
    let a = 0, b = N
    while (b - a > 1) { const m = (a + b) >> 1; first[m] <= v ? (a = m) : (b = m) }
    triLimb[k] = a
    triRow[k] = Math.min(rows[a] - 1, Math.floor((v - first[a]) / (sides[a] + 1)))
  }
  const triFrom = new Uint32Array(CAP + 1), triList = new Uint32Array(triRow.length)
  for (const i of triLimb) triFrom[i + 1]++
  for (let i = 0; i < N; i++) triFrom[i + 1] += triFrom[i]
  { const at = triFrom.slice(); triLimb.forEach((i, k) => (triList[at[i]++] = k)) }
  for (let i = N0, k = treeTris; i < CAP; i++) { // 伸びた枝の三角形は、どれも同じ並び
    for (let r = 0; r < SR; r++) for (let s = 1; s <= SS; s++) {
      const a = first[i] + r * (SS + 1) + s, up = SS + 1
      for (const tri of [[a - 1, a, a + up], [a - 1, a + up, a + up - 1]]) { woodIndex.set(tri, 3 * k); triRow[k] = r; triList[k] = k; k++ }
    }
    triFrom[i + 1] = k
  }
  wood.setIndex(new T.BufferAttribute(new Uint32Array(woodIndex.length), 1))
  const leafCount = crown.rigLinks.length / 2, stride = crown.attributes.position.count / leafCount
  const leafSeat = new Float32Array(leafCount)
  for (let l = 0; l < leafCount; l++) { const h = crown.rigLinks[2 * l]; leafSeat[l] = skip[h] + crown.rigLinks[2 * l + 1] * (rows[h] - skip[h]) }

  const RED = 0xd23f28
  const redWood = new T.BufferGeometry()
  redWood.setAttribute('position', new T.BufferAttribute(orig.slice(), 3))
  redWood.setAttribute('normal', wood.attributes.normal)
  const redBark = new T.Mesh(redWood, new T.MeshStandardMaterial({ color: RED, roughness: 0.75, side: T.DoubleSide }))
  const redCrown = new T.BufferGeometry()
  for (const k of ['position', 'normal', 'uv']) redCrown.setAttribute(k, crown.attributes[k])
  const redLeafMat = new T.MeshStandardMaterial({ map: leaf.material.map, alphaTest: 0.43, side: T.DoubleSide, roughness: 0.9 })
  redLeafMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=vec3(.70,.075,.035);') }
  const redLeaf = new T.Mesh(redCrown, redLeafMat)
  const faces = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }))
  // 伸びた枝の葉。木の葉1枚を手本にして、枝の両側に互い違いに付ける
  const SPRIG = 14, sprig = new T.BufferGeometry(), redSprig = new T.BufferGeometry()
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const a = new T.BufferAttribute(new Float32Array(MORE * SPRIG * 6 * n), n)
    sprig.setAttribute(k, a); if (k !== 'color') redSprig.setAttribute(k, a)
  }
  const sprigLimb = [], sprigSeat = []
  const newLeafMat = new T.MeshStandardMaterial({ map: leaf.material.map, alphaTest: 0.43, side: T.DoubleSide, roughness: 0.8, vertexColors: true })
  newLeafMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = vec3(clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1)) * 4., .45, 1.2));') } // 葉脈だけ残して、年ごとの色で塗る
  const newLeaf = new T.Mesh(sprig, newLeafMat), redNewLeaf = new T.Mesh(redSprig, redLeafMat)
  for (const m of [redBark, redLeaf, faces, newLeaf, redNewLeaf]) { m.frustumCulled = false; m.castShadow = m !== faces; tree.add(m) }
  bark.frustumCulled = leaf.frustumCulled = false

  /* ---------- 伸びた枝を木に付ける ---------- */
  const UP = new V(0, 1, 0)
  const tones = NOBI.color.map((h) => new T.Color(h).toArray()), leafTones = NOBI.color.map((h) => new T.Color(h).lerp(new T.Color('#fff'), 0.12).toArray())
  const axisAt = (i, q) => centre(i, Math.min(rows[i], q + 0.3)).sub(centre(i, Math.max(0, q - 0.3))).normalize()
  const rowLength = (i, q) => centre(i, Math.min(rows[i], q + 0.5)).distanceTo(centre(i, Math.max(0, q - 0.5))) || 0.1
  // 枝のまわりの向き。0 が枝の上側
  function around(axis, ang) {
    const e = UP.clone().projectOnPlane(axis)
    if (e.lengthSq() < 0.01) e.set(1, 0, 0).projectOnPlane(axis)
    e.normalize()
    return e.clone().multiplyScalar(Math.cos(ang)).addScaledVector(axis.clone().cross(e), Math.sin(ang))
  }
  const leafUv = Array.from({ length: 6 }, (_, k) => [crown.attributes.uv.getX(k), crown.attributes.uv.getY(k)])
  const [uLow, uHigh, vLow, vHigh] = [0, 1].flatMap((n) => [Math.min(...leafUv.map((p) => p[n])), Math.max(...leafUv.map((p) => p[n]))])
  const leafAt = (k) => new V().fromBufferAttribute(crown.attributes.position, k)
  const leafLong = leafAt(1).distanceTo(leafAt(4)), leafWide = leafAt(0).distanceTo(leafAt(2)), leafRoot = centre(crown.rigLinks[0], leafSeat[0])
  const leafTurned = leafRoot.distanceTo(leafAt(4)) < leafRoot.distanceTo(leafAt(1))
  let laid = ''
  const barkColor = wood.attributes.color.array.slice(), deadTone = new T.Color(NOBI.dead).toArray(), deadLimbs = []
  function layShoots() {
    const key = comparing ? 'before' : state.n + '/' + state.y
    if (key === laid) return
    laid = key
    const list = comparing ? [] : state.shoots.slice(0, state.n), nor = wood.attributes.normal, col = wood.attributes.color, uv = wood.attributes.uv
    kids.forEach((k, i) => { if (k.length > kidsOfTree[i]) k.length = kidsOfTree[i] })
    baseCache.length = Math.min(baseCache.length, N0)
    size.set(sizeOfTree)
    sprigLimb.length = sprigSeat.length = 0
    for (const i of deadLimbs) for (let v = first[i]; v < first[i + 1]; v++) { swell.setX(v, 0); col.array.set(barkColor.subarray(3 * v, 3 * v + 3), 3 * v) }
    deadLimbs.length = 0
    const P = sprig.attributes.position, Q = sprig.attributes.normal, U = sprig.attributes.uv, C = sprig.attributes.color
    N = N0 + list.length
    list.forEach(([h, q, ang, len, r0, born, kind], k) => {
      const i = N0 + k, age = state.y - born, way = NOBI.way[kind], tone = tones[(born - 1) % tones.length], leafTone = leafTones[(born - 1) % leafTones.length]
      host[i] = h; seat[i] = q; kids[h].push(i)
      size[i] = 1
      for (let a = h; a > 0 && size[a] < 1; a = host[a]) size[a] = 1 // 伸びた枝の元は、遠くでも見せる
      const axis = axisAt(h, q), out = around(axis, ang), p = centre(h, q).addScaledVector(out, girth(h, q) * (kind === 'next' || kind === 'lead' ? 0 : 0.6))
      const d0 = axis.clone().multiplyScalar(way[0]).addScaledVector(out, way[1]).normalize()
      const d1 = axis.clone().multiplyScalar(way[2]).addScaledVector(out, way[3]).addScaledVector(UP, way[4]).normalize()
      const d = d0.clone(), x = around(d0, 1), y = new V(), n = new V(), rad = r0 * (1 + 0.45 * age), dice = nobiDice(k * 7919 + born)
      for (let r = 0; r <= SR; r++) {
        const t = r / SR
        d.copy(d0).lerp(d1, t ** 0.7).normalize()
        if (r) p.addScaledVector(d, len / SR)
        x.projectOnPlane(d).normalize(); y.crossVectors(d, x)
        const m = ringAt[i] + r, rr = rad * (1 - 0.62 * t)
        mid.set([p.x, p.y, p.z], 3 * m); thick[m] = rr
        for (let s = 0; s <= SS; s++) {
          const v = first[i] + r * (SS + 1) + s, g = (s / SS) * Math.PI * 2
          n.copy(x).multiplyScalar(Math.cos(g)).addScaledVector(y, Math.sin(g))
          orig.set([p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr], 3 * v)
          nor.setXYZ(v, n.x, n.y, n.z); col.setXYZ(v, ...tone); swell.setX(v, 1); uv.setXY(v, s / SS, t * len)
        }
      }
      const leaves = Math.min(SPRIG, Math.max(3, Math.round(len / 0.075)))
      for (let j = 0; j < leaves; j++) {
        const at = ((j + 0.8) / leaves) * SR * 0.99, b = centre(i, at), along = axisAt(i, at), side = around(along, (j % 2 ? 1 : -1) * 1.45 + (dice() - 0.5) * 0.5)
        const L = side.multiplyScalar(0.85).addScaledVector(along, 0.5).normalize(), face = UP.clone().projectOnPlane(L).normalize(), W = L.clone().cross(face)
        const long = leafLong * (1 + 0.35 * dice()), wide = leafWide * (long / leafLong), v0 = sprigLimb.length * 6
        leafUv.forEach(([a, c], e) => {
          const v = (c - vLow) / (vHigh - vLow), l = (leafTurned ? 1 - v : v) * long, w = ((a - uLow) / (uHigh - uLow) - 0.5) * wide
          P.setXYZ(v0 + e, b.x + L.x * l + W.x * w, b.y + L.y * l + W.y * w, b.z + L.z * l + W.z * w)
          Q.setXYZ(v0 + e, face.x, face.y, face.z); U.setXY(v0 + e, a, c); C.setXYZ(v0 + e, ...leafTone)
        })
        sprigLimb.push(i); sprigSeat.push(at)
      }
    })
    if (!comparing) for (const key in state.dead) { // 枯れ込んだ所。0.6 は「色は塗るが、あまり太くしない」印
      const i = +key
      deadLimbs.push(i)
      for (let v = first[i] + Math.ceil(state.dead[key]) * (sides[i] + 1); v < first[i + 1]; v++) { swell.setX(v, 0.6); col.setXYZ(v, ...deadTone) }
    }
    const a = 3 * first[N0], b = 3 * first[N]
    pos.array.set(orig.subarray(a, b), a); redWood.attributes.position.array.set(orig.subarray(a, b), a)
    for (const g of [nor, col, uv, swell, P, Q, U, C]) g.needsUpdate = true
    order = Array.from({ length: N }, (_, i) => i).sort((a, b) => size[b] - size[a] || a - b)
    shownWhole = countOver(finestAt(wholeDistance))
  }

  /* ---------- 選んだ枝だけに目を向ける ---------- */
  // 枝を選んでいる間は、選んだ枝の前後左右の近くだけを残す。それより手前の枝は消し、離れた枝は薄くする。
  // 選んだ枝から幹までの道すじは、離れていても残す。
  // 位置はカメラから見た座標で毎回計算するので、木を回しても手前だけが消える。
  const focus = { on: { value: 0 }, a: { value: new V() }, b: { value: new V() }, c: { value: new V() }, near: { value: 1 }, front: { value: 0.3 } }
  const focusFrom = new V(), focusTo = new V(), focusRoot = new V()
  const pad = { value: 0 } // 伸びた枝を、画面の上でも見える太さまでふくらませる量（m）
  function watch(material, swells) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material)
    material.onBeforeCompile = (sh, r) => {
      before.call(material, sh, r)
      Object.assign(sh.uniforms, { fOn: focus.on, fA: focus.a, fB: focus.b, fC: focus.c, fNear: focus.near, fFront: focus.front })
      if (swells) {
        sh.uniforms.fPad = pad
        sh.vertexShader = 'attribute float swell; uniform float fPad; varying float vSwell;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vSwell = swell;\ntransformed += normalize(objectNormal) * fPad * swell;\n#include <project_vertex>')
        sh.fragmentShader = 'varying float vSwell;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'if (vSwell > .5) outgoingLight = vColor.rgb * (.82 + .3 * clamp(normal.y * .6 + normal.z * .5, 0., 1.)); // 影で暗くならない、見分け用の色\n#include <opaque_fragment>')
      }
      sh.fragmentShader = 'uniform float fOn, fNear, fFront; uniform vec3 fA, fB, fC;\n' + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          vec3 fP = -vViewPosition, fAB = fB - fA;
          vec3 fQ = fA + fAB * clamp(dot(fP - fA, fAB) / max(dot(fAB, fAB), 1e-5), 0., 1.);
          float fHide = smoothstep(fFront, fFront + .3, fP.z - fQ.z) * fOn;
          if (fHide > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) + .001) discard;
          vec3 fAC = fC - fA; // 選んだ枝から幹までの道すじ
          float fWay = distance(fP, fA + fAC * clamp(dot(fP - fA, fAC) / max(dot(fAC, fAC), 1e-5), 0., 1.));
          float fFar = min(smoothstep(fNear * .7, fNear * 1.5, distance(fP, fQ)), smoothstep(.45, 1.1, fWay)) * fOn;
          fFar = max(fFar, smoothstep(fFront - .4, fFront + .02, fP.z - fQ.z) * fOn); // 手前は、薄くなってから消える`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.875, .905, .895), fFar * .84);`)
    }
    material.customProgramCacheKey = () => key() + 'watch'
  }
  redWood.setAttribute('swell', swell)
  redBark.material.onBeforeCompile = (sh) => {
    sh.uniforms.fPad = pad
    sh.vertexShader = 'attribute float swell; uniform float fPad;\n' + sh.vertexShader.replace('#include <project_vertex>', 'transformed += normalize(objectNormal) * fPad * 1.3 * swell;\n#include <project_vertex>')
  }
  watch(bark.material, true); watch(leaf.material); watch(newLeafMat); watch(faces.material)
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
  function aim() {
    if (!pick) return
    const last = Math.min(rows[pick.i], end[pick.i])
    centre(pick.i, pick.q, focusFrom); centre(pick.i, last, focusTo)
    focus.near.value = T.MathUtils.clamp(1 + 0.35 * focusFrom.distanceTo(focusTo), 1.6, 3) * Math.max(0.55, SCALE)
    const h = host[pick.i]
    let limb = pick.i
    while (host[limb] > 0) limb = host[limb]
    centre(limb, limb ? skip[limb] : kids[0].length ? Math.min(...kids[0].map((k) => seat[k])) : 0, focusRoot)
    focus.front.value = 0.12 + 0.25 * focus.near.value + (h >= 0 ? girth(h, seat[pick.i]) : girth(pick.i, pick.q))
  }
  // 描く直前に呼ぶ。切り替わりの途中なら true。端末の速さによらず、約0.3秒で切り替わる
  let focusAt = 0
  function followFocus() {
    cam.updateMatrixWorld()
    focus.a.value.copy(focusFrom).applyMatrix4(cam.matrixWorldInverse)
    focus.b.value.copy(focusTo).applyMatrix4(cam.matrixWorldInverse)
    focus.c.value.copy(focusRoot).applyMatrix4(cam.matrixWorldInverse)
    const goal = pick ? 1 : 0, now = performance.now(), step = Math.min(200, now - focusAt) / 300
    focusAt = now
    if (calm || Math.abs(goal - focus.on.value) <= step) { focus.on.value = goal; return false }
    focus.on.value += goal ? step : -step
    return true
  }
  // 手前にあって消えている所は、さわっても選ばない
  const spot = new V(), axisAB = new V()
  function veiled(x, y, z) {
    if (!pick) return false
    spot.set(x, y, z).applyMatrix4(cam.matrixWorldInverse)
    const a = focus.a.value, f = axisAB.subVectors(focus.b.value, a)
    const t = T.MathUtils.clamp(((spot.x - a.x) * f.x + (spot.y - a.y) * f.y + (spot.z - a.z) * f.z) / (f.lengthSq() || 1), 0, 1)
    return spot.z - (a.z + f.z * t) > focus.front.value + 0.15
  }

  // 切り口の輪。途中で止めるときはまっすぐ、枝分かれの先で切るときは、残す枝の側を高く、反対側を低く斜めにする
  function cutRing(i, q) {
    const w = sides[i] + 1, r = Math.min(rows[i] - 1, Math.floor(q)), f = q - r, a = 3 * (first[i] + r * w)
    const ring = new Float32Array(3 * w)
    for (let k = 0; k < 3 * w; k++) ring[k] = orig[a + k] + (orig[a + 3 * w + k] - orig[a + k]) * f
    const stay = kids[i].filter((k) => seat[k] < q && q < forkEnd(i, k) + 0.06).sort((x, y) => thick[ringAt[y] + skip[y]] - thick[ringAt[x] + skip[x]])[0]
    if (stay == null) return ring
    const c = centre(i, q), low = centre(i, r), axis = centre(i, Math.min(rows[i], q + 0.2)).sub(c).normalize()
    const toward = centre(stay, Math.min(rows[stay], skip[stay] + 1.5)).sub(centre(stay, skip[stay])).projectOnPlane(axis).normalize()
    const floor = -0.9 * c.distanceTo(low), d = new V()
    for (let k = 0; k < w; k++) {
      d.set(ring[3 * k], ring[3 * k + 1], ring[3 * k + 2]).sub(c)
      const h = Math.max(floor, 0.55 * d.dot(toward))
      ring[3 * k] += axis.x * h; ring[3 * k + 1] += axis.y * h; ring[3 * k + 2] += axis.z * h
    }
    return ring
  }
  const moveRing = (array, i, ring, q) => array.set(cutRing(i, q), 3 * (first[i] + ring * (sides[i] + 1)))
  const restore = (array, moved) => { for (const [i, r] of moved) { const w = 3 * (sides[i] + 1), a = 3 * first[i] + r * w; array.set(orig.subarray(a, a + w), a) } moved.length = 0 }
  const movedMain = [], movedRed = []
  const end = new Float32Array(CAP), gone = new Uint8Array(CAP), red = new Uint8Array(CAP)
  const put = (geo, list) => {
    if (!geo.index || geo.index.array.length < list.length) geo.setIndex(new T.BufferAttribute(new Uint32Array(Math.max(list.length, 300)), 1))
    geo.index.array.set(list); geo.index.needsUpdate = true; geo.setDrawRange(0, list.length)
  }

  const keepTo = new Uint32Array(CAP + 1), fallTo = new Uint32Array(CAP + 1)
  let shown = -1, shownWhole = N0
  function setDetail(force) {
    const away = cam.position.distanceTo(ctl.target)
    finest = finestAt(away)
    pad.value = Math.max(0, (1.1 * away * 2 * Math.tan((cam.fov * Math.PI) / 360)) / (stage.clientHeight || 600) - 0.006)
    const n = countOver(finest)
    if (n === shown && !force) return
    shown = n
    wood.setDrawRange(0, keepTo[n]); redWood.setDrawRange(0, fallTo[n])
  }
  const finestAt = (d) => ((NEAR + (FAR - NEAR) * Math.min(1.3, d / wholeDistance)) * d * 2 * Math.tan((cam.fov * Math.PI) / 360)) / (stage.clientHeight || 600)
  // 影は、全体を見たときの枝の数でそろえる（近づくたびに影が変わらないように）
  bark.onBeforeShadow = () => wood.setDrawRange(0, keepTo[shownWhole]); bark.onAfterShadow = () => wood.setDrawRange(0, keepTo[shown])
  redBark.onBeforeShadow = () => redWood.setDrawRange(0, fallTo[shownWhole]); redBark.onAfterShadow = () => redWood.setDrawRange(0, fallTo[shown])

  let pick = null // 選んでいる枝 { i, q }
  let comparing = false
  function survey(cuts) {
    for (let i = 0; i < N; i++) {
      const h = host[i]
      gone[i] = drop[i] || (h >= 0 && (gone[h] || seat[i] > end[h])) ? 1 : 0
      end[i] = cuts[i] ?? Infinity
    }
  }
  function build(shadow = true) {
    layShoots()
    const cuts = comparing ? {} : state.cuts
    survey(cuts)
    for (let i = 0; i < N; i++) red[i] = pick && host[i] >= 0 && i !== pick.i && (red[host[i]] || (host[i] === pick.i && seat[i] > pick.q)) ? 1 : 0
    restore(pos.array, movedMain); restore(redWood.attributes.position.array, movedRed)
    // 太い枝から順に並べておき、見せる本数だけを変える。選んだ枝とその元は、いつも見せる
    const keep = [], fall = []
    const add = (i) => {
      if (gone[i]) return
      for (let t = triFrom[i]; t < triFrom[i + 1]; t++) {
        const k = triList[t], r = triRow[k], o = 3 * k
        if (r >= end[i]) continue
        const chosen = pick && pick.i === i
        if (!red[i] && (!chosen || r < pick.q)) keep.push(woodIndex[o], woodIndex[o + 1], woodIndex[o + 2])
        if (red[i] || (chosen && r + 1 > pick.q)) fall.push(woodIndex[o], woodIndex[o + 1], woodIndex[o + 2])
      }
    }
    const always = new Set()
    for (let i = pick ? pick.i : 0; i > 0; i = host[i]) always.add(i)
    always.forEach(add)
    keepTo[0] = keep.length; fallTo[0] = fall.length
    order.forEach((i, n) => { if (!always.has(i)) add(i); keepTo[n + 1] = keep.length; fallTo[n + 1] = fall.length })
    const shift = (array, moved, i, ring, q) => { moveRing(array, i, ring, q); moved.push([i, ring]) }
    const ends = []
    for (const key in cuts) {
      const i = +key, q = cuts[key]
      if (gone[i]) continue
      const ring = Math.min(rows[i], Math.floor(q) + 1)
      if (red[i] || (pick && pick.i === i)) shift(redWood.attributes.position.array, movedRed, i, ring, q)
      if (!red[i] && !(pick && pick.i === i)) { shift(pos.array, movedMain, i, ring, q); ends.push([i, q]) }
    }
    if (pick) {
      const r = Math.floor(pick.q)
      shift(pos.array, movedMain, pick.i, Math.min(rows[pick.i], r + 1), pick.q)
      shift(redWood.attributes.position.array, movedRed, pick.i, r, pick.q)
    }
    pos.needsUpdate = redWood.attributes.position.needsUpdate = true
    put(wood, keep); put(redWood, fall)
    setDetail(true)
    redBark.visible = fall.length > 0
    drawFaces(ends)

    leaf.visible = state.leaf
    redLeaf.visible = false
    if (state.leaf) {
      const on = [], off = []
      for (let o = 0; o < leafIndex.length; o += 3) {
        const l = Math.floor(leafIndex[o] / stride), i = crown.rigLinks[2 * l]
        if (gone[i] || leafSeat[l] > end[i]) continue
        const out = red[i] || (pick && pick.i === i && leafSeat[l] > pick.q) ? off : on
        out.push(leafIndex[o], leafIndex[o + 1], leafIndex[o + 2])
      }
      put(crown, on); put(redCrown, off)
      redLeaf.visible = off.length > 0
      const fresh = [], cutOff = []
      sprigLimb.forEach((i, l) => {
        if (gone[i] || sprigSeat[l] > end[i]) return
        const out = red[i] || (pick && pick.i === i && sprigSeat[l] > pick.q) ? cutOff : fresh
        for (let k = 0; k < 12; k++) out.push(6 * l + leafIndex[k])
      })
      put(sprig, fresh); put(redSprig, cutOff)
    }
    newLeaf.visible = redNewLeaf.visible = state.leaf
    aim()
    if (shadow) R.shadowMap.needsUpdate = true
    draw()
  }
  // 切り口。外側が白っぽく、芯へいくほど濃い
  function drawFaces(ends) {
    const p = [], c = [], ix = [], n = new V(), a = new V(), b = new V(), nn = []
    const tone = [[1, '#8a6f4e'], [0.93, '#efdcb4'], [0.55, '#e6c892'], [0.5, '#cf9f66'], [0, '#b98650']].map(([k, h]) => [k, new T.Color(h)])
    for (const [i, q] of ends) {
      const w = sides[i], ring = cutRing(i, q), h = 3 * Math.floor(w / 4)
      a.set(0, 0, 0)
      for (let k = 0; k < w; k++) { a.x += ring[3 * k] / w; a.y += ring[3 * k + 1] / w; a.z += ring[3 * k + 2] / w }
      b.set(ring[h] - a.x, ring[h + 1] - a.y, ring[h + 2] - a.z)
      n.set(ring[0] - a.x, ring[1] - a.y, ring[2] - a.z).cross(b).normalize()
      if (n.dot(centre(i, Math.min(rows[i], q + 0.3)).sub(centre(i, q))) < 0) n.negate()
      const lift = 0.004
      tone.forEach(([k, col], t) => {
        const at = p.length / 3
        for (let s = 0; s <= w; s++) {
          p.push(a.x + (ring[3 * s] - a.x) * k + n.x * lift, a.y + (ring[3 * s + 1] - a.y) * k + n.y * lift, a.z + (ring[3 * s + 2] - a.z) * k + n.z * lift)
          c.push(col.r, col.g, col.b); nn.push(n.x, n.y, n.z)
          if (t && s) ix.push(at + s - 1, at + s, at + s - w - 1, at + s - 1, at + s - w - 1, at + s - w - 2)
        }
      })
    }
    faces.geometry.dispose()
    const g = (faces.geometry = new T.BufferGeometry())
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3))
    g.setIndex(ix)
    faces.visible = ix.length > 0
  }

  /* ---------- 見る ---------- */
  ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.rotateSpeed = 0.75; ctl.zoomToCursor = true
  ctl.minDistance = 0.7 * Math.max(0.5, SCALE); ctl.maxDistance = 45; ctl.maxPolarAngle = Math.PI * 0.6
  function fit() {
    const tan = Math.tan((cam.fov * Math.PI) / 360)
    const d = Math.max((TOP * 1.12) / 2 / tan, WIDE / 2 / tan / cam.aspect) + 1.5 * SCALE
    ctl.target.set(MID.x, TOP * 0.49, MID.z)
    cam.position.set(MID.x + d * 0.22, TOP * 0.44, MID.z + d * 0.975)
    ctl.update(); wholeDistance = cam.position.distanceTo(ctl.target); setDetail()
    if (shownWhole !== shown) { shownWhole = shown; R.shadowMap.needsUpdate = true }
    draw()
  }
  let dirty = true, running = false
  const draw = () => { dirty = true; if (!running) { running = true; requestAnimationFrame(loop) } }
  let still = 0
  function loop() {
    const moved = ctl.update()
    if (moved || dirty) { dirty = false; still = 0; if (cam.position.y < 0.25) cam.position.y = 0.25; setDetail(); if (followFocus()) dirty = true; R.render(scene, cam) } else still++
    if (still < 20) requestAnimationFrame(loop)
    else { running = false; still = 0 }
  }
  ctl.addEventListener('change', draw)
  ctl.addEventListener('start', draw)
  let wasFit = false
  const resize = new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight
    if (!w || !h) return
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix()
    if (!wasFit) { wasFit = true; fit() }
    draw()
  })

  /* ---------- 枝を選ぶ ---------- */
  function findLimb(x, y) {
    const w = stage.clientWidth, h = stage.clientHeight
    cam.updateMatrixWorld()
    const m = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements
    const scale = h / 2 / Math.tan((cam.fov * Math.PI) / 360), near = cam.position.distanceTo(ctl.target) - 6
    const a = [0, 0, 0], b = [0, 0, 0]
    const project = (o, out) => {
      const X = mid[o], Y = mid[o + 1], Z = mid[o + 2], q = m[3] * X + m[7] * Y + m[11] * Z + m[15]
      out[0] = ((m[0] * X + m[4] * Y + m[8] * Z + m[12]) / q * 0.5 + 0.5) * w
      out[1] = (0.5 - (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / q * 0.5) * h
      out[2] = q
    }
    // 伸びた枝は細いので、太い枝とは別に一番近いものを覚えておき、あとでどちらにさわったかを決める
    const near2 = [{ score: 26 }, { score: 26 }]
    for (let i = 0; i < N; i++) {
      if ((i && host[i] < 0) || gone[i] || size[i] < finest) continue
      const last = Math.min(rows[i], end[i]), young = i >= N0 ? 1 : 0, best = near2[young]
      for (let r = skip[i]; r < last; r++) {
        project(3 * (ringAt[i] + r), a); project(3 * (ringAt[i] + r + 1), b)
        if (a[2] < 0.05 || b[2] < 0.05) continue
        const dx = b[0] - a[0], dy = b[1] - a[1]
        const f = Math.max(0, Math.min(1, last - r, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)))
        const depth = a[2] + (b[2] - a[2]) * f, px = ((thick[ringAt[i] + r] + (young ? pad.value : 0)) * scale) / depth
        const d = Math.max(0, Math.hypot(a[0] + dx * f - x, a[1] + dy * f - y) - px)
        // 細すぎて見えない枝と、奥に隠れた枝は選びにくくする
        const score = d + (young ? 0 : Math.max(0, 1.6 - px) * 7) + Math.max(0, depth - near) * 0.5
        if (score < best.score && d < 24) {
          const o = 3 * (ringAt[i] + r)
          if (veiled(mid[o] + (mid[o + 3] - mid[o]) * f, mid[o + 1] + (mid[o + 4] - mid[o + 1]) * f, mid[o + 2] + (mid[o + 5] - mid[o + 2]) * f)) continue
          Object.assign(best, { score, i, q: r + f, d, depth, px })
        }
      }
    }
    const [old, young] = near2
    if (young.i == null) return old.i == null ? null : old
    if (old.i == null) return young
    // 太い枝の真うしろに隠れている伸びた枝は選ばない。見えている伸びた枝は、太い枝より先に選ぶ
    const hidden = old.d === 0 && old.px > 3 && old.depth < young.depth - 0.05
    // 太い枝の真上にさわったときは、伸びた枝にもほぼ重なっている場合だけ伸びた枝にする
    const reachOf = old.d === 0 && old.px > 1.5 ? 3.5 : Math.max(12, old.d)
    return !hidden && young.d < reachOf ? young : old
  }
  const open = (i) => stops(i).filter((q) => q < end[i] - 0.1)
  function choose(hit) {
    const list = open(hit.i)
    if (!list.length) return null
    if (!hit.i && hit.q < list[0]) return null
    let q = list[0]
    for (const s of list) if (s <= hit.q + 0.1) q = s
    return { i: hit.i, q }
  }
  // 手前の枝分かれへ。枝の付け根まで来たら、もとの枝へ移る
  function nearer({ i, q }) {
    const before = open(i).filter((s) => s < q - 0.01)
    if (before.length) return { i, q: before.at(-1) }
    if (!i) return null
    const h = host[i], list = open(h).filter((s) => s < seat[i])
    return list.length ? { i: h, q: list.at(-1) } : null
  }
  const farther = ({ i, q }) => { const next = open(i).find((s) => s > q + 0.01); return next == null ? null : { i, q: next } }

  let down = null, fingers = 0
  canvas.addEventListener('pointerdown', (e) => { fingers = e.isPrimary ? 1 : fingers + 1; down = fingers === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null })
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => {
    fingers = Math.max(0, fingers - 1)
    if (k === 'pointerup' && down && e.target === canvas && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9 && e.timeStamp - down.t < 600) tap(e)
    if (!fingers) down = null
  })
  function tap(e) {
    if (comparing) return toast('いまは切る前の木です', '今の木へ', () => $('compare').click())
    const box = canvas.getBoundingClientRect()
    survey(state.cuts)
    const hit = findLimb(e.clientX - box.left, e.clientY - box.top)
    if (!hit) { if (pick) setPick(null); return }
    const next = choose(hit)
    if (!next) return toast(hit.i ? 'ここには切れる所がありません' : '幹の下のほうは切れません。枝にさわってください')
    setPick(next)
  }
  function setPick(next) { pick = next; if (next) $('toast').hidden = true; build(false); show() }

  /* ---------- 横棒で切る位置を動かす ---------- */
  // 左が手前（付け根）、右が枝先。小さな丸は枝分かれで、近づくとそこに止まる
  const rail = $('rail')
  const reach = () => { const list = open(pick.i); return [list[0], Math.min(rows[pick.i], end[pick.i]) - 0.12, list] }
  function showSlide() {
    $('slide').hidden = !pick
    if (!pick) return
    const [lo, hi, list] = reach(), at = (q) => T.MathUtils.clamp((q - lo) / (hi - lo || 1), 0, 1) * 100
    const apart = (13 / (rail.clientWidth || 300)) * 100 // 丸どうしが重ならない間隔
    const dots = list.reduce((d, q) => (d.length && at(q) - at(d.at(-1)) < apart ? d : [...d, q]), [])
    $('ticks').replaceChildren(...dots.map((q) => { const t = document.createElement('i'); t.style.left = at(q) + '%'; return t }))
    $('knob').style.left = at(pick.q) + '%'
    const n = list.findIndex((q) => Math.abs(q - pick.q) < 0.02)
    const text = n < 0 ? '枝の途中で止める' : n === 0 && pick.i ? '付け根で切る' : '枝分かれで切る'
    $('where').textContent = text
    rail.setAttribute('aria-valuenow', Math.round(at(pick.q))); rail.setAttribute('aria-valuetext', text)
  }
  let want = null
  function slideTo(share) {
    if (!pick) return
    const [lo, hi, list] = reach(), pull = ((hi - lo) * 6) / (rail.clientWidth || 300)
    let q = lo + (hi - lo) * T.MathUtils.clamp(share, 0, 1)
    const close = list.reduce((a, b) => (Math.abs(b - q) < Math.abs(a - q) ? b : a))
    if (Math.abs(close - q) < pull) q = close
    if (want === null) requestAnimationFrame(() => { const w = want; want = null; if (pick && w) setPick(w) })
    want = { i: pick.i, q }
  }
  const byFinger = (e) => { const r = rail.getBoundingClientRect(); slideTo((e.clientX - r.left) / r.width) }
  rail.addEventListener('pointerdown', (e) => { rail.setPointerCapture(e.pointerId); byFinger(e) })
  rail.addEventListener('pointermove', (e) => { if (rail.hasPointerCapture(e.pointerId)) byFinger(e) })
  rail.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
    if (!d || !pick) return
    e.preventDefault()
    const [lo, hi] = reach()
    setPick({ i: pick.i, q: T.MathUtils.clamp(pick.q + (d * (hi - lo)) / 50, lo, hi) })
  })
  ctl.addEventListener('end', () => { if (pick) show() }) // 近づくと枝分かれの数が変わる

  /* ---------- 切る・戻す ---------- */
  const snap = () => ({ cuts: state.cuts, n: state.n, y: state.y, p: state.p, w: state.w, dead: state.dead || {} })
  function change(next) {
    state.undo.push(snap()); if (state.undo.length > 80) state.undo.shift()
    state.redo = []; Object.assign(state, next)
  }
  const settle = () => { pick = null; save(); build(); show() }
  $('cut').onclick = () => {
    if (!pick) return
    const cuts = { ...state.cuts, [pick.i]: +pick.q.toFixed(3) }
    survey(cuts)
    for (const k in cuts) if (gone[k]) delete cuts[k] // 落ちた枝の中の古い切り口は数えない
    change({ cuts }); settle()
  }
  const undo = () => {
    if (!state.undo.length) return
    const year = state.y
    state.redo.push(snap()); Object.assign(state, state.undo.pop()); settle()
    toast(state.y < year ? '1年戻しました' : '1つ戻しました', 'やり直す', redo)
  }
  const redo = () => {
    if (!state.redo.length) return
    state.undo.push(snap()); Object.assign(state, state.redo.pop()); settle()
  }

  /* ---------- 1年進める ---------- */
  function leavesLeft(cuts) {
    survey(cuts)
    let n = 0
    for (let l = 0; l < leafCount; l++) { const i = crown.rigLinks[2 * l]; if (!gone[i] && leafSeat[l] <= end[i]) n++ }
    sprigLimb.forEach((i, l) => { if (!gone[i] && sprigSeat[l] <= end[i]) n++ })
    return n
  }
  // どう切ったか。付け根で抜いた／枝分かれで残した枝に切り替えた／途中で止めた
  function kindOfCut(i, q) {
    if (i && q <= (baseCache[i] ??= baseStop(i)) + 0.03) return { how: 'base' }
    const pulled = (k) => end[k] < Infinity && end[k] <= (baseCache[k] ??= baseStop(k)) + 0.03
    const stay = kids[i].filter((k) => !gone[k] && !pulled(k) && seat[k] < q && q <= forkEnd(i, k) + 0.06).sort((a, b) => thick[ringAt[b] + skip[b]] - thick[ringAt[a] + skip[a]])[0]
    return stay == null ? { how: 'stop' } : { how: 'fork', stay }
  }
  // その枝の、切り口より手前に葉が残るか（松は、葉のある所からしか芽が出ない）
  const leafFrom = new Float32Array(CAP).fill(Infinity)
  for (let l = 0; l < leafCount; l++) { const i = crown.rigLinks[2 * l]; leafFrom[i] = Math.min(leafFrom[i], leafSeat[l]) }
  const leafy = (i, q) => (i >= N0 ? q > 0.6 : q > leafFrom[i] + 0.05)
  function growYear() {
    const year = state.y + 1, before = leavesLeft(state.p), loss = Math.max(0, 1 - leavesLeft(state.cuts) / before)
    // 葉を多く落とすほど、残った芽は強く伸びる。松は反対に、落としすぎると弱る
    const power = RULE.pine ? Math.max(0.4, 1 - Math.max(0, loss - NOBI.leafLimit) * 1.6) : 1 + Math.min(0.7, Math.max(0, loss - 0.1) * 1.5)
    const born = [], w = { stop: 0, fork: 0, thin: 0, base: 0, dead: 0, rot: 0, loss }, dead = { ...state.dead }
    const add = (h, q, ang, len, kind) => { if (state.n + born.length < MORE) born.push([h, +q.toFixed(2), +ang.toFixed(2), +len.toFixed(2), +NOBI.radius(len).toFixed(4), year, kind]) }
    const tip = (i, dice) => {
      if (gone[i] || end[i] < Infinity) return
      const len = nobiLead(RULE, power, dice)
      add(i, rows[i], 0, len, 'lead')
      if (RULE.whorl) for (const ang of [1.35, -1.35]) add(i, rows[i] - 0.12, ang, len * (0.5 + 0.15 * dice()), 'side')
    }
    for (const key in state.cuts) {
      const i = +key, q = state.cuts[key]
      if (gone[i] || state.p[key] === q) continue // 前の年までに切った所は、もう伸び終わっている
      const dice = nobiDice(i * 31 + year * 977 + Math.round(q * 100)), R0 = girth(i, q), { how, stay } = kindOfCut(i, q)
      if (RULE.rot && R0 >= RULE.rot) w.rot++
      const burst = (list, kind) => {
        const low = i ? (baseCache[i] ??= baseStop(i)) + 0.05 : stops(0)[0] ?? 0
        list.forEach(({ down, ang, len }, k) => { const at = q - down / rowLength(i, q); if (at > low || !k) add(i, Math.max(at, Math.min(low, q - 0.05)), ang, len, kind) })
      }
      if (how === 'base') {
        w.base++
        for (const b of nobiBase(RULE, R0, power, dice)) { const h = host[i], at = seat[i] + b.along / rowLength(h, seat[i]); if (at < end[h] - 0.1 && at < rows[h]) add(h, at, b.ang, b.len, 'base') }
      } else if (how === 'fork' && girth(stay, skip[stay]) >= R0 * RULE.third) {
        w.fork++
        tip(stay, dice)
        kids[stay].filter((k) => k < N0).slice(-3).forEach((k) => tip(k, dice))
      } else if (RULE.pine && !leafy(i, q)) { // 葉のない所で止めた：手前の枝分かれまで枯れ込む
        w.dead++
        const live = kids[i].filter((k) => !gone[k] && seat[k] < q).map((k) => seat[k])
        dead[i] = live.length ? Math.max(...live) + 0.3 : skip[i]
      } else {
        w[how === 'fork' ? 'thin' : 'stop']++
        burst(nobiStop(RULE, R0, power, dice, how === 'fork' ? 0.6 : 1), how === 'fork' ? 'thin' : 'stop')
        if (how === 'fork') tip(stay, dice)
      }
    }
    // 去年伸びた枝は、先が伸びて横枝を出す
    for (let i = N0; i < N; i++) {
      const [, , , len, , bornAt] = state.shoots[i - N0], dice = nobiDice(i * 13 + year)
      if (gone[i] || end[i] < Infinity || bornAt !== state.y) continue
      add(i, SR, 0, len * (RULE.pine ? 0.85 : 0.5), 'next')
      if (RULE.pine ? len > 0.1 : len > 0.45) for (const [at, side, share] of RULE.sides) add(i, at, side + (dice() - 0.5) * 0.4, len * share * (0.8 + 0.4 * dice()), 'side')
    }
    // 葉を落としすぎると、幹や大枝から胴吹きが出る
    const big = []
    for (let i = 0; i < N0; i++) if (!gone[i] && (host[i] >= 0 || !i) && thick[ringAt[i] + skip[i]] > 0.045 * Math.max(0.6, SCALE) && rows[i] > 7) big.push(i)
    const dice = nobiDice(year * 7 + big.length)
    for (let k = nobiFlush(RULE, loss); k > 0 && big.length; k--) {
      if (dice() < (RULE.root || 0)) { add(0, rows[0] * (0.01 + 0.03 * dice()), dice() * 6.28, 0.4 + 0.7 * dice() * power, 'root'); continue }
      const i = big[Math.floor(dice() ** 1.6 * big.length)], low = i ? (baseCache[i] ??= baseStop(i)) + 0.3 : rows[0] * 0.2, high = Math.min(rows[i] * 0.75, end[i] - 0.3)
      if (high > low) add(i, low + (high - low) * dice(), (dice() - 0.5) * 4.4, 0.25 + 0.55 * dice() * power, 'flush')
    }
    return { born, w, dead }
  }
  $('grow').onclick = () => {
    if (comparing) { comparing = false; build() }
    if (!state.y && !Object.keys(state.cuts).length) return toast('先に、枝を切ってください')
    if (state.y >= NOBI.lastYear) return toast('進められるのは' + NOBI.lastYear + '年後までです')
    const { born, w, dead } = growYear()
    state.shoots = state.shoots.slice(0, state.n).concat(born)
    change({ n: state.n + born.length, y: state.y + 1, p: { ...state.cuts }, w, dead }); settle()
  }
  function showNote() {
    const on = state.y > 0 && !pick && !comparing
    $('d-note').hidden = !on
    if (!on) return
    const c = {}, w = state.w || {}
    for (const s of state.shoots.slice(0, state.n)) if (s[5] === state.y) c[s[6]] = (c[s[6]] || 0) + 1
    $('noteTitle').textContent = state.y + '年後：なぜこう伸びた？'
    const lines = [
      w.stop && ['途中で止めた所（' + w.stop + 'か所）', SAY.stop(w, c)],
      w.dead && ['葉のない所で止めた所（' + w.dead + 'か所）', '松は、葉のない枝からは芽が出ません。手前の枝分かれまで枯れ込みました（灰色の所）。枯れた所は、付け根か枝分かれで外します。'],
      w.fork && ['枝分かれで切り替えた所（' + w.fork + 'か所）', SAY.fork(w, c)],
      w.thin && ['枝分かれで切ったが、残した枝が細い所（' + w.thin + 'か所）', SAY.thin(w, c)],
      w.base && ['付け根で抜いた所（' + w.base + 'か所）', SAY.base(w, c)],
      w.rot && ['太い切り口（太さ' + Math.round(RULE.rot * 200) + 'cm以上が' + w.rot + 'か所）', SAY.rot(w, c)],
      ['落とした葉', '木全体の約' + Math.round((w.loss || 0) * 100) + '%。' + ((w.loss || 0) > NOBI.leafLimit ? SAY.over(w, c) : SAY.under(w, c))],
      c.next && ['去年伸びた枝', '先が伸びて、横枝も出ました（' + ((c.next || 0) + (c.side || 0)) + '本）。'],
    ].filter(Boolean)
    $('noteList').replaceChildren(...lines.map(([head, text]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = head; li.append(b, document.createElement('br'), text); return li }))
  }
  $('undo').onclick = undo
  $('cancel').onclick = () => setPick(null)
  $('back1').onclick = () => { const n = nearer(pick); if (n) setPick(n) }
  $('fwd1').onclick = () => { const n = farther(pick); if (n) setPick(n) }
  $('compare').onclick = () => { comparing = !comparing; pick = null; $('toast').hidden = true; build(); show() }
  $('leafBtn').onclick = () => { state.leaf = !state.leaf; save(); build(); show() }
  $('whole').onclick = fit
  $('reset').onclick = () => {
    closeMenu()
    if (!state.y && !Object.keys(state.cuts).length) return toast('まだどこも切っていません')
    comparing = false; change({ ...FIRST }); settle()
    toast('最初の木に戻しました', '元に戻す', undo)
  }
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (SHEETS.some((id) => !$(id).hidden)) closeMenu(); else if (pick) setPick(null) }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
  })

  function show() {
    const n = Object.keys(state.cuts).length
    $('onPick').hidden = !pick; $('onIdle').hidden = !!pick
    showSlide(); showNote()
    $('grow').style.visibility = pick || comparing ? 'hidden' : ''
    if (pick) {
      const cm = girth(pick.i, pick.q) * 200, len = lengthFrom(pick.i, pick.q)
      $('sayMain').textContent = '切り口 約' + (cm < 1 ? '1cm以下' : Math.round(cm) + 'cm')
      $('saySub').textContent = '落ちる枝の長さ 約' + len.toFixed(1) + 'm'
      $('back1').disabled = !nearer(pick); $('fwd1').disabled = !farther(pick)
    } else if (comparing) {
      $('sayMain').textContent = '切る前の木'; $('saySub').textContent = '見くらべています'
    } else {
      $('sayMain').textContent = n ? '切った所 ' + n + 'か所' : '枝にさわってください'
      $('saySub').textContent = !saved ? 'この端末に残せていません' : n ? '自動で保存ずみ' : '指で回す・広げて拡大'
    }
    if (!pick && !comparing && saved && state.y) { // 色の見分け方
      $('saySub').replaceChildren(...NOBI.color.slice(0, state.y).map((color, k) => {
        const s = document.createElement('span'), dot = document.createElement('i')
        s.className = 'year'; dot.style.background = color; s.append(dot, k + 1 + '年目')
        return s
      }))
    }
    $('undo').disabled = comparing || !state.undo.length
    $('compare').disabled = !n && !state.y && !comparing
    $('compare').setAttribute('aria-pressed', comparing)
    $('compare').textContent = comparing ? '今の木へ' : 'くらべる'
    $('leafBtn').textContent = state.leaf ? '葉を外す' : '葉を付ける'
    $('leafBtn').disabled = $('whole').disabled = $('grow').disabled = false
  }

  /* ---------- 動きの軽さ ---------- */
  $('made').textContent = '木を作るのにかかった時間：' + (madeMs / 1000).toFixed(1) + '秒'
  $('measure').onclick = () => {
    openSheet(); setPick(null); fit()
    ctl.enabled = false
    const axis = new V(0, 1, 0), from = cam.position.clone().sub(ctl.target)
    let n = 0, t1 = 0, worst = 0, last = 0
    const step = (t) => {
      if (!t1) t1 = last = t
      else { n++; worst = Math.max(worst, t - last); last = t }
      const k = (t - t1) / 3000
      cam.position.copy(from).applyAxisAngle(axis, k * Math.PI * 2).add(ctl.target)
      cam.lookAt(ctl.target); R.render(scene, cam)
      if (k < 1) return requestAnimationFrame(step)
      ctl.enabled = true; fit()
      const fps = n / ((t - t1) / 1000)
      $('speed').textContent = '1秒に' + Math.round(fps) + 'コマ：' + (fps >= 40 ? 'なめらかです' : fps >= 22 ? '使えますが、少しカクつきます' : '重いです。軽くする直しが必要です')
      $('speed').hidden = false; $('d-speed').open = true
      showSheet('menu')
    }
    requestAnimationFrame(step)
  }

  globalThis.claude?.hot?.snapshot?.(() => state)
  build(); show()
  resize.observe(stage)
  $('load').hidden = true
}
start().catch((e) => { $('load').hidden = true; showError(e.message || '読み込めませんでした。画面を開き直してください。') })
}
