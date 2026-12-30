import {chromium} from '../../../../games/lengmian-junman/node_modules/playwright-core/index.mjs'
import {enter} from '../../../../games/lengmian-junman/qa/scene.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

// Repository-root invocation after building; all shots use the real game renderer.
const out='tmp/imagegen/XIONGJI-138/leap-v6'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(resolve('games/lengmian-junman/output/offline/冷面俊男历险记-离线版.html')).href+'?practice=1')
  for(const dir of [-1,1]){
    await game.evaluate(dir=>{
      reset();enter(2);started=true;Hex.open=()=>false
      const e=enemies.find(e=>e.type===2)
      enemies=[e];Object.assign(e,{spawn:0,delay:0,flightDelay:0})
      hero.x=e.x+dir*300;hero.y=e.floor;hero.inv=0;hero.hp=hero.maxHp=1000
      cam=e.x-640;clock=1;fx=[];enemyTick(.01)
    },dir)
    for(const phase of ['warning','air','impact']){
      await game.evaluate(phase=>{
        const e=enemies[0]
        if(phase==='air')for(let i=0;i<110;i++)enemyTick(1/120)
        if(phase==='impact')for(let i=0;i<180&&e.flight?.phase!=='land';i++)enemyTick(1/120)
        frame()
      },phase)
      await page.screenshot({path:`${out}/game-${dir}-${phase}.png`})
    }
  }
  await game.evaluate(()=>{
    reset();enter(2);started=true;Hex.open=()=>false
    const e=enemies.find(e=>e.type===2);enemies=[e]
    Object.assign(e,{spawn:0,delay:0,flightDelay:0})
    hero.x=3540;hero.y=368;hero.inv=999;cam=2860;fx=[]
    enemyTick(.01)
    for(let i=0;i<300&&e.flight?.phase!=='land';i++)enemyTick(1/120)
    hero.x+=115
    frame()
  })
  await page.screenshot({path:out+'/game-platform.png'})
}finally{await browser.close()}
