// Isolated SAME-origin/path four→five migration fixture. This does not publish
// the fifth level or write a real player's save. Run from games/lengmian-junman.
import {chromium} from 'playwright-core'
import {catalog,launcher,wrap} from '../../platform/levels.mjs'
import {buildEntry} from '../upside-down-street/build.mjs'
import assert from 'node:assert/strict'
const {meta,offline}=buildEntry()
const all=catalog(),published=[wrap(meta,offline),...all.filter(l=>l.published&&l.id!=='mushroom-street')]
const mushroom=all.find(l=>l.id==='mushroom-street')
assert.equal(mushroom.published,true)
assert.deepEqual(published.map(l=>l.id),['upside-down-street','carrot-rescue','next-stop','gold-coast'])
const oldHTML=launcher(published,true),newHTML=launcher([...published,mushroom],true)
const browser=await chromium.launch({channel:'chrome',headless:true})
const URL='http://fixture.junman.test/adventure/'
const fixture={hero:'maigei',xp:450,hp:84,revivesLeft:2,boons:['focus','power'],kept:['common-kill-shield','maigei-uCount'],dice:4,skillLevels:{jab:3,kick:2,punch:3,step:2,ultimate:1}}
const completed=published.map(l=>l.id)
const errors=[]
try{
 for(const xp of [310,450,460])for(const done of [true,false]){
   const expected={...fixture,xp,skillLevels:xp===310?{jab:2,kick:1,punch:2,step:1,ultimate:1}:fixture.skillLevels};const escaped=xp!==460
   let html=oldHTML
   const page=await browser.newPage()
   page.on('pageerror',e=>errors.push(e.message))
   await page.route(URL,r=>r.fulfill({contentType:'text/html',body:html}))
   await page.goto(URL)
   // Fixture is introduced in the OLD four-stage host, then read by the
   // unmodified new five-stage host at the same storage key and URL.
   await page.evaluate(({done,e,completed,escaped})=>{
     const run=Adventure.begin(e.hero,'gold-coast')
     Object.assign(run,{xp:e.xp,hp:e.hp,boons:e.boons,revivesLeft:e.revivesLeft,skillLevels:e.skillLevels,completed:done?completed:completed.slice(0,-1),done,pending:!done,bossEscaped:{'gold-coast':escaped}})
     run.hex={...run.hex,kept:e.kept,dice:e.dice}
     if(!done)run.hex.active=['common-respite']
     localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(run))
   },{done,e:expected,completed,escaped})
   await page.reload()
   await page.getByText(done?'冒险完成':'通关成功 · 保留一个海克斯',{exact:true}).waitFor()
   html=newHTML
   await page.reload()
   const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
   if(done){
     await page.getByRole('button',{name:'继续 · 菌街',exact:true}).waitFor()
   }else{
     await page.getByText('通关成功 · 保留一个海克斯',{exact:true}).waitFor()
     const pending=await read()
     assert.equal(pending.stage,'gold-coast');assert.equal(pending.hp,84);assert.equal(pending.pending,true)
     await page.locator('.hex-reward .hex-skip').click()
   }
   const check=async()=>{
     const state=await read()
     assert.deepEqual([state.hero,state.stage,state.xp,state.hp,state.revivesLeft,state.boons,state.hex.kept,state.hex.dice,state.skillLevels,state.completed,state.bossEscaped,state.pending,state.done],
       [expected.hero,'mushroom-street',expected.xp,done?84:109,expected.revivesLeft,expected.boons,expected.kept,expected.dice,expected.skillLevels,completed,{'gold-coast':escaped},false,false])
     return state
   }
   await check()
   if(!done)await page.locator('.loading').waitFor({state:'detached'})
   await page.reload()
   await page.getByRole('button',{name:'继续 · 菌街',exact:true}).click()
   await page.locator('.loading').waitFor({state:'detached'})
   const f=page.frames()[1]
   await f.locator('canvas[aria-label^="菌街"]').waitFor()
   const live=await f.evaluate(()=>({hero:run.hero,stage:run.stage,kills:level.kills,p:level.player,kept:Hex.state().kept,dice:Hex.dice(),training:Training.state()}))
   // The actual fifth stage has initial HR, growth and valid card runtime.
   assert.deepEqual([live.hero,live.stage,live.kills,live.p.hp,live.p.energy,live.kept,live.dice,live.training],
     ['maigei','mushroom-street',0,done?84:109,0,expected.kept,expected.dice,expected.skillLevels])
   await check()
   console.log('MIGRATION PASS',done?'已完成四关旧档':'黄金海岸待结算旧档',JSON.stringify({xp:expected.xp,hp:live.p.hp,revives:expected.revivesLeft,kept:live.kept,dice:live.dice,training:live.training}))
   await page.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
