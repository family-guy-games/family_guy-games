// Reproducible, silent 1x captures of the actual built game Canvas, with a
// magnified crop and explicit fixture labels. FFmpeg is required on PATH.
import {chromium} from 'playwright-core'
import {enter} from '../../qa/scene.mjs'
import {offlineFile} from '../../platform/output.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const out='output/monster-videos',fps=30
mkdirSync(out,{recursive:true})
const cast=[
  [0,'忧郁拳手',[['idle',3],['walk',4],['attack',5],['reach',4],['critical',5],['death',2]]],
  [1,'呕蛋炮手',[['idle',3],['retreat',6],['egg-floor',4],['critical',4],['weak',6],['death',2]]],
  [2,'大力螂',[['idle',3],['walk',4],['attack',4],['critical',4],['leap',4],['platform',4],['death',2]]],
  [3,'纯爱雏鸡',[['idle',3],['attack',6],['critical',6],['death',2]]],
  [4,'赢叽副官',[['idle',3],['walk',4],['attack',4],['critical',4],['rain',5],['death',2]]],
  [10,'爆浆麻将莓',[['idle',3],['walk',3],['attack',4],['critical',5],['death',3],['sick',4],['sick-critical',5],['sick-death',3]]]
]
const browser=await chromium.launch({channel:'chrome'}),report=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(offlineFile).href+'?practice=1')
  await game.evaluate(()=>{
    window.captureCanvas=document.createElement('canvas');captureCanvas.width=1280;captureCanvas.height=720
    window.captureCtx=captureCanvas.getContext('2d')
    window.captureLabels={idle:'站立 · 轻微呼吸起伏',walk:'走动 · 追近玩家',attack:'普通攻击 · 正常频率',
      critical:'暴击演示 · 固定随机数触发',retreat:'主动退避 · 移动中持续吐蛋',
      reach:'加长拳距 · 110px处起手命中',
      'egg-floor':'鸡蛋命中平台 · 蛋壳与蛋液炸开',weak:'虚弱姿态 · 臭蛋与中毒',
      leap:'飞跃砸地 · 锁定落点',platform:'登台飞跃 · 实际平台着陆',rain:'举剑朝天 · 五道剑气雨',
      death:'受击倒地 · 死亡结算',sick:'想拉屎形态 · 普通投牌',
      'sick-critical':'想拉屎形态 · 杠上开花', 'sick-death':'想拉屎形态 · 濒死自爆'}
  })
  for(const [type,name,segments] of cast){
    const dest=out+'/'+type+'-'+name+'.mp4'
    const ffmpeg=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','-an',dest],{stdio:['pipe','ignore','pipe']})
    let error='';ffmpeg.stderr.on('data',b=>error+=b)
    const done=once(ffmpeg,'close')
    let count=0
    const evidence=[]
    for(const [segment,seconds] of segments){
      await game.evaluate(({type,segment})=>{
        reset();started=true;Hex.open=()=>false;maybeDropHex=()=>{};hero.hp=hero.maxHp=1000
        let seed=20261231+type
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        const critical=segment.includes('critical')
        if(critical)Math.random=()=>.01
        else Math.random=()=>.91
        const e={type,...enemyStats(type,1),x:760,y:554,floor:554,dir:-1,spawn:0,
          delay:.3,prep:0,swing:0,stun:0,flash:0,push:0,vy:0,flight:null,flightDelay:99,
          rain:null,rainDelay:99,critical:false,form:segment.startsWith('sick')?1:0,dying:0,tile:5,throwTile:5,buff:false}
        enemies=[e];shots=[];fx=[];fruit=[];hero.x=540;hero.y=554;hero.dir=1;cam=0
        window.captureActor=e;window.captureSegment=segment;window.captureElapsed=0;window.captureKilled=false;window.captureStates=new Set();window.captureEvents=new Set()
        if(segment==='idle'){
          e.delay=99;e.lovePhase='rest';e.loveTime=99;hero.x=e.x-([1,10].includes(type)?380:60)
        }else if(segment==='walk'){
          hero.x=160;e.x=900;e.delay=99
        }else if(segment==='reach'){
          hero.x=e.x-110;e.delay=0
        }else if(segment==='retreat'){
          hero.x=650;e.x=770;held.add('right')
        }else if(segment==='egg-floor'){
          e.x=1000;e.y=e.floor=391;hero.x=1100;hero.y=554
        }else if(segment==='weak'){
          e.hp=Math.floor(e.max*.3);e.weak=true;hero.x=470
        }else if(segment==='rain'){
          e.rainDelay=0;e.delay=99;hero.x=500
        }else if(segment==='leap'){
          e.x=780;hero.x=440;e.flightDelay=0;e.delay=0
        }else if(segment==='platform'){
          e.x=790;hero.x=1020;hero.y=391;e.flightDelay=0;e.delay=0
        }else if(segment==='death'||segment==='sick-death'){
          hero.x=e.x-65;e.delay=99;e.hp=1;e.lovePhase='rest';e.loveTime=99
        }else if(type===0||type===2||type===4){hero.x=e.x-70}
        else if(type===1||type===10){hero.x=e.x-350}
        frame()
      },{type,segment})
      for(let n=0;n<seconds*fps;n++){
        const jpg=await game.evaluate(({name,type})=>{
          const e=captureActor,segment=captureSegment
          if(!captureKilled&&segment.endsWith('death')&&captureElapsed>=.5){
            hero.x=e.x-60;hero.y=e.y;hero.dir=1;action('hit',8,.2,0,122,25);strike(hero.act)
            captureKilled=true;held.clear()
          }
          for(let i=0;i<4;i++)step(1/120)
          captureElapsed+=1/30
          captureStates.add(type===3?'chick-'+e.lovePhase:monsterPose(e))
          if(deaths.some(d=>d.type===type))captureStates.add(type===3?'chick-defeated':monsterPose(e,true))
          if(e.rain)captureEvents.add('raised sword')
          if(shots.some(s=>s.kind==='swordRain'))captureEvents.add('sword rain')
          if(fx.some(f=>f.eggBurst))captureEvents.add('egg burst')
          if(fx.some(f=>f.text==='杠上开花'))captureEvents.add('four-tile critical')
          if(segment==='reach'&&hero.hp<hero.maxHp)captureEvents.add('extended punch hit')
          cam=0;frame()
          const g=captureCtx
          g.drawImage(canvas,0,0)
          g.fillStyle='#17112a';g.fillRect(0,0,1280,48)
          g.font='bold 24px sans-serif';g.fillStyle='#fff3cf';g.textAlign='left'
          g.fillText(name+'  |  '+captureLabels[segment],20,32)
          g.font='16px sans-serif';g.fillStyle='#d5cbec';g.textAlign='right'
          g.fillText('单怪调试实录 · 正常速度 1× · 30fps',1255,31)
          // Crop only pixels from the actual game frame; no replacement animation.
          const center=clamp(e.x-cam,160,1120),top=clamp(e.y-225,60,440)
          g.fillStyle='#17112add';g.fillRect(906,62,360,292)
          g.drawImage(canvas,center-160,top,320,240,916,89,340,255)
          g.fillStyle='#fff3cf';g.textAlign='left';g.font='16px sans-serif';g.fillText('动作局部放大',918,81)
          return captureCanvas.toDataURL('image/jpeg',.88).split(',')[1]
        },{name,type})
        if(!ffmpeg.stdin.write(Buffer.from(jpg,'base64')))await once(ffmpeg.stdin,'drain')
        count++
        if(n===Math.floor(seconds*fps/2)){
          const png=await game.evaluate(()=>captureCanvas.toDataURL('image/png').split(',')[1])
          writeFileSync(out+'/'+type+'-'+segment+'.png',Buffer.from(png,'base64'))
        }
      }
      evidence.push(await game.evaluate(()=>({segment:captureSegment,states:[...captureStates],events:[...captureEvents]})))
      console.log(name+': '+segment+' captured')
    }
    ffmpeg.stdin.end()
    const [code]=await done
    if(code!==0)throw Error(error||'FFmpeg failed')
    report.push({type,name,dest,frames:count,seconds:count/fps,segments,evidence})
    console.log('Video complete:',dest,count/fps+'s')
  }
  if(errors.length)throw Error(errors.join('\n'))
  writeFileSync(out+'/capture-report.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
