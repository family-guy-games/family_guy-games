import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {offlineFile,screenshotDir} from '../platform/output.mjs'
import {mkdirSync} from 'node:fs'
mkdirSync(screenshotDir,{recursive:true})

const url=pathToFileURL(offlineFile).href
const text='靠近法球：清场后按普攻拾取，战斗中长按'
const guide='.hex-pickup-guide-wrap'
const browser=await chromium.launch({channel:'chrome'})
const ready=async page=>{
  await page.locator('iframe').waitFor()
  await page.locator('.loading').waitFor({state:'detached'})
  const frame=page.frames()[1]
  await frame.waitForFunction(()=>playable,null,{polling:30})
  return frame
}
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
const noGuide=async page=>{
  // Allow queued host messages and storage-lock writes to settle.
  await page.waitForTimeout(220)
  assert.equal(await page.locator(guide).count(),0)
}
const select=async(page,name='冷面俊男')=>{
  await page.getByRole('button',{name:new RegExp(name)}).click()
  return ready(page)
}
async function killFixture(frame){
  // Use the actual stage, attack, death and random-drop code. Only arrange a
  // single weak target and fix the drop roll so the acceptance is repeatable.
  await frame.evaluate(()=>{
    boss=null;hexOrbs=[];hexPaused=false;started=true;cleared=false
    hero.x=300;hero.y=roads[stage][2];hero.dir=1;hero.vy=0;hero.ground=true
    hero.act=null;hero.stun=0;hero.charge=0
    const e=enemies[0]
    if(!e)enter(stage)
    const target=enemies[0]
    enemies=[target]
    Object.assign(target,{hp:1,x:hero.x+60,y:hero.y,floor:hero.y,spawn:0,prep:0,stun:3})
    Math.random=()=>0
    frame()
  })
}
async function pickKeyboard(page,frame){
  await frame.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].y>=hexOrbs[0].floor,null,{polling:30})
  await frame.evaluate(()=>{hero.x=hexOrbs[0].x-12;hero.act=null;hero.charge=0;hero.dir=1})
  assert.equal(await frame.evaluate(()=>pickupFeedback()?.instant),true)
  await page.keyboard.press('KeyJ')
  await page.locator('.hex-layer').waitFor()
  await page.locator('.hex-choice').first().click()
  await page.locator('.hex-layer').waitFor({state:'detached'})
}
async function keyDrop(page,frame){
  await killFixture(frame)
  await frame.locator('canvas').click({position:{x:320,y:300}})
  await page.keyboard.down('KeyJ')
  await frame.waitForFunction(()=>hexOrbs.length===1,null,{polling:30})
  await page.keyboard.up('KeyJ')
}
try {
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const page=await context.newPage();const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  const policy=await page.evaluate(()=>{
    const a=Adventure.begin('lengmian-junman','upside-down-street'),seen=Adventure.markHexGuide(a)
    const legacy={...a};delete legacy.hexGuideSeen
    const stages=[{id:'upside-down-street'},{id:'carrot-rescue'}]
    const settle=Adventure.keepHex({...seen,pending:true},null,stages)
    return {fresh:a.hexGuideSeen,seen:seen.hexGuideSeen,repeat:Adventure.markHexGuide(seen),
      legacy:Adventure.markHexGuide(legacy),legacyValid:Adventure.valid(legacy,stages),
      invalid:Adventure.valid({...a,hexGuideSeen:'false'},stages),
      retry:Adventure.retryHex({...seen,hex:{...seen.hex,active:['gongji']}}).hexGuideSeen,
      next:settle.hexGuideSeen,newRun:Adventure.begin('maigei','upside-down-street').hexGuideSeen}
  })
  assert.deepEqual(policy,{fresh:false,seen:true,repeat:null,legacy:null,legacyValid:true,invalid:false,retry:true,next:true,newRun:false})
  let frame=await select(page)
  assert.equal((await saved(page)).hexGuideSeen,false)
  assert.equal(await page.locator(guide).count(),0)
  await keyDrop(page,frame)
  await page.getByText(text,{exact:true}).waitFor()
  assert.equal((await saved(page)).hexGuideSeen,true)
  assert.equal(await page.locator(guide).evaluate(n=>getComputedStyle(n).pointerEvents),'none')
  assert.equal(await page.evaluate(()=>document.activeElement.tagName),'IFRAME')
  assert.equal(await page.locator('iframe').evaluate(n=>n.inert),false)
  await page.screenshot({path:screenshotDir+'/hex-first-guide-desktop.png'})
  await pickKeyboard(page,frame)
  assert.equal(await page.locator(guide).count(),0)
  assert.equal((await saved(page)).hex.active.length,1)
  await keyDrop(page,frame);await noGuide(page)
  // Real pause-menu restart rebuilds the sandbox without resetting onboarding.
  await page.keyboard.press('Escape')
  await frame.waitForFunction(()=>mode==='pause')
  const box=await frame.locator('canvas').boundingBox()
  await page.mouse.click(box.x+box.width*496/1280,box.y+box.height*526/720)
  const old=frame
  await page.waitForFunction(()=>!!document.querySelector('iframe'))
  await page.waitForTimeout(250);frame=await ready(page)
  assert.notEqual(frame,old)
  assert.equal((await saved(page)).hexGuideSeen,true)
  await keyDrop(page,frame);await noGuide(page)
  // Fresh top document, existing save: still no new prompt.
  await page.reload();await page.getByRole('button',{name:/继续 ·/}).click()
  frame=await ready(page)
  await keyDrop(page,frame);await noGuide(page)
  // Isolate the real host's settlement and cross-stage transition from boss combat.
  await frame.evaluate(()=>send('win',0,hero.hp))
  await page.getByText(/通关成功/).waitFor()
  await page.locator('.hex-skip').click()
  frame=await ready(page)
  assert.equal((await saved(page)).stage,'carrot-rescue')
  assert.equal((await saved(page)).hexGuideSeen,true)
  await frame.evaluate(()=>{const e=enemies[0];Math.random=()=>0;maybeDropHex(e)})
  await noGuide(page)
  // Legacy save without a flag is deliberately not re-onboarded.
  await page.evaluate(()=>{
    const r=Adventure.begin('lengmian-junman','upside-down-street');delete r.hexGuideSeen
    localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))
  })
  await page.reload();await page.getByRole('button',{name:/继续 ·/}).click();frame=await ready(page)
  await keyDrop(page,frame);await noGuide(page)
  // New run only: reset marker through real menu/character selection.
  await frame.evaluate(()=>send('exit'))
  await page.getByRole('button',{name:'新冒险'}).click()
  await page.getByRole('button',{name:'重新选人'}).click()
  frame=await select(page)
  assert.equal((await saved(page)).hexGuideSeen,false)
  await keyDrop(page,frame);await page.getByText(text,{exact:true}).waitFor()
  assert.equal((await saved(page)).hexGuideSeen,true)
  assert.deepEqual(errors,[])
  await context.close()
  for(const viewport of [{width:844,height:390},{width:390,height:844}]){
  const portrait=viewport.height>viewport.width
  const mobile=await browser.newContext({viewport,hasTouch:true,isMobile:true})
  const phone=await mobile.newPage();const phoneErrors=[]
  phone.on('pageerror',e=>phoneErrors.push(e.message))
  await phone.goto(url)
  await phone.getByRole('button',{name:/冷面俊男/}).tap()
  frame=await ready(phone)
  await killFixture(frame)
  const attackPoint=()=>frame.evaluate(()=>{
    const b=buttons.find(b=>b.key==='attack'),r=canvas.getBoundingClientRect(),rotated=r.height>r.width
    const lx=b.x+b.w/2,ly=b.y+b.h/2
    return {x:r.left+(rotated?1-ly/720:lx/1280)*r.width,y:r.top+(rotated?lx/1280:ly/720)*r.height}
  })
  const cdp=await mobile.newCDPSession(phone)
  const down=async()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...await attackPoint(),id:1,force:1}]})
  const up=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await down();await frame.waitForFunction(()=>hexOrbs.length===1,null,{polling:30});await up()
  await phone.getByText(text,{exact:true}).waitFor()
  const rotated=await phone.locator(guide).evaluate(n=>({matrix:getComputedStyle(n).transform,events:getComputedStyle(n).pointerEvents}))
  assert.equal(rotated.events,'none')
  assert.equal(rotated.matrix!=='none',portrait)
  await phone.screenshot({path:screenshotDir+'/hex-first-guide-'+(portrait?'portrait':'landscape')+'.png'})
  assert.equal((await saved(phone)).hexGuideSeen,true)
  await frame.waitForFunction(()=>hexOrbs[0]&&hexOrbs[0].y>=hexOrbs[0].floor,null,{polling:30})
  await frame.evaluate(()=>{hero.x=hexOrbs[0].x-12;hero.act=null;hero.charge=0;hero.dir=1;frame()})
  assert.equal(await frame.evaluate(()=>pickupFeedback()?.instant),true)
  await down();await up();await phone.locator('.hex-layer').waitFor()
  await phone.locator('.hex-choice').first().tap()
  await phone.locator('.hex-layer').waitFor({state:'detached'})
  assert.equal((await saved(phone)).hex.active.length,1)
  assert.equal(await phone.locator(guide).count(),0)
  assert.deepEqual(phoneErrors,[])
  await mobile.close()
  }
  console.log('First Hex guide: actual initial/repeated drops, keyboard & landscape/portrait touch pickup, retry/reload, cross-stage, legacy and new adventure passed')
}finally{await browser.close()}
