// Deterministic high-refresh timing, using the actual five level loop/resize/input
// functions. This does not replace real browser gameplay or physical-device tests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const read=p=>readFileSync(p,'utf8')
const source=read('core/session.js')
const gate=source.slice(source.indexOf('function createRenderGate(){'))
assert(gate.includes('const shouldRenderFrame=createRenderGate()'))
const paths=[
  ['upside-down-street','engines/side-scroller/input.js',false],
  ['carrot-rescue','levels/carrot-rescue/game.js',false],
  ['next-stop','levels/next-stop/game.js',true],
  ['gold-coast','levels/gold-coast/game.js',false],
  ['mushroom-street','levels/mushroom-street/game.js',true]
]
const functionText=(text,name)=>{
  const start=text.indexOf('function '+name+'(')
  assert(start>=0,name)
  const opening=text.indexOf('{',start)
  let d=1,end=opening+1
  // These short functions contain no quoted braces; count compound blocks.
  while(d&&end<text.length){if(text[end]==='{')d++;else if(text[end]==='}')d--;end++}
  assert.equal(d,0,name)
  return text.slice(start,end)
}
function testTiming(id,text,arena,hz){
  const target=arena?'frame':'loop',dt=1000/hz
  let simulated=0,maxDt=0,paints=0,callbacks=0
  const advance=x=>{simulated+=x;maxDt=Math.max(maxDt,x)}
  const ctx=vm.createContext({
    console,Math,min:Math.min,max:Math.max,clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),
    paused:false,ended:false,rewardLocked:()=>false,deck:{book:false},entryWarning:3,
    last:0,scene:0,wave:0,me:{x:0},
    previous:undefined,step:advance,update:advance,render:()=>paints++,
    requestAnimationFrame:()=>callbacks++,
    ...(arena?{}:{frame:()=>paints++})
  })
  vm.runInContext(gate+'\n'+functionText(text,target),ctx)
  for(let i=0;i<=hz*5;i++)ctx[target](i*dt)
  assert(Math.abs(simulated-5)<1e-8,id+' physics elapsed '+simulated)
  assert(maxDt<=1/120+1e-10,id+' physics substep '+maxDt)
  assert.equal(callbacks,hz*5+1,id+' every display callback retained')
  assert(paints>=299&&paints<=301,id+' '+hz+'Hz paints='+paints)
  const before=simulated,drawn=paints
  ctx[target](5000+12000)
  assert(paints===drawn+1,id+' resume immediate singular paint')
  assert(simulated-before<=(arena?.075:.067)+1e-8,id+' no giant resume physics jump')
  console.log(id,hz+'Hz','paints='+paints,'simulated='+simulated.toFixed(3),'max step='+maxDt.toFixed(6))
}
for(const [id,path,arena] of paths){
  const text=read(path)
  for(const hz of [60,120,144,240])testTiming(id,text,arena,hz)
  let bounds={left:100,top:60,width:1280,height:720}
  const canvas={width:2560,height:1440,getBoundingClientRect:()=>bounds}
  const ctx=vm.createContext({canvas,W:1280,H:720})
  vm.runInContext(functionText(text,'point'),ctx)
  // Both landscape and rotated portrait hit coordinates remain logical pixels.
  const point=ev=>Array.from(ctx.point(ev))
  for(const [x,y] of [[640,360],[1190,640],[110,650]]){
    assert.deepEqual(point({clientX:bounds.left+x,clientY:bounds.top+y}),[x,y])
    const original=bounds;bounds={left:60,top:100,width:720,height:1280}
    const [rx,ry]=point({clientX:bounds.left+720-y,clientY:bounds.top+x})
    assert(Math.abs(rx-x)<1e-8&&Math.abs(ry-y)<1e-8,id+' rotated pointer')
    bounds=original
  }
  if(!arena){
    vm.runInContext(functionText(text,'resize'),ctx)
    ctx.resize();assert.deepEqual([canvas.width,canvas.height],[1280,720],id+' no DPR supersampling')
    Object.defineProperty(canvas,'width',{get:()=>1280,set:()=>{throw Error('unchanged canvas width was cleared')}})
    Object.defineProperty(canvas,'height',{get:()=>720,set:()=>{throw Error('unchanged canvas height was cleared')}})
    ctx.resize()
  }else assert(text.includes('canvas.width=W')&&text.includes('canvas.height=H'),id+' fixed arena canvas')
}
console.log('All five levels: frame cap, 120Hz physics and landscape/portrait coordinates passed')
