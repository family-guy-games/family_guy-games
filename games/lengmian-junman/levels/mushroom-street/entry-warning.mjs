// Test the normal five-stage host with an isolated fifth-stage resume fixture.
// The observer reads canvas drawing calls; no production state/time/input is changed.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {launcher,pack} from '../../platform/levels.mjs'
const E=process.env.EVIDENCE_DIR||join(tmpdir(),'mushroom-entry-warning')
mkdirSync(E,{recursive:true})
const title='一旦罪孽深重，后果不堪设想！',tip='连续攻击消耗善良，适时停手恢复'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const formal=readFileSync('output/web/index.html','utf8')
const url='http://mushroom-warning.test/adventure/'
const observer=({title,tip})=>{
 const ctx=CanvasRenderingContext2D.prototype,fill=ctx.fillText,ellipse=ctx.ellipse
 const trace={title:[],tip:[],x:180,area:[],errors:[]}
 window.__warningTrace=trace
 ctx.fillText=function(text,...args){
  const row={at:performance.now(),alpha:this.globalAlpha,x:trace.x,args}
  if(text===title)trace.title.push(row)
  if(text===tip)trace.tip.push(row)
  if(['雨林入口','孢子栈道','巨菌聚落','菌菇审判者 · 二阶段'].includes(text))trace.area.push({text,...row})
  return fill.call(this,text,...args)
 }
 ctx.ellipse=function(x,y,rx,ry,...args){
  if(y===521&&rx===36&&ry===9)trace.x=x // player's familiar ground shadow
  return ellipse.call(this,x,y,rx,ry,...args)
 }
}
const live=async(p)=>{
 await p.locator('.loading').waitFor({state:'detached'})
 const f=p.frames()[1];await f.locator('canvas[aria-label^="菌街"]').waitFor()
 await f.waitForFunction(()=>window.__warningTrace?.title.some(x=>x.alpha>=.95))
 return f
}
const read=f=>f.evaluate(()=>({count:__warningTrace.title.length,tip:__warningTrace.tip.length,x:__warningTrace.x,first:__warningTrace.title[0]?.at,last:__warningTrace.title.at(-1)?.at,alpha:__warningTrace.title.at(-1)?.alpha,now:performance.now()}))
async function tap(p,f,x,y,hold=0,touch=false){
 const box=await f.locator('canvas').boundingBox(),portrait=box.width<box.height
 const px=box.x+box.width*(portrait?1-y/720:x/1280),py=box.y+box.height*(portrait?x/1280:y/720)
 if(!touch){await p.mouse.move(px,py);await p.mouse.down();if(hold)await p.waitForTimeout(hold);await p.mouse.up();return}
 const c=await p.context().newCDPSession(p)
 await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:px,y:py}]})
 if(hold)await p.waitForTimeout(hold)
 await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach()
}
try{
 for(const [hero,mode,w,h] of [['lengmian-junman','desktop',1280,720],['maigei','desktop',1280,720],['lengmian-junman','landscape',844,390],['maigei','portrait',390,844]]){
  const touch=mode!=='desktop',p=await browser.newPage({viewport:{width:w,height:h},hasTouch:touch}),errors=[];p.setDefaultTimeout(20000)
  p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(observer,{title,tip})
  await p.route(url+'**',r=>{
   const name=new URL(r.request().url()).pathname.split('/').at(-1)
   if(!name)return r.fulfill({contentType:'text/html',body:formal})
   assert(/^[a-zA-Z0-9.-]+$/.test(name),'expected a local release file')
   return r.fulfill({contentType:name.endsWith('.js')?'application/javascript':name.endsWith('.webp')?'image/webp':'application/octet-stream',body:readFileSync('output/web/'+name)})
  });await p.goto(url)
  // Construct only the isolated completed-four-stage save in the formal host,
  // then use its normal resume button, not any synthetic stage go or debug flag.
  await p.evaluate(hero=>{
   const run=Adventure.begin(hero,'mushroom-street')
   Object.assign(run,{xp:460,hp:100,completed:['upside-down-street','carrot-rescue','next-stop','gold-coast'],revivesLeft:5,pending:false,done:false})
   localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
  },hero)
  await p.reload();await p.getByRole('button',{name:'继续 · 菌街',exact:true}).click({noWaitAfter:true})
  let f=await live(p)
  const first=await read(f);assert(first.tip>0&&first.alpha>=.95);console.log('ENTRY',hero,mode,JSON.stringify(first))
  // Store the actual logical canvas and rotated viewport evidence without
  // blocking the movement before its normal input event.
  const shot=process.env.CAPTURE==='1'?f.evaluate(()=>document.querySelector('canvas').toDataURL('image/png')):null
  // The right movement button functions during the banner. No click intercept.
  await tap(p,f,touch?222:202,touch?626:641,400,touch)
  const moved=await read(f);console.log('INPUT',hero,mode,JSON.stringify(moved));assert(moved.x>first.x+20,'normal directional input moves during warning')
  assert(await f.evaluate(x=>__warningTrace.title.some(r=>r.x>x+20),first.x),'warning stays visible while walking')
  // Pause hides the card and freezes its independent display clock.
  if(touch)await tap(p,f,1220,55,0,true);else await p.keyboard.press('p')
  await p.waitForTimeout(120)
  const paused=await read(f);console.log('PAUSED',hero,mode,JSON.stringify(paused));await p.waitForTimeout(800)
  assert.equal((await read(f)).count,paused.count,'pause does not draw the warning')
  if(touch)await tap(p,f,1220,55,0,true);else await p.keyboard.press('p')
  await p.waitForTimeout(350);const resumed=await read(f);console.log('RESUMED',hero,mode,JSON.stringify(resumed));assert(resumed.count>paused.count,'resume restores the still-active warning')
  await f.waitForFunction(()=>performance.now()-__warningTrace.title.at(-1)?.at>350,{},{timeout:15000})
  const ended=await read(f);console.log('DISMISSED',hero,mode,JSON.stringify(ended))
  assert(ended.last-first.first>=2400,'entry warning does not disappear prematurely')
  assert(ended.last-first.first<10000,'finite entry warning')
  assert(ended.alpha<.2,'natural fade before dismiss')
  await p.waitForTimeout(300);assert.equal((await read(f)).count,ended.count)
  // Reloading the seeded save and clicking Continue uses the normal formal
  // host; the independent HTTP reload probe checks re-entry after play.
  assert.deepEqual(errors,[])
  if(shot){const {writeFileSync}=await import('node:fs');writeFileSync(join(E,hero+'-'+mode+'.png'),Buffer.from((await shot).split(',')[1],'base64'))}
  console.log('FORMAL ENTRY PASS',hero,mode,JSON.stringify({movedFrom:first.x,movedTo:moved.x,displayMs:Math.round(ended.last-first.first),lastAlpha:ended.alpha,pausedCount:paused.count,errors}))
  await p.close()
 }
 // A separate test-only transition fixture verifies that later wave/B2
 // remain silent even if the entry timer has not yet expired.
 const original=pack('mushroom-street'),[id,source]=JSON.parse('['+original.bundle.slice('window.registerLevel('.length,-1)+']')
 const hook='Object.defineProperty(window,"__entryTransitionFixture",{value:{wave(){spawn(1);render()},boss(){startBoss();boss.bar=2;render()},remain(){return entryWarning}}})\n'
 const modified={...original,bundle:'window.registerLevel('+JSON.stringify(id)+','+JSON.stringify(source.replace('// Debug-only introspection, no formal-save mutation.',hook+'// Debug-only introspection, no formal-save mutation.')).replaceAll('<','\\u003c')+')'}
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 await p.addInitScript(observer,{title,tip});await p.route(url,r=>r.fulfill({contentType:'text/html',body:launcher([modified],true,true)}));await p.goto(url)
 await p.getByText('冷面俊男',{exact:true}).click();const f=await live(p)
 assert(await f.evaluate(()=>__entryTransitionFixture.remain())>0)
 const count=await f.evaluate(()=>{const count=__warningTrace.title.length;__entryTransitionFixture.wave();__entryTransitionFixture.boss();return count})
 await p.waitForTimeout(300)
 assert.equal((await read(f)).count,count,'later wave and boss do not redraw warning even while timer remains')
 console.log('TRANSITION FIXTURE PASS')
 await p.close()
}finally{await browser.close()}
