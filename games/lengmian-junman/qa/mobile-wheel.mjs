import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {catalog,wrap,launcher} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
const {meta,offline}=buildEntry()
const scenes=[wrap(meta,offline),...catalog().filter(level=>level.published)]
mkdirSync(screenshotDir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
let pass=0
try{
 for(const scene of scenes){
  const path=screenshotDir+'/mobile-wheel-'+scene.id+'.html'
  const arena=['next-stop','mushroom-street'].includes(scene.id)
  const testScene=arena?{...scene,bundle:scene.bundle.replace('const touch=phonePad||navigator.maxTouchPoints>0','window.wheelQA=()=>({touch,x:me.x,j:me.jumps,up:me.z,keys:[...inputs.values()]});const touch=phonePad||navigator.maxTouchPoints>0')}:scene
  writeFileSync(path,launcher([testScene],true,true,true))
  for(const role of ['冷面俊男','麦给'])for(const [width,height] of [[844,390],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    try{
      await page.goto(pathToFileURL(path).href)
      await page.getByText(role,{exact:true}).click()
      await page.frameLocator('iframe').locator('canvas').waitFor()
      const f=page.frames()[1]
      await f.waitForFunction(arena=>typeof playable!=='undefined'&&playable&&(arena?window.wheelQA?.().touch:touch),arena)
      const get=()=>f.evaluate(arena=>arena?window.wheelQA():{x:hero.x,j:hero.jumps,up:hero.y,keys:[...held]},arena)
      const box=await page.frameLocator('iframe').locator('canvas').boundingBox()
      const pt=(x,y,id=1)=>({id,x:box.x+box.width*(width<height?1-y/720:x/1280),y:box.y+box.height*(width<height?x/1280:y/720)})
      const cdp=await page.context().newCDPSession(page)
      const event=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
      const pause=ms=>page.waitForTimeout(ms)
      const down=(x,y)=>event('touchStart',[pt(x,y)])
      const drag=(x,y)=>event('touchMove',[pt(x,y)])
      const end=()=>event('touchEnd',[])
      const waitKey=k=>f.waitForFunction(({k,arena})=>arena?window.wheelQA().keys.includes(k):held.has(k),{arena,k},{timeout:2500})
      const before=await get()
      await down(153,601);await waitKey('neutral');await drag(211,601);await waitKey('right');await pause(140)
      const moved=await get()
      assert(moved.x>before.x,scene.id+' '+role+' right move '+JSON.stringify({before,moved}))
      await drag(153,601);await waitKey('neutral')
      await drag(95,601);await waitKey('left')
      await drag(153,668);await waitKey('crouch')
      await drag(153,541);await waitKey('neutral')
      assert.equal((await get()).j,before.j,'up is not jump')
      await end();await f.waitForFunction(arena=>arena?!window.wheelQA().keys.length:!held.size,arena)
      await down(1225,622);await end()
      await f.waitForFunction(arena=>arena?window.wheelQA().up>0:!hero.ground,arena,{timeout:2500})
      await pause(600)
      // Simultaneous movement and attack must preserve both pointer roles.
      await down(211,601);await waitKey('right')
      await event('touchStart',[pt(211,601),pt(1100,610,2)]);await waitKey(arena?'jab':'attack')
      assert((await get()).keys.includes('right'))
      await event('touchCancel',[])
      await f.waitForFunction(arena=>arena?!window.wheelQA().keys.length:!held.size,arena,{timeout:2500})
      assert.deepEqual(errors,[])
      await page.screenshot({path:screenshotDir+'/mobile-wheel-'+scene.id+'-'+role+'-'+width+'.jpg',type:'jpeg'})
      console.log('PASS',scene.id,role,width,height);pass++
    }finally{await page.close()}
  }
 }
}finally{await browser.close()}
console.log('Passed '+pass+'/20 simulated mobile inputs')
