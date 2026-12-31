// Run after npm run build, from games/lengmian-junman.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync,readdirSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import {offlineFile,webDir,screenshotDir} from '../../platform/output.mjs'
import {enter} from '../../qa/scene.mjs'

const files=new Set(readdirSync(webDir))
const server=createServer((req,res)=>{
  const prefix='/toy/sub/',pathname=new URL(req.url,'http://localhost').pathname
  const name=pathname.startsWith(prefix)?pathname.slice(prefix.length):''
  if(!files.has(name)){res.writeHead(404).end();return}
  res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
  res.end(readFileSync(webDir+'/'+name))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await chromium.launch({channel:'chrome'})
mkdirSync(screenshotDir,{recursive:true})
try{
  for(const online of [false,true]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+': '+r.status())})
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
    const url=online?'http://127.0.0.1:'+server.address().port+'/toy/sub/index.html':pathToFileURL(offlineFile).href
    const level=await enter(page,url+'?practice=1')
    const stats=await level.evaluate(()=>{
      reset();started=true
      const e=enemies.find(e=>e.type===0)
      if(!art.boxer.complete||art.boxer.naturalWidth!==3072||art.boxer.naturalHeight!==704)throw Error('V6 boxer image did not decode')
      return {name:e.name,hp:e.hp,power:e.power,wind:e.wind,speed:e.speed,reach:e.reach,
        count:roads.flatMap(r=>r[4]).filter(([type])=>type===0).length}
    })
    assert.deepEqual(stats,{name:'忧郁拳手',hp:49,power:14,wind:.24,speed:176,reach:120,count:7})
    const combat=await level.evaluate(()=>{
      const e=enemies.find(e=>e.type===0)
      enemies=[e];e.spawn=0;e.delay=0;e.x=hero.x+70;e.y=e.floor
      hero.inv=0;const hp=hero.hp
      enemyTick(0);e.critical=false
      if(e.prep!==.24)throw Error('Windup changed')
      enemyTick(.23)
      if(hero.hp!==hp)throw Error('Attack landed before windup')
      enemyTick(.02)
      if(hp-hero.hp!==14||!e.swing)throw Error('Punch release or calibrated damage changed')
      const after=hero.hp;enemyTick(.1)
      if(hero.hp!==after)throw Error('One swing applied damage twice')
      reset();started=true;enemies.forEach(e=>e.spawn=0)
      const target=enemies[0];target.hp=1;target.x=hero.x+60;target.y=target.floor;hero.dir=1
      action('hit',8,.2,0,120,25);strike(hero.act);strike(hero.act)
      if(kills!==1||deaths.length!==1||enemies.includes(target))throw Error('Defeat settlement changed')
      freeze=0;const age=deaths[0].age;activate('pause');step(.2)
      if(deaths[0].age!==age)throw Error('Pause advanced defeat animation')
      activate('accept');for(let i=0;i<100;i++)step(1/120)
      if(deaths.length||kills!==1)throw Error('Defeat counted again or failed to finish')
      reset()
      if(kills||deaths.length||enemies[0].hp!==49)throw Error('Restart did not restore boxer')
      return true
    })
    assert(combat)
    for(const pose of ['idle','attack','hit','defeat']){
      const rendered=await level.evaluate(pose=>{
        reset();started=true;clock=1;cam=0
        for(const e of enemies)e.spawn=0
        const e=enemies[0];e.x=650;hero.x=460;hero.dir=1
        if(pose==='attack')e.swing=.25
        if(pose==='hit'){e.flash=.08;e.stun=.1}
        if(pose==='defeat'){
          e.hp=1;hero.x=e.x-60
          action('hit',8,.2,0,120,25);strike(hero.act)
          deaths[0].age=deaths[0].end*.62;freeze=shake=0;fx=[]
          hero.act=null;hero.x=460
        }
        const draw=c.drawImage,used=[]
        c.drawImage=function(source,...args){
          if(source===art.boxer){
            const m=c.getTransform(),sx=canvas.width/1280,sy=canvas.height/720
            used.push({rect:args.slice(0,4),scaleX:Math.hypot(m.a/sx,m.b/sy),scaleY:Math.hypot(m.c/sx,m.d/sy)})
          }
          return draw.call(this,source,...args)
        }
        try{frame()}finally{c.drawImage=draw}
        return used
      },pose)
      const cell=pose==='attack'?1:pose==='defeat'?2:0
      const matching=rendered.filter(({rect:[x,y,w,h]})=>x===cell*1024&&y===0&&w===1024&&h===704)
      assert(matching.length,pose+' must draw the matching V6 cell instead of the legacy atlas')
      for(const {scaleX,scaleY} of matching){
        assert(Math.abs(scaleX-103/540*1.2)<1e-6,pose+' must keep the 20% visual enlargement from the original size')
        assert(Math.abs(scaleX-scaleY)<1e-6,pose+' must preserve body proportions')
      }
      if(!online)await page.screenshot({path:screenshotDir+'/boxer-'+pose+'.png'})
    }
    const mirrored=await level.evaluate(()=>{
      reset();started=true;enemies[0].spawn=0;enemies[0].dir=1;enemies[0].swing=.25
      frame();return art.boxer.naturalWidth
    })
    assert(mirrored>0)
    if(!online)for(const [name,width,height] of [['landscape',844,390],['portrait',390,844]]){
      const phone=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
      await phone.addInitScript(()=>{window.requestAnimationFrame=()=>0})
      const mobile=await enter(phone,url+'?practice=1')
      await mobile.evaluate(()=>{
        reset();started=true;clock=1;cam=0
        enemies.forEach(e=>e.spawn=0)
        enemies[0].x=650;enemies[0].swing=.25;hero.x=460
        // resize clears the bitmap; the frozen QA animation loop cannot repaint.
        onresize=()=>{resize();frame()}
        resize();frame()
      })
      await phone.screenshot({path:screenshotDir+'/boxer-'+name+'.png'})
      await phone.close()
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Boxer '+(online?'Toy subdirectory':'offline')+': assets, seven spawns, windup/damage, hit, death, pause, restart OK')
  }
}finally{
  await browser.close()
  await new Promise(resolve=>server.close(resolve))
}
