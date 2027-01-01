// Capture the real built scene. Only initial placement and attack input are
// fixtures: pressure, queued counter, jump, gust and knockback run normally.
// Run after build: node levels/upside-down-street/record-wind.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {enter} from '../../qa/scene.mjs'
import {offlineFile} from '../../platform/output.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const out='output/wind-review',fps=30,seconds=4.4
const segments=[
  {id:'normal-left',title:'01 常态 · 向左扇风',dir:-1,rate:1},
  {id:'normal-right',title:'02 常态 · 向右扇风',dir:1,rate:1},
  {id:'rage-left',title:'03 暴走 · 加速扇风',dir:-1,rate:1.4}
]
mkdirSync(out,{recursive:true})
const dest=out+'/凶鸡-连续受伤跳起扇风.mp4',report=[]
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(offlineFile).href+'?practice=boss')
  await game.evaluate(()=>{
    window.windCanvas=document.createElement('canvas');windCanvas.width=1280;windCanvas.height=880
    window.windCtx=windCanvas.getContext('2d')
    window.windSetup=({dir,rate})=>{
      reset(true);started=true;Hex.open=()=>false;Math.random=()=>.99
      // Start in an existing punish window; never force the wind state.
      Object.assign(boss,{phase:'rest',x:cam+640,dir,rate,rage:rate>1,speed:rate>1?1.35:1,defense:rate>1?0:.2})
      Object.assign(hero,{x:boss.x+dir*100,y:arenaY,dir:-dir,inv:0})
      boss.specialBag=roosterPool();clearRoosterPressure()
      window.windReview={dir,rate,time:0,hits:[],states:new Set(),start:null,end:null,
        playerStart:null,playerEnd:null,hpStart:hero.hp,hpEnd:hero.hp,height:0,push:0,
        queued:false,released:false,finished:false,hold:false}
      frame()
    }
    window.windAdvance=()=>{
      const r=windReview,hitCount=r.rate===1?4:3
      if(!r.finished){
        for(let i=0;i<4&&!r.finished;i++){
          // Distinct attacks, spaced 0.2s apart, use the actual hit path and
          // defense. Their hit sets, hit-stop and stun are left intact.
          if(r.hits.length<hitCount&&r.time>=.3+r.hits.length*.2-1e-7){
            const hp=boss.hp
            action('hit',8,.2,0,122,25);strike(hero.act)
            r.hits.push({at:r.time,damage:hp-boss.hp,hp:boss.hp})
          }
          r.queued ||= boss.windPending
          step(1/120);r.time+=1/120
          r.states.add(boss.phase)
          if(boss.phase==='wind'){
            if(r.start===null){r.start=r.time;r.playerStart=hero.x;r.hpStart=hero.hp}
            r.height=max(r.height,arenaY-boss.y)
            r.released ||= boss.windReleased
            r.push=max(r.push,(hero.x-r.playerStart)*r.dir)
          }else if(r.start!==null){
            r.finished=true;r.end=r.time;r.playerEnd=hero.x;r.hpEnd=hero.hp
          }
        }
      }else r.hold=true
      frame()
    }
    window.windRender=({title})=>{
      const r=windReview,g=windCtx
      g.fillStyle='#141126';g.fillRect(0,0,1280,880)
      g.textAlign='left';g.fillStyle='#ffe6ad';g.font='bold 27px sans-serif';g.fillText(title,22,34)
      g.font='17px sans-serif';g.fillStyle='#c5bfd9'
      g.fillText('实际游戏画面 · 正常速度 1× · 无音轨 · 起始站位 / 头晕阶段为调试设定',22,64)
      g.drawImage(canvas,0,80)
      g.fillStyle='#141126';g.fillRect(0,800,1280,80)
      const total=r.hits.reduce((n,h)=>n+h.damage,0)
      const state=r.hold?'落地结束 · 定格':boss.phase==='wind'?'跳起 → 扇风 → 击退':r.queued?'已达阈值，等待头晕结束':'真实连续攻击触发'
      g.fillStyle='#f6eddb';g.font='18px sans-serif'
      g.fillText(state+'  |  累计承伤 '+total+' / 触发阈值 66  |  玩家生命 '+hero.hp+'/'+hero.maxHp,22,829)
      g.fillStyle='#8fe8d3';g.fillText('攻击输入：每次基础 25 点  ·  '+(r.rate===1?'首领防御后每次 20 点':'暴走无防御，每次 25 点')+
        '  |  击退 '+Math.round(r.push)+' px  |  扇风伤害 0',22,860)
      return windCanvas.toDataURL('image/jpeg',.92).split(',')[1]
    }
  })
  const encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
    '-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart','-an',dest],{stdio:['pipe','ignore','pipe']})
  let stderr='';encoder.stderr.on('data',data=>stderr+=data)
  const done=once(encoder,'close')
  try{
    for(const segment of segments){
      await game.evaluate(wind=>windSetup(wind),segment)
      let saved=false
      for(let n=0;n<seconds*fps;n++){
        const frame=await game.evaluate(meta=>{
          windAdvance()
          return {jpeg:windRender(meta),released:windReview.released,height:arenaY-boss.y}
        },segment)
        if(!encoder.stdin.write(Buffer.from(frame.jpeg,'base64')))await once(encoder.stdin,'drain')
        if(!saved&&frame.released&&frame.height>100){
          const png=await game.evaluate(()=>windCanvas.toDataURL('image/png').split(',')[1])
          writeFileSync(out+'/'+segment.id+'.png',Buffer.from(png,'base64'));saved=true
        }
      }
      const evidence=await game.evaluate(()=>({...windReview,states:[...windReview.states],bossY:boss.y,groundY:arenaY}))
      assert.equal(evidence.hits.length,segment.rate===1?4:3)
      assert(evidence.hits.every(h=>h.damage===(segment.rate===1?20:25)),'all debug attacks really connected')
      assert(evidence.queued&&evidence.states.includes('wind')&&evidence.released&&evidence.finished,'earned counter ran to completion')
      assert(evidence.height>140&&evidence.bossY===evidence.groundY,'jump visibly rises and lands')
      assert(evidence.push>150&&(evidence.playerEnd-evidence.playerStart)*segment.dir>150,'real knockback in correct direction')
      assert.equal(evidence.hpStart,100);assert.equal(evidence.hpEnd,evidence.hpStart,'wind deals no damage')
      assert(Math.abs(evidence.end-evidence.start-.85/segment.rate)<2/120,'normal-speed state timing')
      assert(saved,'release frame captured')
      report.push({...segment,clipStart:report.length*seconds,seconds,...evidence})
      console.log(segment.id,JSON.stringify({hits:evidence.hits,height:evidence.height,push:evidence.push,hp:evidence.hpEnd}))
    }
  }finally{encoder.stdin.end();const [code]=await done;assert.equal(code,0,stderr||'FFmpeg failed')}
  assert.deepEqual(errors,[])
  writeFileSync(out+'/capture-report.json',JSON.stringify({dest,seconds:seconds*segments.length,fps,segments:report},null,2))
  console.log('Verified wind video:',dest)
}finally{await browser.close()}
