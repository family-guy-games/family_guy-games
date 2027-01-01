import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,wrap,launcher} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
const {meta,offline}=buildEntry()
const scenes=[wrap(meta,offline),...catalog().filter(l=>l.published)]
mkdirSync(screenshotDir,{recursive:true})
const anchor='const touch=phonePad||navigator.maxTouchPoints>0'
function sceneProbe(stage){
 const arena=['next-stop','mushroom-street'].includes(stage)
 const base=arena?
 `const unit=me,health=p,keys=held,ground=()=>!me.z&&me.vz<=0;const reset=()=>{health.hp=health.maxHp;me.stun=me.immune=me.dx=me.vz=me.z=0;skills.interrupt();skills.move=null;skills.charge=null;Crouch.reset(me)};`:
 `const unit=hero,health=hero,keys=k=>held.has(k),ground=()=>hero.ground&&hero.vy>=0;const reset=()=>{hero.hp=hero.maxHp;hero.stun=hero.inv=hero.vy=hero.knock=0;hero.ground=true;hero.act=null;hero.charge=0;if(sword()){blade.interrupt();syncBlade()}Crouch.reset(hero)};`
 const hit=stage==='upside-down-street'?`shots=[{x:hero.x,y:hero.y-z,vx:0,vy:0,d:9}];tickEnemyShots(1/120);`:
 stage==='carrot-rescue'?`for(const e of enemies)e.spawn=999;shots=[{x:hero.x,y:hero.y-z,vx:0,vy:0,d:9}];enemyTick(1/120);`:
 stage==='gold-coast'?`const s={x:hero.x,y:hero.y-z,base:hero.y-z,age:.28,speed:0,gold:false,drift:0};floatBubble(s,0);`:
 stage==='next-stop'?`shots=[{kind:'tea',x:me.x,z:me.z+z,dir:1,speed:0,vz:0,t:0,damage:9}];updateShots(1/120);`:
 `shots=[{type:'spore',x:me.x,z:me.z+z,vx:0,vz:0,life:1,source:{damage:9,col:'#aaa'},col:'#aaa'}];projectiles(1/120);`
 const hazard=!arena?'damage(9,1,true);':stage==='next-stop'?`hazards=[{kind:'oil',x:me.x,r:90,t:0}];updateHazards(1/120);`:`hazards=[{type:'slam',x:me.x,r:90,left:0,source:{damage:9,col:'#aaa'}}];projectiles(1/120);`
 const attack=arena?`foes=[];skills.interrupt();skills.move=null;skills.charge=null;shots=[];hazards=[];between=0;started=true;`:`enemies=[];hero.act=null;hero.charge=0;started=true;cleared=false;`
 const orb=arena?(stage==='next-stop'?'hexOrbs=[{x:me.x,z:28,hold:0}];':'orbs=[{x:me.x,z:28,hold:0}];'):'hexOrbs=[{x:hero.x,y:hero.y-60,floor:hero.y-60,vy:0,hold:0}];'
 return `window.crouchQA=()=>{${base}
 const state=()=>({playable,active:Crouch.active(unit,keys,ground()),height:Crouch.height(120,unit,keys,ground()),ground:ground(),hp:health.hp,held:keys('crouch'),progress:unit.crouchProgress||0,attack:keys('${arena?'jab':'attack'}')});
 return {state,reset,hit(z){const before=health.hp;${hit}shots=[];return {before,after:health.hp,state:state()}},hazard(){const before=health.hp;${hazard}return {before,after:health.hp}},preparePickup(){reset();${attack}${orb}return !!pickupOrb()},pickup(){return !!pickupOrb()}};
 };`
}
const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-dev-shm-usage','--disable-gpu']}:{channel:'chrome'})
let total=0
try{
 for(const scene of scenes){
   const file=screenshotDir+'/crouch-input-'+scene.id+'.html'
   assert(scene.bundle.includes(anchor))
   const js=JSON.stringify(sceneProbe(scene.id)).slice(1,-1)
   writeFileSync(file,launcher([{...scene,bundle:scene.bundle.replace(anchor,js+anchor)}],true,true,true))
   for(const role of ['冷面俊男','麦给']){
    const portrait=role==='麦给'
    const page=await browser.newPage({viewport:portrait?{width:390,height:844}:{width:844,height:390},isMobile:true,hasTouch:true})
    const errors=[];page.on('pageerror',e=>errors.push(e.message))
    try{
      await page.goto(pathToFileURL(file).href)
      await page.getByText(role,{exact:true}).click()
      await page.frameLocator('iframe').locator('canvas').waitFor()
      const f=page.frames()[1]
      await f.waitForFunction(()=>window.crouchQA?.().state().playable)
      const state=()=>f.evaluate(()=>crouchQA().state())
      const reset=()=>f.evaluate(()=>crouchQA().reset())
      const hit=z=>f.evaluate(z=>crouchQA().hit(z),z)
      const waitActive=a=>f.waitForFunction(a=>crouchQA().state().active===a,a,{timeout:5000})
      const box=await f.locator('canvas').boundingBox()
      const point=(x,y,id=1)=>({x:box.x+(portrait?1-y/720:x/1280)*box.width,y:box.y+(portrait?x/1280:y/720)*box.height,id})
      const cdp=await page.context().newCDPSession(page)
      const start=(x,y)=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(x,y)]})
      const end=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      const high=scene.id==='mushroom-street'?87.04:110
      await reset();const standing=await hit(high);assert(standing.after<standing.before,'standing hits high projectile')
      await reset();await page.keyboard.down('s');await waitActive(true);assert.equal((await state()).height,68)
      const duck=await hit(high);assert.equal(duck.after,duck.before,'settled crouch avoids high projectile')
      const low=await hit(38);assert(low.after<low.before,'crouch does not avoid low projectile')
      await page.keyboard.up('s');await waitActive(false)
      await reset();await page.keyboard.down('ArrowDown');await waitActive(true)
      const h=await f.evaluate(()=>crouchQA().hazard());assert(h.after<h.before,'crouch not immune to mechanism/ground damage')
      await page.keyboard.up('ArrowDown');await waitActive(false)
      await reset();await start(153,668);await waitActive(true);assert((await state()).held)
      const touchHigh=await hit(high);assert.equal(touchHigh.after,touchHigh.before)
      await end();await waitActive(false)
      const standAgain=await hit(high);assert(standAgain.after<standAgain.before,'release restores full collision')
      await reset();await page.keyboard.down('s');await waitActive(true);await page.keyboard.press('Space')
      await f.waitForFunction(()=>!crouchQA().state().ground)
      assert.equal((await state()).active,false,'jump immediately restores standing geometry')
      const airHit=await hit(high);assert(airHit.after<airHit.before,'airborne player cannot crouch under high impact')
      await page.keyboard.up('s');await reset();await page.keyboard.down('s');await waitActive(true)
      await page.keyboard.down('j');await f.waitForFunction(()=>crouchQA().state().attack)
      assert.equal((await state()).active,true,'basic attack does not exit crouch while grounded')
      await page.keyboard.up('j');await page.keyboard.up('s')
      await reset();assert(await f.evaluate(()=>crouchQA().preparePickup()),'standing orb fixture eligible')
      await page.keyboard.down('s');await waitActive(true)
      assert(await f.evaluate(()=>crouchQA().pickup()),'crouch leaves actual orb pickup eligible')
      await page.keyboard.up('s');await cdp.detach();assert.deepEqual(errors,[])
      console.log('PASS',scene.id,role,{standing:standing.before-standing.after,crouched:duck.before-duck.after,low:low.before-low.after,mechanism:h.before-h.after});total++
    }finally{await page.close()}
   }
 }
}finally{await browser.close()}
assert.equal(total,10);console.log('crouch hitbox/input: '+total+'/10 real scenes × two roles')
