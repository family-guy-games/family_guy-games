// qa/mini-games.mjs — roll-blocks 自动验收（DESIGN §10 + 宿主接入）
// 只用仓库已有依赖：node 内置模块 + playwright-core（channel: chrome）。
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import {chromium} from 'playwright-core'
import {pack, launcher, packMiniGame} from '../platform/levels.mjs'

const START = performance.now()
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const read = p => readFileSync(ROOT + p, 'utf8')
const DIRS = ['up', 'down', 'left', 'right']
const OPP = {up: 'down', down: 'up', left: 'right', right: 'left'}
const KEY = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight'}
const VEC = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]}

let pass = 0
class CheckError extends Error {}
function expect(cond, label, detail) {
  if (cond) { pass++; return }
  const extra = detail === undefined ? '' : '\n  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail))
  throw new CheckError('FAIL ' + label + extra)
}
async function block(name, fn) {
  const before = pass
  const t = performance.now()
  await fn()
  console.log(`✓ ${name} — ${pass - before} checks, ${Math.round(performance.now() - t)}ms`)
}
const cmp2 = (a, b) => a[0] - b[0] || a[1] - b[1]
const k2 = c => c[0] + ',' + c[1]
const k3 = c => c[0] + ',' + c[1] + ',' + c[2]
const sortVox = vs => vs.map(v => [v[0], v[1], v[2]]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
const keyVox = vs => sortVox(vs).map(k3).join(';')
const cellsKey = cells => [...cells].map(c => [c[0], c[1]]).sort(cmp2).map(k2).join('|')
function normVox(vs) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity
  for (const v of vs) { if (v[0] < x0) x0 = v[0]; if (v[1] < y0) y0 = v[1]; if (v[2] < z0) z0 = v[2] }
  return sortVox(vs.map(v => [v[0] - x0, v[1] - y0, v[2] - z0]))
}
// 测试自己的种子流（和实现里的 mulberry / layerSeed / fallback 常数无关）
function seedOf(label, i) {
  let h = (0xa5a5f00d ^ Math.imul(i + 1, 0x27d4eb2f)) >>> 0
  for (let k = 0; k < label.length; k++) h = Math.imul(h ^ label.charCodeAt(k), 0x85ebca6b) >>> 0
  h ^= h >>> 15; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 13
  return h >>> 0
}

/* ============================== A. 核心 ============================== */

const rollHtml = read('mini-games/roll-blocks/index.html')
const coreMatch = rollHtml.match(/<script id="core">([\s\S]*?)<\/script>/)
if (!coreMatch) throw new Error('index.html 缺少 <script id="core">')
const coreCtx = vm.createContext({performance})
vm.runInContext(coreMatch[1], coreCtx, {filename: 'roll-blocks-core.js'})
const RB = coreCtx.RollBlocks
if (!RB || typeof RB.generate !== 'function') throw new Error('core 未导出 RollBlocks')

const SHAPE_IDS = Object.keys(RB.SHAPES).sort()

// 独立实现的 «DESIGN §7 滚动公式»：正逆用同一公式，不调用 RollBlocks.rollVoxels。
function rollRaw(vox, dir) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = 0
  for (const [x, y, z] of vox) {
    if (x < x0) x0 = x; if (x > x1) x1 = x
    if (y < y0) y0 = y; if (y > y1) y1 = y
    if (z > z1) z1 = z
  }
  let out, dx, dy
  if (dir === 'right') { out = vox.map(([x, y, z]) => [x1 + 1 + z, y, x1 - x]); dx = x1 + 1; dy = 0 }
  else if (dir === 'left') { out = vox.map(([x, y, z]) => [x0 - z - 1, y, x - x0]); dx = -(z1 + 1); dy = 0 }
  else if (dir === 'down') { out = vox.map(([x, y, z]) => [x, y1 + 1 + z, y1 - y]); dx = 0; dy = y1 + 1 }
  else { out = vox.map(([x, y, z]) => [x, y0 - z - 1, y - y0]); dx = 0; dy = -(z1 + 1) }
  return {vox: normVox(out), dx, dy}
}
// 独立姿态图：完全由 SHAPES 体素 + 上面的公式建立。
function makeGraph(voxels) {
  const poses = [], idx = new Map(), trans = []
  const add = vox => {
    const key = keyVox(vox)
    if (idx.has(key)) return idx.get(key)
    const id = poses.length
    idx.set(key, id)
    const fp = []
    const seen = new Set()
    for (const v of vox) {
      const k = v[0] + ',' + v[1]
      if (!seen.has(k)) { seen.add(k); fp.push([v[0], v[1]]) }
    }
    fp.sort(cmp2)
    poses.push({id, key, voxels: vox, footprint: fp})
    return id
  }
  add(normVox(voxels))
  for (let i = 0; i < poses.length; i++) {
    const tr = {}
    for (const d of DIRS) {
      const r = rollRaw(poses[i].voxels, d)
      tr[d] = {to: add(r.vox), dx: r.dx, dy: r.dy}
    }
    trans[i] = tr
  }
  return {poses, idx, trans}
}
const graphs = Object.fromEntries(SHAPE_IDS.map(sid => [sid, makeGraph(RB.SHAPES[sid].voxels)]))

function startStateOf(level, g) {
  const cells = level.start && level.start.cells
  if (!Array.isArray(cells) || !cells.length) return {bad: '缺少 start.cells'}
  let x = Infinity, y = Infinity, z = Infinity
  for (const c of cells) {
    if (!Array.isArray(c) || c.length !== 3) return {bad: 'start 体素格式非法', cell: c}
    if (c[0] < x) x = c[0]; if (c[1] < y) y = c[1]; if (c[2] < z) z = c[2]
  }
  const vox = sortVox(cells.map(c => [c[0] - x, c[1] - y, c[2] - z]))
  return {pi: g.idx.get(keyVox(vox)), ax: x, ay: y, vox}
}
function envFor(level, g) {
  const floor = new Set(level.floor.map(k2))
  const fragile = new Set(level.fragile.map(k2))
  const goal = cellsKey(level.goal)
  function landing(pi, ax, ay) {
    const fp = g.poses[pi].footprint
    for (const [fx, fy] of fp) {
      const X = ax + fx, Y = ay + fy
      if (X < 0 || Y < 0 || X >= level.width || Y >= level.height) return '出界'
      if (!floor.has(X + ',' + Y)) return '落空洞'
    }
    if (fp.length === 1 && fragile.has((ax + fp[0][0]) + ',' + (ay + fp[0][1]))) return '落脆板'
    return 'ok'
  }
  function isGoal(pi, ax, ay) {
    const fp = g.poses[pi].footprint
    if (fp.length !== level.goal.length) return false
    return cellsKey(fp.map(([fx, fy]) => [ax + fx, ay + fy])) === goal
  }
  return {floor, fragile, goal, landing, isGoal}
}
// 独立 BFS 最短解。
function bfsSolve(level, g) {
  const env = envFor(level, g)
  const st = startStateOf(level, g)
  if (st.bad) return {error: st.bad}
  if (st.pi === undefined) return {error: '起点体素不是合法姿态', vox: st.vox}
  if (env.landing(st.pi, st.ax, st.ay) !== 'ok') return {error: '起点本身不合法: ' + env.landing(st.pi, st.ax, st.ay)}
  const sk = (pi, ax, ay) => pi + ':' + ax + ':' + ay
  const start = {pi: st.pi, ax: st.ax, ay: st.ay}
  const prev = new Map([[sk(start.pi, start.ax, start.ay), null]])
  const q = [start]
  let goalAt = -1
  for (let qi = 0; qi < q.length && goalAt < 0; qi++) {
    const s = q[qi]
    if (env.isGoal(s.pi, s.ax, s.ay)) { goalAt = qi; break }
    for (const d of DIRS) {
      const tr = g.trans[s.pi][d]
      const ax = s.ax + tr.dx, ay = s.ay + tr.dy
      if (env.landing(tr.to, ax, ay) !== 'ok') continue
      const k = sk(tr.to, ax, ay)
      if (prev.has(k)) continue
      prev.set(k, {from: s, dir: d})
      q.push({pi: tr.to, ax, ay})
    }
  }
  if (goalAt < 0) return {error: '独立 BFS 无解', explored: q.length}
  const path = []
  let cur = q[goalAt]
  while (true) {
    const p = prev.get(sk(cur.pi, cur.ax, cur.ay))
    if (!p) break
    path.push(p.dir)
    cur = p.from
  }
  path.reverse()
  return {moves: path.length, path, explored: q.length}
}
// 用独立姿态图重放一条方向序列，返回是否全程合法 / 是否到 goal / 轨迹覆盖格。
function walkWithGraph(level, g, path) {
  const env = envFor(level, g)
  const st = startStateOf(level, g)
  if (st.bad || st.pi === undefined) return {ok: false, reason: '起点非法'}
  const s = {pi: st.pi, ax: st.ax, ay: st.ay}
  const cells = new Set()
  const mark = () => { for (const [fx, fy] of g.poses[s.pi].footprint) cells.add((s.ax + fx) + ',' + (s.ay + fy)) }
  if (env.landing(s.pi, s.ax, s.ay) !== 'ok') return {ok: false, reason: '起点不在合法落点'}
  mark()
  for (let i = 0; i < path.length; i++) {
    const d = path[i]
    const tr = g.trans[s.pi] && g.trans[s.pi][d]
    if (!tr) return {ok: false, reason: `第 ${i + 1} 步未知方向 ${d}`, at: i}
    const n = {pi: tr.to, ax: s.ax + tr.dx, ay: s.ay + tr.dy}
    const res = env.landing(n.pi, n.ax, n.ay)
    if (res !== 'ok') return {ok: false, reason: `第 ${i + 1} 步 ${d} ${res}`, at: i, atState: n}
    s.pi = n.pi; s.ax = n.ax; s.ay = n.ay
    mark()
  }
  return {ok: true, goal: env.isGoal(s.pi, s.ax, s.ay), cells}
}
function isGoalPoseFootprint(level, g) {
  // goal 是某个姿态足迹平移后的结果：按自身最小 x/y 归一后再比姿态足迹。
  let x0 = Infinity, y0 = Infinity
  for (const c of level.goal) { if (c[0] < x0) x0 = c[0]; if (c[1] < y0) y0 = c[1] }
  const sought = cellsKey(level.goal.map(c => [c[0] - x0, c[1] - y0]))
  return g.poses.some(p => cellsKey(p.footprint) === sought)
}

// 单关全量合法性：6 种形态 × 200 种子共用；兜底关与 PRESETS 也走这里。
function checkLevel(level, sid, tierIndex, tag) {
  const tier = RB.TIERS[tierIndex]
  const g = graphs[sid]
  const base = {tag, sid, tier: tierIndex, seed: level.seed, shapeId: level.shapeId}
  expect(!!level && typeof level === 'object', 'le 关卡存在', base)
  expect(level.shapeId === sid, '关卡 shapeId 与请求一致', {base, expected: sid, actual: level.shapeId})
  expect(level.tier === tierIndex, '关卡 tier 与请求一致', {base, expected: tierIndex, actual: level.tier})
  expect(Number.isInteger(level.width) && level.width >= tier.board[0] && level.width <= tier.board[1], '宽度在档位 board 区间', {base, width: level.width, range: tier.board})
  expect(Number.isInteger(level.height) && level.height >= tier.board[0] && level.height <= tier.board[1], '高度在档位 board 区间', {base, height: level.height, range: tier.board})
  for (const c of level.start.cells) {
    expect(c[0] >= 0 && c[1] >= 0 && c[0] < level.width && c[1] < level.height && c[2] >= 0, 'start 坐标在棋盘内', {base, cell: c})
  }
  for (const [name, arr] of [['floor', level.floor], ['goal', level.goal], ['fragile', level.fragile]]) {
    expect(Array.isArray(arr), `${name} 是数组`, base)
    for (const c of arr) {
      expect(Array.isArray(c) && c.length === 2 && c[0] >= 0 && c[1] >= 0 && c[0] < level.width && c[1] < level.height, `${name} 坐标在棋盘内`, {base, cell: c})
    }
  }
  const floor = new Set(level.floor.map(k2))
  for (const c of level.fragile) expect(floor.has(k2(c)), 'fragile ⊆ floor', {base, cell: c})
  expect(level.goal.length > 0 && isGoalPoseFootprint(level, g), 'goal 是某姿态的完整足迹', {base, goal: level.goal})
  const st = startStateOf(level, g)
  expect(st.pi !== undefined, 'start 体素能匹配某个姿态', {base, vox: st.vox})
  const startFoot = g.poses[st.pi].footprint.map(([fx, fy]) => [st.ax + fx, st.ay + fy])
  expect(cellsKey(startFoot) !== cellsKey(level.goal), 'start ≠ goal', {base, start: cellsKey(startFoot), goal: cellsKey(level.goal)})
  // 可解 & 最短步数一致
  const solved = RB.solve(level)
  expect(solved === level.solutionMoves, 'solve(level) === solutionMoves', {base, solve: solved, solutionMoves: level.solutionMoves})
  const rbPath = RB.solvePath(level)
  expect(Array.isArray(rbPath) && rbPath.length === level.solutionMoves, 'solvePath 长度 === solutionMoves', {base, pathLen: rbPath && rbPath.length, solutionMoves: level.solutionMoves})
  expect(level.solutionMoves >= tier.moves[0] && level.solutionMoves <= tier.moves[1], '最短步数在档位 moves 区间', {base, solutionMoves: level.solutionMoves, range: tier.moves})
  const w = walkWithGraph(level, g, rbPath)
  expect(w.ok && w.goal, '按 solvePath 独立重放：全程合法且落到 goal', {base, ok: w.ok, reason: w.reason, goal: w.goal, at: w.at})
  expect(level.solutionCells.length > 0, 'solutionCells 非空', base)
  for (const c of level.solutionCells) expect(floor.has(k2(c)), 'solutionCells ⊆ floor', {base, cell: c})
  const solSet = new Set(level.solutionCells.map(k2))
  for (const c of level.fragile) expect(!solSet.has(k2(c)), 'fragile ∩ solutionCells = ∅', {base, cell: c, solutionCells: level.solutionCells})
  for (const c of level.fragile) expect(!w.cells.has(k2(c)), 'fragile ∩ solvePath 实际轨迹 = ∅', {base, cell: c})
  // 按档位 fragile 能力
  if (!tier.fragile) expect(level.fragile.length === 0, '该档不应有 fragile', {base, fragile: level.fragile})
  else expect(Array.isArray(level.fragile) && level.fragile.length > 0, '该档应生成 fragile 格', {base, fragile: level.fragile})
}

const a1Geometries = Object.fromEntries(SHAPE_IDS.map(sid => [sid, []]))
const a1Times = []
const a1Levels = []

/* ============================== B. 浏览器 ============================== */

const HARNESS_HTML = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>mini-games harness</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c0c12}iframe{display:block;width:100%;height:100%;border:0}</style>
<script>
window.__msgs=[];window.__frame=null;
window.__mount=function(html){
  window.__msgs=[];
  const f=document.createElement('iframe');
  f.setAttribute('sandbox','allow-scripts');
  f.setAttribute('title','mini-game');
  f.addEventListener('load',()=>{try{f.contentWindow.focus()}catch(e){}});
  window.__frame=f;
  f.srcdoc=html;
  document.body.replaceChildren(f);
};
window.addEventListener('message',e=>{
  const f=window.__frame;
  if(f&&e.source===f.contentWindow)window.__msgs.push(e.data);
});
</script>`

const template = pack('qa-sample', 'platform/template')
// Reuse the same page under a second test ID to exercise the chooser.
const minisForTest = [
  packMiniGame('roll-blocks'),
  {...packMiniGame('qa-second', 'mini-games/roll-blocks'), title: '测试副本', published: true}
]
const hostHtml = launcher([template], false, false, false, minisForTest)

let server = null, browser = null, origin = ''
const cleanRecords = []
async function startServer() {
  const files = new Map()
  files.set('/toy/sub/host.html', ['text/html; charset=utf-8', hostHtml])
  files.set('/toy/sub/mini.html', ['text/html; charset=utf-8', HARNESS_HTML])
  files.set('/toy/sub/standalone.html', ['text/html; charset=utf-8', rollHtml])
  files.set('/toy/sub/' + template.file, ['text/javascript; charset=utf-8', template.bundle])
  for (const m of minisForTest) {
    if (m.published) files.set('/toy/sub/' + m.file, ['text/javascript; charset=utf-8', m.bundle])
  }
  server = createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0]
    if (pathname === '/favicon.ico') { res.writeHead(204); return res.end() }
    const f = files.get(pathname)
    if (!f) { res.writeHead(404); return res.end('not found') }
    res.writeHead(200, {'content-type': f[0], 'cache-control': 'no-store'})
    res.end(f[1])
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  origin = 'http://127.0.0.1:' + server.address().port
}
async function cleanup() {
  try { if (browser) await browser.close() } catch {}
  try { if (server) await new Promise(r => server.close(r)) } catch {}
}

function watchPage(page, label) {
  const rec = {label, pageErrors: [], consoleErrors: [], requests: []}
  page.on('pageerror', e => rec.pageErrors.push(String(e && e.message || e)))
  page.on('console', m => { if (m.type() === 'error') rec.consoleErrors.push(m.text()) })
  page.on('request', r => rec.requests.push(r.url()))
  return rec
}
async function openPage(ctx, label, tracked = true) {
  const page = await ctx.newPage()
  page.setDefaultTimeout(10000)
  const rec = watchPage(page, label)
  if (tracked) cleanRecords.push(rec)
  page.__rec = rec
  return {page, rec}
}
function expectClean(rec) {
  expect(rec.pageErrors.length === 0, `${rec.label}：零 pageerror`, rec.pageErrors)
  expect(rec.consoleErrors.length === 0, `${rec.label}：零 console.error`, rec.consoleErrors)
  const external = rec.requests.filter(u => !u.startsWith(origin + '/'))
  expect(external.length === 0, `${rec.label}：零外部网络请求`, external)
}

async function childFrame(page, ready, label) {
  await page.locator('iframe').first().waitFor({timeout: 10000})
  let lastErr = null
  for (let i = 0; i < 60; i++) {
    const f = page.frames().find(fr => fr !== page.mainFrame())
    if (f) {
      try { await f.waitForFunction(ready, undefined, {polling: 50, timeout: 1200}); return f } catch (e) { lastErr = e }
    }
    await page.waitForTimeout(50)
  }
  throw new Error('iframe 未就绪: ' + (label || '') + (lastErr ? ' / ' + lastErr.message.split('\n')[0] : ''))
}
async function openMini(page, seed) {
  await page.goto(origin + '/toy/sub/mini.html')
  await page.evaluate(html => window.__mount(html), rollHtml)
  const frame = await childFrame(page, () => !!(window.miniGame && window.miniGame.debug && document.getElementById('start')), 'roll-blocks')
  if (seed !== undefined) await frame.evaluate(s => window.miniGame.debug.setSeed(s), seed)
  return frame
}
async function frameFocusDiag(page, frame) {
  const host = await page.evaluate(() => {
    const iframe = document.querySelector('iframe')
    const active = document.activeElement
    return {active: active ? active.tagName : null, isFrame: active === iframe, hasFocus: document.hasFocus()}
  }).catch(e => ({error: String(e)}))
  const child = await frame.evaluate(() => ({
    hasFocus: document.hasFocus(),
    active: document.activeElement ? document.activeElement.tagName : null,
    activeId: document.activeElement ? document.activeElement.id || '' : ''
  })).catch(e => ({error: String(e)}))
  return {host, child}
}
async function focusFrame(page, frame) {
  await page.bringToFront()
  let diag = null
  for (let i = 0; i < 4; i++) {
    await frame.locator('body').click({position: {x: 3, y: 3}})
    diag = await frameFocusDiag(page, frame)
    if (diag.host && diag.host.isFrame && diag.child && diag.child.hasFocus) return diag
    await frame.evaluate(() => window.focus()).catch(() => {})
    await page.waitForTimeout(40)
    diag = await frameFocusDiag(page, frame)
    if (diag.host && diag.host.isFrame && diag.child && diag.child.hasFocus) return diag
  }
  if (diag && diag.host && diag.host.isFrame) return diag
  throw new Error('小游戏 iframe 未获得键盘焦点: ' + JSON.stringify(diag))
}
async function waitMini(frame, pred, arg, label, timeout = 8000) {
  try {
    await frame.waitForFunction(pred, arg, {polling: 50, timeout})
  } catch (e) {
    const s = await frame.evaluate(() => window.miniGame ? window.miniGame.debug.snapshot() : null).catch(() => null)
    throw new Error(`等待超时 ${label}\n  snapshot=${JSON.stringify(s)}`)
  }
}
const snap = frame => frame.evaluate(() => window.miniGame.debug.snapshot())
async function enterDiag(page, frame) {
  return {
    focus: await frameFocusDiag(page, frame),
    keys: await frame.evaluate(() => (window.__qaEnter ? window.__qaEnter.keys.slice(-8) : null)).catch(e => String(e)),
    snapshot: await frame.evaluate(() => window.miniGame ? window.miniGame.debug.snapshot() : null).catch(e => String(e)),
    consoleErrors: (page.__rec && page.__rec.consoleErrors ? page.__rec.consoleErrors : []).slice(-5)
  }
}
async function startByEnter(page, frame) {
  await frame.evaluate(() => {
    window.__qaEnter = {keys: []}
    addEventListener('keydown', e => window.__qaEnter.keys.push(e.key), true)
  })
  let last = null
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await focusFrame(page, frame)
    await page.keyboard.press('Enter')
    try {
      await waitMini(frame, () => window.miniGame.debug.snapshot().started === true, undefined, 'Enter 开始', 2500)
      await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 1, undefined, '进入第 1 层')
      return
    } catch (e) {
      const after = await enterDiag(page, frame)
      last = {attempt, before, after}
      if (after.keys && after.keys.length) {
        if (after.snapshot && after.snapshot.started === true && after.snapshot.layer === 1) return
        throw new Error('小游戏收到真实 Enter 但未开始\n  diag=' + JSON.stringify(last) + '\n  ' + e.message)
      }
    }
  }
  throw new Error('真实 Enter 未被小游戏 iframe 接收\n  diag=' + JSON.stringify(last))
}
async function expectSameLevel(actual, expected, label, info) {
  expect(JSON.stringify(actual) === JSON.stringify(expected), label, {...info, expected, actual})
}
// 按方向序列在浏览器里按键；每步等 moves 同步 +1，再等 roll 动画结束（120ms）再按下一步。
async function pressPath(page, frame, path, info, gap = 180) {
  for (let k = 0; k < path.length; k++) {
    await page.keyboard.press(KEY[path[k]])
    await waitMini(frame, n => window.miniGame.debug.snapshot().moves === n, k + 1, `${info.tag} 第 ${k + 1} 步 ${path[k]}`, 3000)
    if (k < path.length - 1) await page.waitForTimeout(gap)
  }
}
const msgTypes = page => page.evaluate(() => window.__msgs.map(m => m && m.type))
async function waitParentMsg(page, pred, label, timeout = 5000) {
  try {
    await page.waitForFunction(pred, undefined, {polling: 50, timeout})
  } catch (e) {
    throw new Error(`等待父页面消息超时 ${label}\n  msgs=${JSON.stringify(await msgTypes(page).catch(() => null))}`)
  }
}

// 在 node 侧找「先走 ≥1 步合法步，再按一个非法方向」的掉落场景。
function planDrop(gameSeed) {
  const chosen = RB.chooseShapes(gameSeed)
  const genSeed = RB.layerSeed(gameSeed, 1)
  const sid = chosen[0], tierIndex = 0
  const level = RB.generate(genSeed, tierIndex, sid)
  const g = graphs[sid], env = envFor(level, g), st = startStateOf(level, g)
  const sk = (pi, ax, ay) => pi + ':' + ax + ':' + ay
  const start = {pi: st.pi, ax: st.ax, ay: st.ay}
  const seen = new Set([sk(start.pi, start.ax, start.ay)])
  const q = [{...start, path: []}]
  for (let qi = 0; qi < q.length; qi++) {
    const s = q[qi]
    for (const d of DIRS) {
      const tr = g.trans[s.pi][d]
      const ax = s.ax + tr.dx, ay = s.ay + tr.dy
      const res = env.landing(tr.to, ax, ay)
      if (res !== 'ok') {
        if (s.path.length >= 1) return {ok: true, gameSeed, sid, genSeed, level, path: s.path, badDir: d, badResult: res, chosen}
      } else if (!env.isGoal(tr.to, ax, ay)) {
        const k = sk(tr.to, ax, ay)
        if (!seen.has(k) && s.path.length < 4) { seen.add(k); q.push({pi: tr.to, ax, ay, path: [...s.path, d]}) }
      }
    }
  }
  return {ok: false}
}
// 在 node 侧找「落到脆板单格足迹」的合法前置序列 + 最后一按。
function planFragile(gameSeed) {
  const chosen = RB.chooseShapes(gameSeed)
  if (chosen[1] !== 'bar') return {ok: false, reason: 'layer2 不是 bar'}
  const genSeed = RB.layerSeed(gameSeed, 2)
  const sid = chosen[1], tierIndex = 1
  const level = RB.generate(genSeed, tierIndex, sid)
  const g = graphs[sid], env = envFor(level, g), st = startStateOf(level, g)
  const sk = (pi, ax, ay) => pi + ':' + ax + ':' + ay
  const start = {pi: st.pi, ax: st.ax, ay: st.ay}
  const seen = new Set([sk(start.pi, start.ax, start.ay)])
  const q = [{...start, path: []}]
  for (let qi = 0; qi < q.length; qi++) {
    const s = q[qi]
    for (const d of DIRS) {
      const tr = g.trans[s.pi][d]
      const ax = s.ax + tr.dx, ay = s.ay + tr.dy
      const res = env.landing(tr.to, ax, ay)
      if (res === '落脆板') {
        if (s.path.length >= 1) return {ok: true, gameSeed, sid, genSeed, level, chosen, path: s.path, badDir: d}
      } else if (res === 'ok' && !env.isGoal(tr.to, ax, ay)) {
        const k = sk(tr.to, ax, ay)
        if (!seen.has(k) && s.path.length < 8) { seen.add(k); q.push({pi: tr.to, ax, ay, path: [...s.path, d]}) }
      }
    }
  }
  return {ok: false}
}

let bSeed = 0
let bChosen = null
let bFrame = null, bPage = null
const bLayers = []

/* ============================== C. 宿主 ============================== */

const HOST_STATUS_KEY = 'junman.v1:/toy/sub/host.html'
const hostStatus = page => page.evaluate(k => { const v = JSON.parse(localStorage.getItem(k)); return v && v.run ? v.run : v }, HOST_STATUS_KEY)
const hostButtons = page => page.locator('button').allTextContents()
const HOST_SEED = seedOf('C-host', 7)
const hChosen = RB.chooseShapes(HOST_SEED)
const hLayers = [1, 2, 3].map(i => RB.generate(RB.layerSeed(HOST_SEED, i), i - 1, hChosen[i - 1]))

async function main() {
  await startServer()
  browser = await chromium.launch({channel: 'chrome'})

  /* ---------------------------- A. 核心 ---------------------------- */
  await block('A0 核心 API 与元数据（SHAPES/TIERS/导出）', async () => {
    for (const name of ['SHAPES', 'TIERS', 'rollVoxels', 'poseGraph', 'solve', 'solvePath', 'generate', 'chooseShapes', 'layerSeed']) {
      expect(RB[name] !== undefined, `RollBlocks.${name} 已导出`, {actual: typeof RB[name]})
    }
    expect(SHAPE_IDS.length === 6, 'SHAPES 共 6 种形态', {actual: SHAPE_IDS})
    expect(RB.TIERS.length === 3, 'TIERS 共 3 档', {actual: RB.TIERS.length})
    for (const sid of SHAPE_IDS) {
      const s = RB.SHAPES[sid]
      expect(typeof s.name === 'string' && s.name.length > 0, 'SHAPES[sid].name 非空', {sid, name: s.name})
      expect(Array.isArray(s.voxels) && s.voxels.length > 0, 'SHAPES[sid].voxels 非空', {sid, voxels: s.voxels})
      expect(Number.isInteger(s.tier) && s.tier >= 0 && s.tier < 3, 'SHAPES[sid].tier 为 0..2', {sid, tier: s.tier})
      expect(RB.TIERS[s.tier].shapes.includes(sid), 'SHAPES[sid].tier 与 TIERS.shapes 对应', {sid, tier: s.tier, shapes: RB.TIERS[s.tier].shapes})
    }
    for (let i = 0; i < 3; i++) {
      const t = RB.TIERS[i]
      expect(Array.isArray(t.shapes) && t.shapes.length >= 2, `TIERS[${i}].shapes 至少 2 种`, t.shapes)
      expect(Array.isArray(t.weights) && t.weights.length === t.shapes.length, `TIERS[${i}].weights 与 shapes 等长`, {shapes: t.shapes, weights: t.weights})
      expect(Array.isArray(t.board) && t.board.length === 2 && t.board[0] <= t.board[1], `TIERS[${i}].board [min,max]`, t.board)
      expect(Array.isArray(t.moves) && t.moves.length === 2 && t.moves[0] <= t.moves[1], `TIERS[${i}].moves [min,max]`, t.moves)
      expect(Array.isArray(t.extra) && t.extra.length === 2 && t.extra[0] <= t.extra[1], `TIERS[${i}].extra [min,max]`, t.extra)
      expect(typeof t.fragile === 'boolean', `TIERS[${i}].fragile 为布尔`, t.fragile)
    }
  })

  await block('A1 6 形态 × 200 种子：可解 / 最短步数 / 合法性 / fragile', async () => {
    for (const sid of SHAPE_IDS) {
      const tierIndex = RB.SHAPES[sid].tier
      for (let i = 0; i < 200; i++) {
        const seed = seedOf('A1:' + sid, i)
        const t = performance.now()
        const level = RB.generate(seed, tierIndex, sid)
        const dt = performance.now() - t
        expect(level.seed === seed, 'A1 level.seed === 输入种子', {sid, seed, actual: level.seed})
        expect(level.fallback === false, 'A1 常规种子不走兜底', {sid, seed, fallback: level.fallback, attempts: level.attempts})
        expect(Number.isInteger(level.attempts) && level.attempts >= 1 && level.attempts <= 40, 'A1 attempts 为 1..40', {sid, seed, attempts: level.attempts})
        checkLevel(level, sid, tierIndex, `A1:${sid}:${i}`)
        a1Times.push(dt)
        a1Levels.push({sid, i, seed, level})
        if (i < 50) a1Geometries[sid].push(JSON.stringify({w: level.width, h: level.height, f: level.floor, g: level.goal, s: level.start, fr: level.fragile, shapeId: level.shapeId}))
      }
    }
    expect(a1Levels.length === 1200, 'A1 共生成 1200 关', {actual: a1Levels.length})
  })

  await block('A2 独立求解器交叉校验 + rollVoxels 公式/互逆', async () => {
    let checked = 0
    for (const sid of SHAPE_IDS) {
      const tierIndex = RB.SHAPES[sid].tier
      const g = graphs[sid]
      for (let i = 0; i < 30; i++) {
        const seed = seedOf('A1:' + sid, i) // 与 A1 同一批种子，便于对账
        const level = RB.generate(seed, tierIndex, sid)
        const ind = bfsSolve(level, g)
        expect(!ind.error, 'A2 独立 BFS 求出解', {sid, seed, error: ind.error})
        expect(ind.moves === level.solutionMoves, 'A2 独立最短步数 === level.solutionMoves', {sid, seed, independent: ind.moves, solutionMoves: level.solutionMoves})
        expect(ind.moves === RB.solve(level), 'A2 独立最短步数 === RollBlocks.solve', {sid, seed, independent: ind.moves, solve: RB.solve(level)})
        const rbPath = RB.solvePath(level)
        const w = walkWithGraph(level, g, rbPath)
        expect(w.ok && w.goal, 'A2 按 RollBlocks.solvePath 独立滚动一圈能落到 goal 且全程合法', {sid, seed, path: rbPath, ok: w.ok, goal: w.goal, reason: w.reason})
        const w2 = walkWithGraph(level, g, ind.path)
        expect(w2.ok && w2.goal, 'A2 按独立 BFS 路径滚动一圈能落到 goal', {sid, seed, path: ind.path, reason: w2.reason})
        expect(ind.path.length === level.solutionMoves, 'A2 独立路径长度 === solutionMoves', {sid, seed, len: ind.path.length})
        checked++
      }
    }
    expect(checked === SHAPE_IDS.length * 30, 'A2 覆盖每形态 30 个种子', {checked})
    // 滚动公式 + 正逆互逆：覆盖每个形态的所有姿态。
    for (const sid of SHAPE_IDS) {
      const rbG = RB.poseGraph(sid)
      for (const p of rbG.poses) {
        for (const d of DIRS) {
          const formula = rollRaw(p.voxels, d).vox
          const actual = RB.rollVoxels(p.voxels, d)
          expect(JSON.stringify(actual) === JSON.stringify(formula), 'A2 rollVoxels 符合 DESIGN §7 公式', {sid, dir: d, voxels: p.voxels, expected: formula, actual})
          const back = RB.rollVoxels(actual, OPP[d])
          expect(JSON.stringify(back) === JSON.stringify(normVox(p.voxels)), 'A2 rollVoxels 正逆各一次回原姿态', {sid, dir: d, voxels: p.voxels, rolled: actual, back, expected: normVox(p.voxels)})
        }
      }
    }
  })

  await block('A3 确定性 & 不同种子地图不全相同', async () => {
    for (const sid of SHAPE_IDS) {
      const tierIndex = RB.SHAPES[sid].tier
      for (let i = 0; i < 20; i++) {
        const seed = seedOf('A3:' + sid, i)
        const a = JSON.stringify(RB.generate(seed, tierIndex, sid))
        const b = JSON.stringify(RB.generate(seed, tierIndex, sid))
        expect(a === b, 'A3 同种子两次 generate JSON 完全一致', {sid, seed})
      }
      const uniq = new Set(a1Geometries[sid])
      expect(uniq.size > 1, 'A3 50 个种子产出的地图不止一种', {sid, distinct: uniq.size})
    }
  })

  await block('A4 兜底（attempts:0）与 PRESETS 合法性', async () => {
    let fallbackCount = 0
    for (const sid of SHAPE_IDS) {
      const tierIndex = RB.SHAPES[sid].tier
      for (let i = 0; i < 5; i++) {
        const seed = seedOf('A4:' + sid, i)
        const a = RB.generate(seed, tierIndex, sid, {attempts: 0})
        const b = RB.generate(seed, tierIndex, sid, {attempts: 0})
        expect(a.fallback === true, 'A4 attempts:0 直接走兜底并标 fallback:true', {sid, seed, fallback: a.fallback, attempts: a.attempts})
        expect(a.seed === seed, 'A4 兜底 seed === 输入种子', {sid, seed, actual: a.seed})
        expect(JSON.stringify(a) === JSON.stringify(b), 'A4 兜底同样确定性（两次 JSON 一致）', {sid, seed})
        checkLevel(a, sid, tierIndex, `A4:${sid}:${i}`)
        expect(RB.solve(a) === a.solutionMoves, 'A4 兜底关 solve === solutionMoves', {sid, seed, solve: RB.solve(a), solutionMoves: a.solutionMoves})
        fallbackCount++
        // 默认（不传 options）也仍是可解关；用来证明 default attempts=40 主循环有效
        const normal = RB.generate(seed, tierIndex, sid)
        checkLevel(normal, sid, tierIndex, `A4-normal:${sid}:${i}`)
      }
    }
    expect(fallbackCount === 30, 'A4 兜底样本 30 个', {fallbackCount})
  })

  await block('A5 chooseShapes 500 种子 + layerSeed', async () => {
    const countsA = {}, seen = [new Set(), new Set(), new Set()]
    for (let i = 0; i < 500; i++) {
      const seed = seedOf('choose', i)
      const ch = RB.chooseShapes(seed)
      expect(Array.isArray(ch) && ch.length === 3, 'A5 chooseShapes 返回 3 个形态', {seed, actual: ch})
      expect(new Set(ch).size === 3, 'A5 三层形态互不重复', {seed, actual: ch})
      ch.forEach((sid, ti) => {
        const s = RB.SHAPES[sid]
        expect(!!s, 'A5 形态存在', {seed, tier: ti, sid})
        expect(s && s.tier === ti, 'A5 形态属于该档', {seed, tier: ti, sid, actualTier: s && s.tier})
        expect(RB.TIERS[ti].shapes.includes(sid), 'A5 形态在该档 shapes 内', {seed, tier: ti, sid, shapes: RB.TIERS[ti].shapes})
        seen[ti].add(sid)
        if (i < 400 && ti === 0) countsA[sid] = (countsA[sid] || 0) + 1
      })
    }
    expect((countsA.pillar || 0) > (countsA.cube || 0), 'A5 A 档 400 种子：pillar > cube', {pillar: countsA.pillar || 0, cube: countsA.cube || 0})
    for (const sid of RB.TIERS[1].shapes) expect(seen[1].has(sid), 'A5 B 档两种形态都出现过', {sid, seen: [...seen[1]]})
    for (const sid of RB.TIERS[2].shapes) expect(seen[2].has(sid), 'A5 C 档两种形态都出现过', {sid, seen: [...seen[2]]})
    for (let i = 0; i < 20; i++) {
      const base = seedOf('layerSeed', i)
      const vals = [1, 2, 3].map(n => RB.layerSeed(base, n))
      expect(new Set(vals).size === 3, 'A5 layerSeed(base,1..3) 互不相同', {base, vals})
      expect(vals.every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffffff), 'A5 layerSeed 是 uint32', {base, vals})
      vals.forEach((v, j) => expect(v === RB.layerSeed(base, j + 1), 'A5 layerSeed 确定性', {base, layer: j + 1, a: v, b: RB.layerSeed(base, j + 1)}))
    }
  })

  await block('A6 单层 generate 耗时（p95 < 20ms, max < 50ms）', async () => {
    const times = []
    for (const sid of SHAPE_IDS) {
      const tierIndex = RB.SHAPES[sid].tier
      for (let i = 0; i < 200; i++) {
        const seed = seedOf('A6:' + sid, i)
        const t = performance.now()
        RB.generate(seed, tierIndex, sid)
        times.push(performance.now() - t)
      }
    }
    times.sort((a, b) => a - b)
    const n = times.length
    const p95 = times[Math.min(n - 1, Math.ceil(0.95 * n) - 1)]
    const max = times[n - 1]
    console.log(`  generate 单层耗时：n=${n} p50=${times[Math.floor(n / 2)].toFixed(2)}ms p95=${p95.toFixed(2)}ms max=${max.toFixed(2)}ms`)
    expect(p95 < 20, 'A6 generate p95 < 20ms', {p95, n})
    expect(max < 50, 'A6 generate max < 50ms', {max, n})
  })

  await block('A7 poseGraph 姿态数 ≤24、确定性、与独立图一致', async () => {
    for (const sid of SHAPE_IDS) {
      const g1 = RB.poseGraph(sid)
      const g2 = RB.poseGraph(sid)
      expect(g1.poses.length > 0 && g1.poses.length <= 24, 'A7 姿态数 ≤ 24', {sid, count: g1.poses.length})
      expect(JSON.stringify(g1) === JSON.stringify(g2), 'A7 同形态两次 poseGraph 结果一致', {sid})
      const keys = new Set(g1.poses.map(p => p.key))
      expect(keys.size === g1.poses.length, 'A7 姿态 key 唯一', {sid, count: keys.size, poses: g1.poses.length})
      const own = graphs[sid]
      expect(g1.poses.length === own.poses.length, 'A7 姿态数与独立构图一致', {sid, rb: g1.poses.length, independent: own.poses.length})
      for (const p of g1.poses) {
        expect(Array.isArray(p.footprint) && p.footprint.length > 0, 'A7 姿态含 footprint', {sid, key: p.key})
        const ownId = own.idx.get(p.key)
        expect(ownId !== undefined, 'A7 姿态集合与独立图一致', {sid, key: p.key})
        for (const d of DIRS) {
          const tr = g1.transitions[p.key] && g1.transitions[p.key][d]
          expect(!!tr, 'A7 每姿态四向转移都存在', {sid, key: p.key, d})
          const r = own.trans[ownId][d]
          const expected = {pose: own.poses[r.to].key, dx: r.dx, dy: r.dy}
          expect(tr.pose === expected.pose && tr.dx === expected.dx && tr.dy === expected.dy, 'A7 转移与独立滚动仿真一致', {sid, key: p.key, d, expected, actual: tr})
        }
      }
    }
  })

  /* ---------------------------- B. 浏览器 ---------------------------- */
  const ctxB = await browser.newContext({viewport: {width: 390, height: 844}})
  ctxB.setDefaultTimeout(10000)

  await block('B1 说明页 → setSeed → 开始前快照 → Enter 开始 → 第 1 层与 node 侧一致', async () => {
    const {page} = await openPage(ctxB, 'B1/B2 roll-blocks')
    bPage = page
    bSeed = seedOf('B1', 1)
    bChosen = RB.chooseShapes(bSeed)
    bFrame = await openMini(page, bSeed)
    bLayers.push(...[1, 2, 3].map(i => RB.generate(RB.layerSeed(bSeed, i), i - 1, bChosen[i - 1])))
    const before = await snap(bFrame)
    expect(before.started === false, 'B1 开始前 started:false', {actual: before.started})
    expect(before.ended === false && before.paused === false, 'B1 开始前 ended/paused 为 false', {ended: before.ended, paused: before.paused})
    expect(before.layer === 0 && before.layers === 3, 'B1 开始前 layer:0 / layers:3', {layer: before.layer, layers: before.layers})
    expect(before.shapeId === null && before.tier === null && before.layerSeed === null && before.level === null, 'B1 开始前 shapeId/tier/layerSeed/level 均为 null', before)
    expect(before.seed === bSeed, 'B1 debug.setSeed 生效', {expected: bSeed, actual: before.seed})
    expect(before.width === 0 && before.height === 0 && before.solutionMoves === 0, 'B1 开始前 width/height/solutionMoves 为 0', before)
    expect(before.moves === 0, 'B1 开始前 moves:0', before.moves)
    expect(before.timeLeft === 90000, 'B1 开始前 timeLeft:90000', {actual: before.timeLeft})
    expect(before.fallback === false, 'B1 开始前 fallback:false', before.fallback)
    await startByEnter(bPage, bFrame)
    const after = await snap(bFrame)
    expect(after.started === true && after.ended === false, 'B1 Enter 开始后 started:true', {started: after.started, ended: after.ended})
    expect(after.layer === 1, 'B1 开始后 layer:1', {actual: after.layer})
    expect(after.shapeId === bChosen[0], 'B1 第 1 层 shapeId === chooseShapes(seed)[0]', {expected: bChosen[0], actual: after.shapeId})
    expect(after.tier === 0, 'B1 第 1 层 tier:0', {actual: after.tier})
    expect(after.layerSeed === RB.layerSeed(bSeed, 1), 'B1 第 1 层 layerSeed === RollBlocks.layerSeed(seed,1)', {expected: RB.layerSeed(bSeed, 1), actual: after.layerSeed})
    expect(after.moves === 0, 'B1 第 1 层 moves:0', {actual: after.moves})
    await expectSameLevel(after.level, bLayers[0], 'B1 snapshot.level 与 node 侧 generate(layerSeed(seed,1),0,chosen[0]) JSON 完全一致', {seed: bSeed})
    expect(after.width === bLayers[0].width && after.height === bLayers[0].height && after.solutionMoves === bLayers[0].solutionMoves && after.fallback === bLayers[0].fallback, 'B1 snapshot 汇总字段与 level 一致', {w: after.width, h: after.height, sm: after.solutionMoves, fb: after.fallback})
    const t0 = after.timeLeft
    await bPage.waitForTimeout(260)
    const later = await snap(bFrame)
    expect(later.timeLeft < t0, 'B1 开始后时钟在走', {before: t0, after: later.timeLeft})
  })

  await block('B2 键盘 solvePath 连过 3 层：layer 1→2→3、shapeId、moves === solutionMoves、恰 1 条 win', async () => {
    const page = bPage, frame = bFrame
    for (let layer = 1; layer <= 3; layer++) {
      const expected = bLayers[layer - 1]
      const path = RB.solvePath(expected)
      expect(Array.isArray(path) && path.length === expected.solutionMoves, `B2 第 ${layer} 层 node 侧解存在`, {layer, path, solutionMoves: expected.solutionMoves})
      await waitMini(frame, n => window.miniGame.debug.snapshot().layer === n, layer, `B2 等待进入第 ${layer} 层`)
      const s0 = await snap(frame)
      expect(s0.shapeId === bChosen[layer - 1], `B2 第 ${layer} 层 shapeId === chosen[${layer - 1}]`, {seed: bSeed, expected: bChosen[layer - 1], actual: s0.shapeId})
      expect(s0.layerSeed === RB.layerSeed(bSeed, layer), `B2 第 ${layer} 层 layerSeed 与 node 一致`, {layer, expected: RB.layerSeed(bSeed, layer), actual: s0.layerSeed})
      await expectSameLevel(s0.level, expected, `B2 第 ${layer} 层 level 与 node 侧 generate 一致`, {seed: bSeed, layer})
      await pressPath(page, frame, path, {tag: `B2 第 ${layer} 层`}, 180)
      const mid = await snap(frame)
      expect(mid.layer === layer && mid.moves === expected.solutionMoves, `B2 第 ${layer} 层走完时 moves === solutionMoves`, {layer, expectedMoves: expected.solutionMoves, actualMoves: mid.moves, actualLayer: mid.layer})
      if (layer < 3) {
        await waitMini(frame, n => window.miniGame.debug.snapshot().layer === n, layer + 1, `B2 通关第 ${layer} 层后进入第 ${layer + 1} 层`, 6000)
      } else {
        await waitMini(frame, () => window.miniGame.debug.snapshot().ended === true, undefined, 'B2 第 3 层结束后 ended:true', 6000)
      }
    }
    await waitParentMsg(page, () => window.__msgs.some(m => m && m.type === 'win'), 'B2 父页面收到 win')
    await page.waitForTimeout(150)
    const types = await msgTypes(page)
    expect(JSON.stringify(types) === JSON.stringify(['win']), 'B2 父页面只收到 1 条 {type:"win"}', {types})
    const end = await snap(frame)
    expect(end.ended === true && end.layer === 3 && end.shapeId === bChosen[2], 'B2 结束后 ended:true / layer:3 / shapeId === chosen[2]', {ended: end.ended, layer: end.layer, shapeId: end.shapeId})
    expect(end.moves === bLayers[2].solutionMoves, 'B2 结束后 moves === 第 3 层 solutionMoves', {expected: bLayers[2].solutionMoves, actual: end.moves})
    // 结束后再调 win/lose/exit 与 setTimeLeft 都不再生效、不再产生消息
    const tFrozen = end.timeLeft
    await frame.evaluate(() => {
      window.miniGame.win(); window.miniGame.lose(); window.miniGame.exit(); window.miniGame.debug.setTimeLeft(5)
    })
    await page.waitForTimeout(250)
    const types2 = await msgTypes(page)
    expect(JSON.stringify(types2) === JSON.stringify(['win']), 'B2 结束后 win/lose/exit 不再产生消息', {types: types2})
    const end2 = await snap(frame)
    expect(end2.ended === true && end2.timeLeft === tFrozen, 'B2 结束后 setTimeLeft 被忽略（timeLeft 不变）', {before: tFrozen, after: end2.timeLeft, ended: end2.ended})
  })

  await block('B3 掉落（非法方向）：moves 回 0、level 不变、计时仍在走', async () => {
    let plan = null
    for (let i = 0; i < 200 && !plan; i++) {
      const p = planDrop(seedOf('B3-drop', i))
      if (p.ok) plan = p
    }
    expect(!!plan, 'B3 找到掉落测试场景（≥1 步合法步后可按非法方向）', {found: !!plan})
    const {page} = await openPage(ctxB, 'B3 掉落')
    const frame = await openMini(page, plan.gameSeed)
    await startByEnter(page, frame)
    const s0 = await snap(frame)
    await expectSameLevel(s0.level, plan.level, 'B3 第 1 层与 node 侧一致', {seed: plan.gameSeed})
    await pressPath(page, frame, plan.path, {tag: 'B3 前置合法步'}, 180)
    await page.waitForTimeout(180)
    const before = await snap(frame)
    expect(before.moves === plan.path.length && before.layer === 1, 'B3 前置合法步后 moves 到位', {expected: plan.path.length, actual: before.moves, layer: before.layer})
    const tBefore = before.timeLeft
    await page.keyboard.press(KEY[plan.badDir])
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 0, undefined, 'B3 非法方向掉落后 moves 归 0', 6000)
    const after = await snap(frame)
    expect(after.moves === 0, 'B3 掉落后 moves === 0', {seed: plan.gameSeed, path: plan.path, badDir: plan.badDir, landing: plan.badResult, actual: after.moves})
    expect(after.layer === 1, 'B3 掉落后 layer 不变 (1)', {actual: after.layer})
    await expectSameLevel(after.level, plan.level, 'B3 掉落后 level 不变', {seed: plan.gameSeed})
    expect(after.timeLeft < tBefore - 100, 'B3 掉落后计时仍在走', {before: tBefore, after: after.timeLeft})
    expect(after.ended === false && after.paused === false, 'B3 掉落后未结束/未暂停', {ended: after.ended, paused: after.paused})
  })

  await block('B4 脆板：落到 fragile 单格足迹 → 掉落后重置并回起点（再解一遍确认）', async () => {
    let plan = null
    for (let i = 0; i < 200 && !plan; i++) {
      const p = planFragile(seedOf('B4-fragile', i))
      if (p.ok) plan = p
    }
    expect(!!plan, 'B4 找到脆板测试场景（第 2 层 bar，可走到 predecessor）', {found: !!plan})
    const layer1 = RB.generate(RB.layerSeed(plan.gameSeed, 1), 0, plan.chosen[0])
    const {page} = await openPage(ctxB, 'B4 脆板')
    const frame = await openMini(page, plan.gameSeed)
    await startByEnter(page, frame)
    const s0 = await snap(frame)
    await expectSameLevel(s0.level, layer1, 'B4 第 1 层与 node 侧一致', {seed: plan.gameSeed})
    await pressPath(page, frame, RB.solvePath(layer1), {tag: 'B4 第 1 层通关'}, 180)
    await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 2, undefined, 'B4 进入第 2 层', 6000)
    const l2 = await snap(frame)
    expect(l2.shapeId === 'bar' && l2.tier === 1, 'B4 第 2 层为 bar（tier 1）', {shapeId: l2.shapeId, tier: l2.tier})
    await expectSameLevel(l2.level, plan.level, 'B4 第 2 层与 node 侧一致', {seed: plan.gameSeed})
    await pressPath(page, frame, plan.path, {tag: 'B4 脆板前驱路径'}, 180)
    await page.waitForTimeout(180)
    const before = await snap(frame)
    expect(before.moves === plan.path.length, 'B4 前驱路径步数到位', {expected: plan.path.length, actual: before.moves})
    expect(before.layer === 2, 'B4 仍在第 2 层', {actual: before.layer})
    const tBefore = before.timeLeft
    await page.keyboard.press(KEY[plan.badDir])
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 0, undefined, 'B4 落脆板后 moves 归 0', 6000)
    const after = await snap(frame)
    expect(after.moves === 0, 'B4 落脆板后 moves === 0', {seed: plan.gameSeed, path: plan.path, fragileDir: plan.badDir, actual: after.moves})
    expect(after.layer === 2, 'B4 落脆板后 layer 不变 (2)', {actual: after.layer})
    await expectSameLevel(after.level, plan.level, 'B4 落脆板后 level 不变', {seed: plan.gameSeed})
    expect(after.timeLeft < tBefore - 100, 'B4 落脆板后计时仍在走', {before: tBefore, after: after.timeLeft})
    // 证明掉落后确实回到起点：从起点按完整 solvePath 再解一次能通关第 2 层。
    await page.waitForTimeout(80)
    const path2 = RB.solvePath(plan.level)
    expect(path2 && path2.length === plan.level.solutionMoves, 'B4 node 侧第 2 层解存在', {layer: 2})
    await pressPath(page, frame, path2, {tag: 'B4 掉落后再解第 2 层'}, 180)
    const mid = await snap(frame)
    expect(mid.layer === 2 && mid.moves === plan.level.solutionMoves, 'B4 掉落后回到起点：再按完整解 moves === solutionMoves', {expectedMoves: plan.level.solutionMoves, actualMoves: mid.moves, layer: mid.layer})
    await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 3, undefined, 'B4 再解一遍后进入第 3 层', 6000)
    const l3 = await snap(frame)
    expect(l3.layer === 3 && l3.moves === 0, 'B4 进入第 3 层', {layer: l3.layer, moves: l3.moves})
  })

  await block('B5 R 键与「重来」按钮：moves 归 0、layer/level 不变、计时继续', async () => {
    const seed = seedOf('B5', 1)
    const chosen = RB.chooseShapes(seed)
    const lv = RB.generate(RB.layerSeed(seed, 1), 0, chosen[0])
    const path = RB.solvePath(lv)
    expect(path.length >= 2, 'B5 第 1 层至少 2 步', {moves: path.length})
    const {page} = await openPage(ctxB, 'B5 R/重来')
    const frame = await openMini(page, seed)
    await startByEnter(page, frame)
    await pressPath(page, frame, path.slice(0, 2), {tag: 'B5 两步'}, 180)
    await page.waitForTimeout(180)
    const s1 = await snap(frame)
    expect(s1.moves === 2 && s1.layer === 1, 'B5 走了 2 步', {moves: s1.moves, layer: s1.layer})
    const t0 = s1.timeLeft
    await page.keyboard.press('R')
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 0, undefined, 'B5 按 R 后 moves 归 0', 3000)
    const s2 = await snap(frame)
    expect(s2.moves === 0, 'B5 R 后 moves === 0', {actual: s2.moves})
    expect(s2.layer === 1, 'B5 R 后 layer 不变', {actual: s2.layer})
    await expectSameLevel(s2.level, lv, 'B5 R 后 level 不变', {seed})
    await page.waitForTimeout(300)
    const s3 = await snap(frame)
    expect(s3.timeLeft < t0, 'B5 R 后计时继续下降（不暂停）', {before: t0, after: s3.timeLeft})
    // 「重来」按钮
    await pressPath(page, frame, path.slice(0, 2), {tag: 'B5 再来两步'}, 180)
    await page.waitForTimeout(180)
    const s4 = await snap(frame)
    expect(s4.moves === 2, 'B5 再次走到 2 步', {actual: s4.moves})
    const t1 = s4.timeLeft
    await frame.locator('#reset').click()
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 0, undefined, 'B5 点「重来」后 moves 归 0', 3000)
    const s5 = await snap(frame)
    expect(s5.moves === 0 && s5.layer === 1, 'B5 重来按钮后 moves 0 / layer 1', {moves: s5.moves, layer: s5.layer})
    await expectSameLevel(s5.level, lv, 'B5 重来按钮后 level 不变', {seed})
    await page.waitForTimeout(300)
    const s6 = await snap(frame)
    expect(s6.timeLeft < t1, 'B5 重来按钮后计时继续下降', {before: t1, after: s6.timeLeft})
    expect(s6.ended === false && s6.paused === false, 'B5 重来后未结束/未暂停', {ended: s6.ended, paused: s6.paused})
  })

  await block('B6 暂停：visibilitychange(hidden) → paused / #pause 可见 / 计时冻结；变回可见仍暂停；Enter 或「继续」恢复', async () => {
    const {page} = await openPage(ctxB, 'B6 暂停')
    const frame = await openMini(page, seedOf('B6', 3))
    await startByEnter(page, frame)
    await page.waitForTimeout(150)
    const setHidden = hidden => frame.evaluate(h => {
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => h})
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
    await setHidden(true)
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === true, undefined, 'B6 hidden 后 paused:true', 3000)
    const p1 = await snap(frame)
    expect(p1.paused === true, 'B6 hidden 置真后 paused:true', {actual: p1.paused})
    expect(await frame.locator('#pause').isVisible(), 'B6 暂停时 #pause 可见', {visible: await frame.locator('#pause').isVisible()})
    await page.waitForTimeout(320)
    const p2 = await snap(frame)
    expect(p2.paused === true && p2.timeLeft === p1.timeLeft, 'B6 暂停 320ms 后 timeLeft 冻结', {before: p1.timeLeft, after: p2.timeLeft, paused: p2.paused})
    await setHidden(false)
    await page.waitForTimeout(150)
    const p3 = await snap(frame)
    expect(p3.paused === true, 'B6 document.hidden 改回 false 后仍保持 paused:true', {actual: p3.paused})
    expect(p3.timeLeft === p1.timeLeft, 'B6 保持暂停时 timeLeft 仍冻结', {before: p1.timeLeft, after: p3.timeLeft})
    // Enter 恢复
    await frame.locator('#pause .panel h2').click()
    await page.keyboard.press('Enter')
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === false, undefined, 'B6 按 Enter 恢复', 3000)
    const r1 = await snap(frame)
    expect(r1.paused === false, 'B6 Enter 后 paused:false', {actual: r1.paused})
    expect(!(await frame.locator('#pause').isVisible()), 'B6 恢复后 #pause 隐藏', {visible: await frame.locator('#pause').isVisible()})
    await page.waitForTimeout(320)
    const r2 = await snap(frame)
    expect(r2.timeLeft < r1.timeLeft, 'B6 恢复后计时继续走', {atResume: r1.timeLeft, later: r2.timeLeft})
    // 再次暂停 → 点「继续」
    await setHidden(true)
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === true, undefined, 'B6 再次 paused:true', 3000)
    const q1 = await snap(frame)
    await page.waitForTimeout(120)
    await frame.locator('#continue').click()
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === false, undefined, 'B6 点「继续」恢复', 3000)
    const q2 = await snap(frame)
    expect(q2.paused === false, 'B6 点继续后 paused:false', {actual: q2.paused})
    expect(!(await frame.locator('#pause').isVisible()), 'B6 点继续后 #pause 隐藏', {visible: await frame.locator('#pause').isVisible()})
    await page.waitForTimeout(320)
    const q3 = await snap(frame)
    expect(q3.timeLeft < q1.timeLeft, 'B6 点继续后计时继续走', {atPause: q1.timeLeft, later: q3.timeLeft})
  })

  await block('B7 超时：debug.setTimeLeft(40) → 父页面恰 1 条 {type:"lose"}、ended:true', async () => {
    const {page} = await openPage(ctxB, 'B7 超时')
    const frame = await openMini(page, seedOf('B7', 2))
    await startByEnter(page, frame)
    await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 1, undefined, 'B7 进入第 1 层')
    await frame.evaluate(() => window.miniGame.debug.setTimeLeft(40))
    await waitParentMsg(page, () => window.__msgs.some(m => m && m.type === 'lose'), 'B7 父页面收到 lose', 4000)
    await page.waitForTimeout(200)
    const types = await msgTypes(page)
    expect(JSON.stringify(types) === JSON.stringify(['lose']), 'B7 父页面恰收到 1 条 lose', {types})
    const s = await snap(frame)
    expect(s.ended === true, 'B7 超时后 ended:true', {actual: s.ended})
    expect(s.paused === false, 'B7 超时后 paused:false', {actual: s.paused})
    await frame.evaluate(() => { window.miniGame.win(); window.miniGame.lose(); window.miniGame.exit(); window.miniGame.debug.setTimeLeft(5) })
    await page.waitForTimeout(200)
    const types2 = await msgTypes(page)
    expect(JSON.stringify(types2) === JSON.stringify(['lose']), 'B7 超时后再调 win/lose/exit/setTimeLeft 不再产生消息', {types: types2})
  })

  await block('B8 退出（说明页 #exit）恰 1 条 exit；iframe 内 throw → 恰 1 条 error', async () => {
    const {page} = await openPage(ctxB, 'B8 退出')
    const frame = await openMini(page, seedOf('B8-exit', 1))
    await frame.locator('#exit').click()
    await waitParentMsg(page, () => window.__msgs.length >= 1, 'B8 说明页点退出后收到消息', 3000)
    await page.waitForTimeout(200)
    const types = await msgTypes(page)
    expect(JSON.stringify(types) === JSON.stringify(['exit']), 'B8 说明页点退出恰 1 条 {type:"exit"}', {types})
    const s = await snap(frame)
    expect(s.ended === true, 'B8 退出后 ended:true', {actual: s.ended})
    await frame.evaluate(() => { window.miniGame.win(); window.miniGame.lose(); window.miniGame.exit() })
    await page.waitForTimeout(150)
    const types2 = await msgTypes(page)
    expect(JSON.stringify(types2) === JSON.stringify(['exit']), 'B8 退出后再调 win/lose/exit 不再产生消息', {types: types2})

    const {page: pageErr} = await openPage(ctxB, 'B8 error（预期 pageerror）', false)
    const fErr = await openMini(pageErr, seedOf('B8-error', 1))
    await fErr.evaluate(() => { setTimeout(() => { throw new Error('x') }, 0) })
    await waitParentMsg(pageErr, () => window.__msgs.length >= 1, 'B8 throw 后父页面收到消息', 3000)
    await pageErr.waitForTimeout(200)
    const eTypes = await msgTypes(pageErr)
    expect(JSON.stringify(eTypes) === JSON.stringify(['error']), 'B8 iframe 内 throw 恰 1 条 {type:"error"}', {types: eTypes})
    const es = await snap(fErr)
    expect(es.ended === true, 'B8 error 后 ended:true', {actual: es.ended})
    await fErr.evaluate(() => { window.miniGame.win(); window.miniGame.lose(); window.miniGame.exit() })
    await pageErr.waitForTimeout(150)
    const eTypes2 = await msgTypes(pageErr)
    expect(JSON.stringify(eTypes2) === JSON.stringify(['error']), 'B8 error 后再调 win/lose/exit 不再产生消息', {types: eTypes2})
  })

  const measureBoard = frame => frame.evaluate(() => {
    const r = el => { const b = el.getBoundingClientRect(); return {x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom} }
    const visible = el => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 0 && b.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }
    const buttons = [...document.querySelectorAll('button')].filter(visible).map(el => ({id: el.id, text: el.textContent.trim(), ...r(el)}))
    const dirs = [...document.querySelectorAll('#pad .dir')].map(el => ({id: el.id, ...r(el)}))
    const canvas = document.getElementById('board')
    return {
      innerWidth, innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      stage: r(document.getElementById('stage')),
      board: r(canvas),
      side: r(document.getElementById('side')),
      canvasPx: {w: canvas.width, h: canvas.height},
      dpr: devicePixelRatio,
      buttons, dirs,
    }
  })
  const assertLayout = (m, tag) => {
    expect(m.scrollHeight <= m.innerHeight + 0.5, `${tag} 无纵向页面滚动（scrollHeight <= innerHeight）`, {scrollHeight: m.scrollHeight, innerHeight: m.innerHeight})
    expect(m.scrollWidth <= m.innerWidth + 0.5, `${tag} 无横向页面滚动`, {scrollWidth: m.scrollWidth, innerWidth: m.innerWidth})
    const st = m.stage, bd = m.board
    expect(bd.x >= st.x - 1 && bd.y >= st.y - 1 && bd.right <= st.right + 1 && bd.bottom <= st.bottom + 1, `${tag} #board 在 #stage 内且不溢出`, {stage: st, board: bd})
    expect(m.buttons.length >= 6, `${tag} 至少 6 个可见按钮（退出 + 4 方向 + 重来）`, {buttons: m.buttons.map(b => b.id || b.text)})
    for (const b of m.buttons) {
      expect(b.w >= 43.5 && b.h >= 43.5, `${tag} 可见按钮 ≥44×44`, {button: b.id || b.text, w: b.w, h: b.h})
    }
    expect(m.dirs.length === 4, `${tag} 四个方向键存在`, {count: m.dirs.length})
    for (const d of m.dirs) expect(d.w >= 47.5 && d.h >= 47.5, `${tag} 方向键 ≥48×48`, {id: d.id, w: d.w, h: d.h})
    expect(m.canvasPx.w >= bd.w * m.dpr - 2, `${tag} canvas.width >= cssWidth*dpr-2`, {canvasWidth: m.canvasPx.w, cssWidth: bd.w, dpr: m.dpr})
    expect(m.canvasPx.h >= bd.h * m.dpr - 2, `${tag} canvas.height >= cssHeight*dpr-2`, {canvasHeight: m.canvasPx.h, cssHeight: bd.h, dpr: m.dpr})
  }

  await block('B9 布局：390×844 与 844×390（横竖屏、按钮尺寸、无滚动、canvas 像素密度）', async () => {
    const ctxL = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true})
    ctxL.setDefaultTimeout(10000)
    const {page} = await openPage(ctxL, 'B9 布局')
    const frame = await openMini(page, seedOf('B9', 5))
    // 说明页（竖屏）：无滚动 + 可见按钮
    const intro = await measureBoard(frame)
    expect(intro.scrollHeight <= intro.innerHeight + 0.5, 'B9 说明页 390×844 无页面滚动', {scrollHeight: intro.scrollHeight, innerHeight: intro.innerHeight})
    for (const b of intro.buttons) expect(b.w >= 43.5 && b.h >= 43.5, 'B9 说明页可见按钮 ≥44×44', {button: b.id || b.text, w: b.w, h: b.h})
    await frame.evaluate(() => document.getElementById('start').click())
    await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 1, undefined, 'B9 开始游戏')
    await page.waitForTimeout(300)
    const port = await measureBoard(frame)
    assertLayout(port, 'B9 竖屏 390×844')
    expect(port.stage.bottom <= port.side.y + 1, 'B9 竖屏：棋盘（#stage）在按钮区（#side）之上', {stageBottom: port.stage.bottom, sideTop: port.side.y})
    // 竖屏暂停态：可见按钮包含「继续」，同样 ≥44
    await frame.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable: true, get: () => true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === true, undefined, 'B9 暂停（布局用）')
    const pausedM = await measureBoard(frame)
    expect(pausedM.buttons.some(b => b.id === 'continue'), 'B9 暂停时 #continue 可见', {buttons: pausedM.buttons.map(b => b.id || b.text)})
    for (const b of pausedM.buttons) expect(b.w >= 43.5 && b.h >= 43.5, 'B9 暂停态可见按钮 ≥44×44', {button: b.id || b.text, w: b.w, h: b.h})
    await frame.locator('#continue').click()
    await waitMini(frame, () => window.miniGame.debug.snapshot().paused === false, undefined, 'B9 恢复（布局用）')
    // 横屏
    await page.setViewportSize({width: 844, height: 390})
    let land = await measureBoard(frame)
    for (let i = 0; i < 40 && !(land.innerWidth === 844 && land.innerHeight === 390); i++) {
      await page.waitForTimeout(100)
      land = await measureBoard(frame)
    }
    await page.waitForTimeout(350)
    land = await measureBoard(frame)
    expect(land.innerWidth === 844 && land.innerHeight === 390, 'B9 已切到横屏 844×390', {w: land.innerWidth, h: land.innerHeight, topW: await page.evaluate(() => innerWidth), topH: await page.evaluate(() => innerHeight)})
    assertLayout(land, 'B9 横屏 844×390')
    expect(land.stage.right <= land.side.x + 1 && land.stage.x < land.side.x, 'B9 横屏：#stage 在 #side 左侧', {stage: land.stage, side: land.side})
    await ctxL.close()
  })

  await block('B9b deviceScaleFactor:2：canvas.width >= cssWidth*2-2（并仍无滚动/按钮达标）', async () => {
    // Chrome can render sandboxed srcdoc in another process. Match its native
    // scale to the emulated scale, without changing the other browser tests.
    const hidpi = await chromium.launch({channel: 'chrome', args: ['--force-device-scale-factor=2']})
    try {
      const ctxD = await hidpi.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, hasTouch: true})
      const {page} = await openPage(ctxD, 'B9b dpr2')
      const measure = async target => {
        await target.locator('#start').click()
        await waitMini(target, () => window.miniGame.debug.snapshot().layer === 1, undefined, 'B9b 开始')
        return measureBoard(target)
      }
      await page.goto(origin + '/toy/sub/standalone.html')
      const standalone = await measure(page)
      const frame = await openMini(page, seedOf('B9', 5))
      const top = await page.evaluate(() => ({dpr: devicePixelRatio, innerWidth, innerHeight}))
      const sandbox = await measure(frame)
      const metrics = ({dpr, innerWidth, innerHeight, board, canvasPx}) =>
        ({dpr, viewport: [innerWidth, innerHeight], css: board && [board.w, board.h], canvasPx})
      console.log('B9b Chrome', hidpi.version(), JSON.stringify({
        top: metrics(top), standalone: metrics(standalone), sandbox: metrics(sandbox)
      }))
      for (const [name, data] of Object.entries({top, standalone, sandbox})) {
        expect(data.dpr === 2, 'B9b ' + name + ' 设备像素比 === 2', metrics(data))
        expect(data.innerWidth === 390 && data.innerHeight === 844, 'B9b ' + name + ' 视口 390×844', metrics(data))
      }
      assertLayout(standalone, 'B9b 独立页')
      assertLayout(sandbox, 'B9b 沙箱')
    } finally {
      await hidpi.close()
    }
  })

  await block('B9c 长按方向按钮松开后不重复滚动', async () => {
    const context = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true})
    try {
      const {page} = await openPage(context, 'B9c 长按')
      const frame = await openMini(page, 0)
      await frame.locator('#start').click()
      // This seed starts with two legal moves in the same direction.
      const [first, second] = RB.solvePath((await snap(frame)).level)
      expect(first === second, 'B9c 连走两步可区分重复触发', {first, second})
      const button = frame.locator('#dir-' + first)
      const box = await button.boundingBox()
      const point = {x: box.x + box.width / 2, y: box.y + box.height / 2}
      const session = await context.newCDPSession(page)
      for (const touch of [true, false]) {
        if (touch) await session.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [point]})
        else {
          await page.mouse.move(point.x, point.y)
          await page.mouse.down()
        }
        await page.waitForTimeout(650)
        expect((await snap(frame)).moves === 1, 'B9c 按下立即滚动一步', {touch})
        if (touch) await session.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []})
        else await page.mouse.up()
        await page.waitForTimeout(200)
        const state = await snap(frame)
        expect(state.moves === 1, 'B9c 松开后仍为一步', {touch, moves: state.moves})
        await frame.locator('#reset').click()
      }
    } finally {
      await context.close()
    }
  })

  await block('B10 触屏：方向按钮不双触发、滑动 12px 不触发 / 40px 触发一次 / 后续 move 不再触发、第二指与 pointercancel 取消', async () => {
    const ctxT = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true})
    ctxT.setDefaultTimeout(10000)
    const {page} = await openPage(ctxT, 'B10 触屏')
    const seed = seedOf('B10', 4)
    const chosen = RB.chooseShapes(seed)
    const lv = RB.generate(RB.layerSeed(seed, 1), 0, chosen[0])
    const dir = RB.solvePath(lv)[0]
    const frame = await openMini(page, seed)
    await frame.locator('#start').click()
    await waitMini(frame, () => window.miniGame.debug.snapshot().layer === 1, undefined, 'B10 开始')
    await page.waitForTimeout(150)
    const reset = async () => {
      await frame.locator('#reset').click()
      await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 0, undefined, 'B10 重置')
      await page.waitForTimeout(160)
    }
    // 1) 合成 pointerdown + 紧随其后的 click：只触发一次
    await frame.evaluate(d => {
      const b = document.getElementById('dir-' + d)
      b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, pointerId: 31, pointerType: 'touch', button: 0}))
      b.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true, detail: 1}))
    }, dir)
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 1, undefined, 'B10 方向按钮 pointerdown 触发', 3000)
    await page.waitForTimeout(190)
    let s = await snap(frame)
    expect(s.moves === 1, 'B10 pointerdown 后紧接 click 不双触发（moves 仍为 1）', {dir, moves: s.moves})
    await reset()
    // 2) 真实 tap（pointerdown → pointerup → 可能的 click）
    await frame.locator('#dir-' + dir).tap()
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 1, undefined, 'B10 真实 tap 触发', 3000)
    await page.waitForTimeout(190)
    s = await snap(frame)
    expect(s.moves === 1, 'B10 真实 tap 只触发一次', {dir, moves: s.moves})
    await reset()
    // 3) 棋盘滑动：12px 不触发、40px 触发一次、同一滑动后续 move 不再触发
    const pt = await frame.evaluate(() => {
      const b = document.getElementById('stage').getBoundingClientRect()
      return {cx: b.x + b.width / 2, cy: b.y + b.height / 2}
    })
    const [vx, vy] = VEC[dir]
    const fire = (type, dist, id = 41) => frame.evaluate(({type, dist, id, cx, cy, vx, vy}) => {
      const st = document.getElementById('stage')
      st.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch', isPrimary: id === 41,
        button: 0, clientX: cx + vx * dist, clientY: cy + vy * dist,
      }))
    }, {type, dist, id, cx: pt.cx, cy: pt.cy, vx, vy})
    await fire('pointerdown', 0)
    await fire('pointermove', 12)
    s = await snap(frame)
    expect(s.moves === 0, 'B10 棋盘滑动 12px 不触发', {dir, moves: s.moves})
    await fire('pointermove', 40)
    await waitMini(frame, () => window.miniGame.debug.snapshot().moves === 1, undefined, 'B10 棋盘滑动 40px 触发', 3000)
    await fire('pointermove', 64)
    await fire('pointermove', 70)
    s = await snap(frame)
    expect(s.moves === 1, 'B10 同一滑动后续 move 不再触发', {dir, moves: s.moves})
    await fire('pointerup', 70)
    await page.waitForTimeout(190)
    s = await snap(frame)
    expect(s.moves === 1, 'B10 同一滑动结束后 moves 仍为 1', {dir, moves: s.moves})
    await reset()
    // 4) 第二指按下取消本次滑动
    await fire('pointerdown', 0, 42)
    await fire('pointerdown', 0, 43)
    await fire('pointermove', 40, 42)
    await fire('pointerup', 40, 42)
    await fire('pointerup', 0, 43)
    await page.waitForTimeout(190)
    s = await snap(frame)
    expect(s.moves === 0, 'B10 第二指按下后本次滑动取消', {dir, moves: s.moves})
    // 5) pointercancel 取消
    await fire('pointerdown', 0, 44)
    await fire('pointercancel', 0, 44)
    await fire('pointermove', 40, 44)
    await fire('pointerup', 40, 44)
    await page.waitForTimeout(190)
    s = await snap(frame)
    expect(s.moves === 0, 'B10 pointercancel 后滑动取消', {dir, moves: s.moves})
    expect(s.layer === 1, 'B10 触屏测试未改变关卡', {layer: s.layer})
  })

  await block('B11 浏览器端零 pageerror / console.error / 外部请求', async () => {
    expect(cleanRecords.length >= 8, 'B11 收集到多个页面的监控记录', {count: cleanRecords.length})
    for (const rec of cleanRecords) expectClean(rec)
  })

  /* ---------------------------- C. 宿主接入 ---------------------------- */
  const ctxH = await browser.newContext({viewport: {width: 390, height: 844}})
  ctxH.setDefaultTimeout(10000)
  const {page: hp} = await openPage(ctxH, 'C 宿主接入')
  let afterGrantStatus = null

  await block('C1 qa-sample 失败 → 玩小游戏变强 → 选择小游戏（两入口可见）→ roll-blocks 加载就绪', async () => {
    await hp.goto(origin + '/toy/sub/host.html')
    await hp.getByText('冷面俊男', {exact: true}).click()
    const lf = await childFrame(hp, () => typeof level === 'object' && typeof level.lose === 'function', 'qa-sample level')
    expect(lf !== null, 'C1 qa-sample 关卡 iframe 就绪', {})
    await lf.evaluate(() => level.lose())
    await hp.getByText('挑战失败').waitFor()
    const fb = await hostButtons(hp)
    expect(JSON.stringify(fb) === JSON.stringify(['重试本关', '玩小游戏变强', '返回菜单']), 'C1 失败界面按钮 = [重试本关, 玩小游戏变强, 返回菜单]', {buttons: fb})
    await hp.getByRole('button', {name: '玩小游戏变强'}).click()
    await hp.getByText('选择小游戏').waitFor()
    expect(await hp.getByRole('button', {name: '翻滚方阵'}).isVisible(), 'C1 选择页可见 roll-blocks 入口「翻滚方阵」', {})
    expect(await hp.getByRole('button', {name: '测试副本'}).isVisible(), 'C1 选择页可见第二个入口「测试副本」', {})
    await hp.getByRole('button', {name: '翻滚方阵'}).click()
    const mf = await childFrame(hp, () => !!(window.miniGame && window.miniGame.debug && window.RollBlocks && document.getElementById('start')), 'roll-blocks iframe')
    expect(await mf.locator('#start').isVisible(), 'C1 roll-blocks 说明页可见', {})
    const s0 = await mf.evaluate(() => window.miniGame.debug.snapshot())
    expect(s0.started === false && s0.layer === 0, 'C1 roll-blocks miniGame 就绪、未开始', {started: s0.started, layer: s0.layer})
    await mf.evaluate(s => window.miniGame.debug.setSeed(s), HOST_SEED)
    await mf.locator('#start').click()
    await waitMini(mf, () => window.miniGame.debug.snapshot().layer === 1, undefined, 'C1 roll-blocks 开始')
    const s1 = await mf.evaluate(() => window.miniGame.debug.snapshot())
    await expectSameLevel(s1.level, hLayers[0], 'C1 宿主内第 1 层 level 与 node 侧 generate 一致', {seed: HOST_SEED})
    expect(s1.shapeId === hChosen[0], 'C1 宿主内第 1 层 shapeId 与 chooseShapes 一致', {expected: hChosen[0], actual: s1.shapeId})
  })

  await block('C2 roll-blocks 连过 3 层 → 小游戏强化选择器 → 选「体魄」run.boons+1、满血重新挑战', async () => {
    const mf = await childFrame(hp, () => !!(window.miniGame && window.miniGame.debug && window.RollBlocks), 'roll-blocks iframe')
    for (let layer = 1; layer <= 3; layer++) {
      const lv = hLayers[layer - 1]
      const path = RB.solvePath(lv)
      expect(Array.isArray(path) && path.length === lv.solutionMoves, `C2 第 ${layer} 层 node 侧解存在`, {layer})
      await waitMini(mf, n => window.miniGame.debug.snapshot().layer === n, layer, `C2 roll-blocks 进入第 ${layer} 层`, 8000)
      const s = await mf.evaluate(() => window.miniGame.debug.snapshot())
      expect(s.shapeId === hChosen[layer - 1] && s.tier === layer - 1, `C2 第 ${layer} 层 shapeId/tier 与 chooseShapes 一致`, {layer, expected: hChosen[layer - 1], actual: s.shapeId, tier: s.tier})
      await expectSameLevel(s.level, lv, `C2 第 ${layer} 层 level 与 node 侧 generate 一致`, {seed: HOST_SEED, layer})
      await pressPath(hp, mf, path, {tag: `C2 第 ${layer} 层`}, 180)
      const mid = await mf.evaluate(() => window.miniGame.debug.snapshot())
      expect(mid.moves === lv.solutionMoves, `C2 第 ${layer} 层 moves === solutionMoves`, {expected: lv.solutionMoves, actual: mid.moves, layer: mid.layer})
    }
    await hp.getByText('小游戏通关 · 选择一项强化').waitFor({timeout: 10000})
    const st0 = await hostStatus(hp)
    expect(!!st0 && Array.isArray(st0.boons) && typeof st0.hp === 'number', 'C2 localStorage 读到 run', {st0})
    const boons0 = st0.boons.length
    const buttons = await hostButtons(hp)
    expect(buttons.length === 3 && buttons.some(b => b.includes('强攻')) && buttons.some(b => b.includes('体魄')) && buttons.some(b => b.includes('专注')), 'C2 出现强化选择器 3 个选项', {buttons})
    await hp.getByRole('button', {name: '体魄 · 生命上限 +25'}).click()
    const revived = await childFrame(hp, () => typeof level === 'object' && !!level.player, '体魄强化后自动复活')
    const st1 = await hostStatus(hp)
    expect(st1.boons.length === boons0 + 1 && st1.boons.includes('life'), 'C2 强化后 run.boons 增加 1 并含 life', {before: st0.boons, after: st1.boons})
    expect(st1.hp === 125 && st1.revivesLeft === 4, 'C2 体魄后满血，剩 4 次复活', {after: st1.hp})
    afterGrantStatus = st1
    const life = await revived.evaluate(() => level.player.hp)
    expect(st1.stage === st0.stage && life === st1.hp, 'C2 自动回到本关并应用强化后的生命值', {life, st1})
  })

  await block('C3 再失败一次 → roll-blocks 说明页退出 → 回到失败界面、机会未消耗', async () => {
    const lf = await childFrame(hp, () => typeof level === 'object' && typeof level.lose === 'function', 'qa-sample level 2')
    await lf.evaluate(() => level.lose())
    await hp.getByText('挑战失败').waitFor()
    const fb1 = await hostButtons(hp)
    expect(fb1.includes('玩小游戏变强'), 'C3 失败后「玩小游戏变强」再次出现', {buttons: fb1})
    await hp.getByRole('button', {name: '玩小游戏变强'}).click()
    await hp.getByRole('button', {name: '翻滚方阵'}).click()
    const mf = await childFrame(hp, () => !!(window.miniGame && window.miniGame.debug && window.RollBlocks && document.getElementById('start')), 'roll-blocks iframe 2')
    await mf.locator('#exit').click()
    await hp.getByText('挑战失败').waitFor()
    const fb2 = await hostButtons(hp)
    expect(fb2.includes('玩小游戏变强'), 'C3 说明页退出回到失败界面且机会未消耗（入口仍在）', {buttons: fb2})
    await hp.getByRole('button', {name: '玩小游戏变强'}).click()
    await hp.getByText('选择小游戏').waitFor()
    expect(await hp.getByRole('button', {name: '翻滚方阵'}).isVisible(), 'C3 机会未消耗：可再次进入选择页（roll-blocks 入口可见）', {})
    expect(await hp.getByRole('button', {name: '测试副本'}).isVisible(), 'C3 选择页第二个入口仍可见', {})
  })

  await block('C4 第二个入口回归：能进入且 miniGame.win() 触发同一强化选择器', async () => {
    await hp.getByRole('button', {name: '测试副本'}).click()
    const qf = await childFrame(hp, () => !!(window.miniGame && typeof window.miniGame.win === 'function'), '第二个入口 iframe')
    await qf.evaluate(() => window.miniGame.win())
    await hp.getByText('小游戏通关 · 选择一项强化').waitFor({timeout: 8000})
    const st0 = await hostStatus(hp)
    expect(st0.boons.length === afterGrantStatus.boons.length, 'C4 第二个入口通关未改 boons（等待选择）', {before: afterGrantStatus.boons, now: st0.boons})
    const buttons = await hostButtons(hp)
    expect(buttons.length === 3 && buttons.some(b => b.includes('强攻')), 'C4 第二个入口通关触发同一强化选择器（3 选项）', {buttons})
    await hp.getByRole('button', {name: '强攻 · 伤害 +15%'}).click()
    await childFrame(hp, () => typeof level === 'object' && !!level.player, '强攻强化后自动复活')
    const st1 = await hostStatus(hp)
    expect(st1.boons.length === st0.boons.length + 1 && st1.boons.includes('power') && st1.boons.includes('life'), 'C4 选强攻后 boons +1 并含 power', {before: st0.boons, after: st1.boons})
    expect(st1.hp === 125 && st1.revivesLeft === 3, 'C4 再次失败选强攻后满血，剩 3 次复活', {before: st0.hp, after: st1.hp})
  })

  await block('C5 宿主页面零 pageerror / console.error / 外部请求', async () => {
    const last = cleanRecords[cleanRecords.length - 1]
    expect(last.label === 'C 宿主接入', 'C5 宿主页面监控记录存在', {label: last.label})
    expectClean(last)
  })
}

try {
  await main()
  await cleanup()
  console.log(`\n全部通过：${pass} checks，总耗时 ${Math.round(performance.now() - START)}ms，退出码 0`)
  process.exit(0)
} catch (e) {
  console.error('\n' + (e instanceof CheckError ? e.message : (e && e.stack) || String(e)))
  console.error(`失败：${pass} checks 已通过，总耗时 ${Math.round(performance.now() - START)}ms，退出码 1`)
  await cleanup()
  process.exit(1)
}
