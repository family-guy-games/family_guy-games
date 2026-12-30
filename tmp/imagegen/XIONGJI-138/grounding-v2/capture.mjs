import {chromium} from '../../../../games/lengmian-junman/node_modules/playwright-core/index.mjs'
import {enter} from '../../../../games/lengmian-junman/qa/scene.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Run at repository root after building; these are actual game canvas captures.
const out='tmp/imagegen/XIONGJI-138/grounding-v2'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(resolve('games/lengmian-junman/output/offline/冷面俊男历险记-离线版.html')).href+'?practice=1')
  for(const dir of [-1,1])for(const state of ['idle','slam','takeoff','land','air','defeated']){
    await game.evaluate(({dir,state})=>{
      reset();enter(2);started=true;Hex.open=()=>false
      const e=enemies.find(e=>e.type===2)
      enemies=[e];e.spawn=0;e.delay=0;e.flightDelay=99;e.dir=dir;e.swing=state==='slam'?.2:0
      hero.x=e.x-400;hero.y=e.floor;hero.inv=999;cam=e.x-660;clock=1;fx=[]
      if(['takeoff','land','air'].includes(state))e.flight={phase:state,t:.1,dir}
      if(state==='air')e.y-=65
      if(state==='defeated'){enemies=[];deaths=[{...e,dir:-dir,age:.18,end:.62,hard:true}]}
      frame()
    },{dir,state})
    await page.screenshot({path:`${out}/after-${state}${dir===1?'-right':''}.png`})
  }
}finally{await browser.close()}
