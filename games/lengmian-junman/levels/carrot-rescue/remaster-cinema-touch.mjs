import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {pack,launcher} from '../../platform/levels.mjs'
const dir='output/qa/carrot-boss-remaster';mkdirSync(dir,{recursive:true})
const file=dir+'/touch-cinema.html';writeFileSync(file,launcher([pack('carrot-rescue')],true,true))
const b=await chromium.launch({channel:'chrome'}),results=[]
try{
 for(const role of ['麦给','冷面俊男'])for(const portrait of [false,true]){
  const page=await b.newPage({viewport:portrait?{width:390,height:844}:{width:844,height:390},hasTouch:true,isMobile:true})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(file).href);await page.getByText(role,{exact:true}).click();await page.waitForSelector('iframe')
  const f=page.frames()[1];await f.waitForFunction(()=>typeof startRabbit==='function');await f.evaluate(()=>Promise.all(assets))
  await page.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable)
  const cdp=await page.context().newCDPSession(page)
  const point=async key=>f.evaluate(({key,portrait})=>{
    const btn=buttons.find(b=>b.key===key),r=canvas.getBoundingClientRect()
    if(!btn)throw Error('button missing '+key)
    const x=btn.x+btn.w/2,y=btn.y+btn.h/2
    return portrait?{x:r.x+(1-y/720)*r.width,y:r.y+x/1280*r.height}:{x:r.x+x/1280*r.width,y:r.y+y/720*r.height}
  },{key,portrait})
  const tap=async k=>{const p=await point(k);await page.touchscreen.tap(p.x,p.y)}
  const down=async k=>{const p=await point(k);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]})}
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const read=()=>f.evaluate(()=>({x:hero.x,y:hero.y,hp:hero.hp,energy:hero.energy,vy:hero.vy,act:hero.act?.type??null,held:[...held],mode,phase:boss.phase,t:boss.t,bx:boss.x,bugs:bugs.length,fruit:fruit.length}))
  const advance=n=>f.evaluate(n=>{for(let i=0;i<n;i++)step(1/120);frame()},n)
  await f.evaluate(()=>{startCarrot();startRabbit();boss.phase='stalk';boss.defense=0;boss.hp=1;boss.x=4160;hero.x=boss.x-70;hero.y=boss.y-65;hero.dir=1;hero.ground=false;hero.vy=-410;hero.energy=100;hero.inv=0;frame()})
  await down('right');assert((await read()).held.includes('right'),'actual touch held before cinema')
  const first=await f.evaluate(()=>{action('hit',8,.2,0,160,30);strike(hero.act);frame();return {x:hero.x,y:hero.y,hp:hero.hp,energy:hero.energy}})
  await advance(120)
  let s=await read();assert.equal(s.phase,'break');assert.equal(s.bx,4620);assert.equal(s.x,first.x);assert.equal(s.y,first.y);assert.equal(s.vy,0);assert.equal(s.hp,first.hp);assert.equal(s.energy,first.energy);assert.equal(s.act,null);assert.deepEqual(s.held,[])
  await up()
  for(const k of ['right','left','jump','attack','punch','kick','step','field']){await tap(k);await advance(2)}
  s=await read();assert.equal(s.x,first.x);assert.equal(s.y,first.y);assert.equal(s.energy,first.energy);assert.equal(s.act,null)
  await tap('pause');const frozen=await read();assert.equal(frozen.mode,'pause');await advance(90);assert.equal((await read()).t,frozen.t);await tap('accept');assert.equal((await read()).mode,'play')
  await down('right')
  await f.evaluate(()=>{for(let i=0;i<400&&boss.phase==='break';i++)step(1/120);frame()})
  s=await read();assert.equal(s.phase,'swarm');assert.equal(s.bugs,3);assert.equal(s.x,first.x);assert.equal(s.y,first.y);assert.deepEqual(s.held,[])
  await advance(1);assert.equal((await read()).x,first.x,'held touch must not resume movement after cinema');await up()
  const second=await f.evaluate(()=>{
    for(const e of [...bugs]){e.spawn=0;e.hp=1;e.phase='recover';hero.x=e.x-40;hero.y=e.y-68;hero.ground=false;hero.dir=1;hero.vy=380;action('hit',8,.2,0,160,40);strike(hero.act)}
    frame();return {x:hero.x,y:hero.y,hp:hero.hp,energy:hero.energy}
  })
  await advance(85)
  s=await read();assert.equal(s.phase,'reveal');assert.equal(s.x,second.x);assert.equal(s.y,second.y);assert.equal(s.hp,second.hp);assert.equal(s.fruit,0)
  for(const k of ['left','jump','attack','step','kick','field']){await tap(k);await advance(2)}
  s=await read();assert.equal(s.x,second.x);assert.equal(s.y,second.y);assert.equal(s.vy,0);assert.equal(s.energy,second.energy);assert.equal(s.act,null)
  await tap('pause');const frozen2=await read();assert.equal(frozen2.mode,'pause');await advance(60);assert.equal((await read()).t,frozen2.t);await tap('accept')
  await down('attack');await f.evaluate(()=>{for(let i=0;i<470&&boss.phase==='reveal';i++)step(1/120);frame()})
  s=await read();assert.equal(s.phase,'stalk');assert.equal(s.fruit,1);assert.equal(s.x,second.x);assert.equal(s.y,second.y);assert.deepEqual(s.held,[]);assert.equal(s.act,null)
  await advance(1);assert.equal((await read()).x,second.x);assert.equal((await read()).act,null);await up()
  assert.deepEqual(errors,[]);await page.screenshot({path:dir+'/'+role+'-cinema-touch-'+(portrait?'portrait':'landscape')+'.png'})
  results.push({role,portrait,first,second,last:s,errors});console.log('CINEMA TOUCH PASS',role,portrait?'portrait':'landscape',first,second)
  await page.close()
 }
 writeFileSync(dir+'/cinema-touch.json',JSON.stringify(results,null,2));console.log('CINEMA TOUCH PASS ALL',results.length)
}finally{await b.close()}
