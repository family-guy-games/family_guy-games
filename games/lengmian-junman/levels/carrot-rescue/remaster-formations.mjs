import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {offlineFile} from '../../platform/output.mjs'
const b=await chromium.launch({channel:'chrome'})
const results=[]
try{
 for(const id of ['maigei','lengmian-junman'])for(const card of ['skin','fruit',null]){
  const p=await b.newPage({viewport:{width:1280,height:720}})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(offlineFile).href)
  await p.evaluate(([id,card])=>{const r=Adventure.begin(id,'carrot-rescue');r.completed=['upside-down-street'];r.xp=130;r.hp=115;if(card){r.hex.kept=[card];r.hexGuideSeen=true}else delete r.hexGuideSeen;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))},[id,card])
  const expected=card==='fruit'?'field':card==='skin'?'market':id==='lengmian-junman'?'field':'market'
  const frame=async()=>{await p.waitForSelector('iframe');const f=p.frames()[1];await p.locator('.loading').waitFor({state:'detached',timeout:12000});await f.waitForFunction(()=>typeof playable!=='undefined'&&playable,null,{timeout:12000});return f}
  const lineup=async(f)=>f.evaluate(()=>({type:enemies[0].type,types:enemies.map(e=>e.type),hp:enemies.reduce((n,e)=>n+e.hp,0),kept:run.hex.kept.slice()}))
  const check=async(f)=>{const a=await lineup(f);assert.equal(a.type===10?'field':'market',expected);assert.equal(a.hp,234);if(card)assert.deepEqual(a.kept,[card]);return a}
  await p.reload();await p.getByRole('button',{name:/继续 ·/}).click()
  let f=await frame();const first=await check(f)
  // Use actual Pause then canvas Restart control, not direct startCarrot state mutation.
  await f.locator('canvas').click({position:{x:300,y:250}});await p.keyboard.press('Escape')
  const point=await f.evaluate(()=>{const q=buttons.find(v=>v.key==='reset'),r=canvas.getBoundingClientRect();if(!q)throw Error('restart not rendered');return{x:r.left+(q.x+q.w/2)*r.width/1280,y:r.top+(q.y+q.h/2)*r.height/720}})
  const old=f,detached=p.waitForEvent('framedetached',{predicate:v=>v===old,timeout:12000});await p.mouse.click(point.x,point.y);await detached;f=await frame();assert.notEqual(f,old);const retry=await check(f)
  await p.reload();await p.getByRole('button',{name:/继续 ·/}).click();f=await frame();const refreshed=await check(f)
  assert.deepEqual(first,retry);assert.deepEqual(first,refreshed);assert.deepEqual(errors,[])
  results.push({id,card,expected,first,retry,refreshed,errors});console.log('passed',id,card,expected);await p.close()
 }
 console.log(JSON.stringify(results,null,2))
}finally{await b.close()}
