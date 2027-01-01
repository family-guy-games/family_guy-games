// Silent, normal-speed footage from the actual built Canvas, never replacement
// animation. Fixtures select starting states; step() runs every transition/hit.
// Run after npm run build. Requires Chrome and FFmpeg. Outputs are gitignored.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {enter} from '../../qa/scene.mjs'
import {offlineFile} from '../../platform/output.mjs'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const out='output/boss-review',fps=30
mkdirSync(out,{recursive:true})
const movies=[
  {id:'boss',name:'抖动的凶鸡 · 全状态实录',segments:[
    ['opening',8.5,'01 第一形态 · 出场 / 空袭 / 俯冲','空中与俯冲均无敌；落地后开放反击。玩家加血用于连续观察。'],
    ['peck',4.5,'02 小鸡啄米 · 近身追击与二连啄','起手锁定方向，两次啄击；普通单击 10 点，可跳跃或绕后。'],
    ['kick',4,'03 普攻暴击 · 原地鸡爪飞踹','固定暴击随机数以展示动作；无蓄力条、无前冲，命中 16 点。'],
    ['wind',4,'03b 连续受伤反制 · 跳起扇风','真实四次 25 点攻击，经防御累计 80；达到阈值后跳起扇风，仅击退、不扣血。'],
    ['laser',3,'03c 灼热激光 · 缩短蓄力','第一形态蓄力 0.68 秒，结束后接普攻；本段指定激光起始状态。'],
    ['sweep',3.5,'04 中分大回旋 · 第一形态','两侧各一道贴地发刃，伤害 14 点；红圈预警后释放。'],
    ['armor',2,'05 第一形态 · 受击与减伤','调试出招：基础 25 点重击，经首领 20% 防御后为 20 点。'],
    ['launch',3.5,'05b 第一形态 · 蓄满 I 的击飞与落地','玩家无敌用于观察；真实蓄力命中二连啄收招窗口，首领短暂腾空后落地。'],
    ['transition',7.5,'06 第一条血归零 · 钻地反击 / 满血暴走 / 发针','调试设首条血为 1 后实打触发；不计击杀，第二条血回满 440。'],
    ['rage-air',7,'07 第二形态 · 暴走空袭与俯冲','攻速 ×1.4、移速 ×1.35；空中无敌。招式伤害与第一形态相同。'],
    ['rage-peck',3.5,'08 第二形态 · 加速追击 / 二连啄','持续颤动与红色气焰；保留两次啄击与受击无敌规则。'],
    ['rage-kick',4,'09 第二形态 · 加速原地暴击','无前冲；伤害不随暴走提高，结束后继续普攻或轮换技能。'],
    ['rage-sweep',3.5,'10 双重甩发 · 第二形态','两轮发刃，各向两侧扩散；第二轮同样有独立预警。'],
    ['rage-armor',2,'11 暴走破甲 · 同一记重击','同样的基础 25 点重击，此时防御为 0，完整承受 25 点。'],
    ['rage-launch',3.5,'11b 第二形态 · 同样的蓄满 I 不再击飞','玩家无敌用于观察；暴走仍会受伤与闪白，但免疫蓄满 I 的击飞效果。'],
    ['regen',5,'12 暴走回血 · 持续生效','调试设生命为 220；每秒回复上限的 0.5%（2.2 点），累积取整。'],
    ['final-win',4.8,'13 最后反扑 · 玩家存活 → 首领逃离 → 胜利','调试设第二条血为 1、玩家为 30；归零不立即结算，离场后才记 1 杀。'],
    ['final-loss',4.8,'14 最后反扑 · 玩家被击败 → 首领保留 1 HP','调试设玩家为 10；致命啄击后等待双方落地，再显示失败，计杀为 0。'],
    ['retry',2.5,'15 失败后重战 · 双方满血 / 第一形态','使用真实重战入口；恢复首领第一条血、玩家满血与零能量。']
  ]},
  {id:'hen',name:'赢叽副官 · 血怒实录',segments:[
    ['hen-normal',4,'01 常态 · 走近与出剑','基础移速 176；普攻周期约 1.05 秒。'],
    ['hen-rage',8,'02 目击雏鸡倒下 → 5 秒血怒 → 恢复','实打击败雏鸡触发；移速 352、出剑周期约 0.525 秒，伤害不增加。'],
    ['hen-rain',8,'03 血怒剑气雨 · 专用怒目三态 / 红焰 / 剑影','举剑前摇 0.21 秒、冷却 2.4 秒；固定落点、五剑共享一次命中。']
  ]}
]
const selected=process.argv[2]||'all'
assert(['all','boss','hen'].includes(selected),'optional argument: boss or hen')
const reportFile=out+'/capture-report.json'
const report=selected!=='all'&&existsSync(reportFile)?JSON.parse(readFileSync(reportFile,'utf8')).filter(r=>r.id!==selected):[]
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  const game=await enter(page,pathToFileURL(offlineFile).href+'?practice=boss')
  await game.evaluate(()=>{
    window.reviewCanvas=document.createElement('canvas');reviewCanvas.width=1280;reviewCanvas.height=880
    window.reviewCtx=reviewCanvas.getContext('2d')
    window.reviewPhases={intro:'首领出场',fly:'空中投弹',aim:'锁定俯冲',dive:'俯冲',rest:'俯冲后头晕',
      stalk:'地面追击',peck:'二连啄击',kick:'鸡爪飞踹',sweep:'甩发回旋',charge:'激光蓄力',beam:'激光发射',
      recover:'短收招',wind:'跳起扇风',burrow:'钻地',tunnel:'地下追踪',lock:'锁定屁股',burst:'破土啄击',land:'回落',
      needles:'天降发针',escape:'逃离',fallen:'落地存活（1 HP）'}
    window.reviewSetup=(id)=>{
      if(id!=='retry'){
        reset(!id.startsWith('hen-'));started=true;Hex.open=()=>false;maybeDropHex=()=>{}
        Math.random=()=>.99;hero.hp=hero.maxHp=1000;hero.inv=0;fruit=[];fx=[]
        if(id.startsWith('hen-')){
          enter(3);cam=4270;hero.x=4450;hero.y=535;hero.dir=1
          enemies=enemies.filter(e=>e.type===3||e.type===4)
          for(const e of enemies)Object.assign(e,{spawn:0,delay:.3,rainDelay:99})
          const e=enemies.find(e=>e.type===4),chick=enemies.find(e=>e.type===3)
          e.x=4800;e.dir=-1;chick.x=5100;chick.hp=1;chick.lovePhase='rest';chick.loveTime=99
          window.reviewHen=e;window.reviewChick=chick
          if(id==='hen-rain'){e.delay=99;e.rainDelay=2}
        }else{
          hero.x=boss.x-300;hero.dir=1
          const rage=id.startsWith('rage-')||['regen','final-win','final-loss'].includes(id)
          if(rage)Object.assign(boss,{rage:true,rate:1.4,speed:1.35,defense:0})
          const base=id.replace('rage-','')
          if(base==='peck'){boss.phase='stalk';hero.x=boss.x-135}
          if(base==='kick'){boss.phase='stalk';hero.x=boss.x-100;Math.random=()=>.1}
          if(base==='wind'){boss.phase='peck';hero.x=boss.x-100}
          if(base==='laser'){boss.phase='charge';hero.x=boss.x-300}
          if(base==='sweep'){boss.phase='sweep';hero.x=boss.x-180}
          if(base==='air')boss.phase='fly'
          if(base==='armor'){boss.phase='rest';hero.x=boss.x-100}
          if(base==='launch'){boss.phase='peck';hero.x=boss.x-400;hero.inv=999;activate('kick')}
          if(id==='regen'){boss.phase='fly';boss.hp=220}
          if(['transition','final-win','final-loss'].includes(id)){
            boss.phase='rest';boss.hp=1;hero.x=boss.x-100
            if(id.startsWith('final-')){hero.maxHp=100;hero.hp=id==='final-win'?30:10}
          }
          boss.specialBag=roosterPool();clearRoosterPressure()
        }
      }
      window.reviewSegment=id;window.reviewTime=0;window.reviewAction=false
      window.reviewStates=new Set();window.reviewEvents=[];window.reviewPrevious=''
      window.reviewHp=hero.hp;window.reviewBossHp=boss?.hp
      window.reviewKills=kills;window.reviewRageOn=false;window.reviewRageOff=false
      window.reviewVisibleFrames=0
      frame()
    }
    window.reviewAdvance=()=>{
      const id=reviewSegment
      if(!reviewAction&&reviewTime>=(id.endsWith('launch')?1.08:id.startsWith('hen-')?1:.6)){
        if(['transition','final-win','final-loss','armor','rage-armor'].includes(id)){
          action('hit',8,.2,0,122,25);strike(hero.act);reviewAction=true
          reviewEvents.push({t:reviewTime,event:'actual strike',bossHp:boss.hp,phase:boss.phase,kills})
        }else if(id==='wind'){
          hero.x=boss.x-100
          for(let i=0;i<4;i++){action('hit',8,.2,0,122,25);strike(hero.act)}
          hero.act=null;reviewAction=true
          reviewEvents.push({t:reviewTime,event:'four real hits',bossHp:boss.hp,pending:boss.windPending})
        }else if(id.endsWith('launch')){
          release('kick');strike(hero.act);reviewAction=true
          reviewEvents.push({t:reviewTime,event:'charged kick',bossHp:boss.hp,launched:!!boss.junmanFlight})
        }else if(id==='hen-rage'||id==='hen-rain'){
          hero.x=reviewChick.x-40;hero.y=reviewChick.y;hero.dir=1
          action('hit',8,.2,0,60,25);strike(hero.act);hero.act=null
          // Move the dummy back into view to show a chase after the witnessed defeat.
          hero.x=reviewHen.x-350;hero.dir=1;reviewAction=true
          reviewEvents.push({t:reviewTime,event:'chick defeated',rage:reviewHen.bloodRage,kills})
        }else if(id==='retry'){
          activate('accept');reviewAction=true
          reviewEvents.push({t:reviewTime,event:'retry',hp:hero.hp,bossHp:boss.hp,kills})
        }
      }
      for(let i=0;i<4;i++){
        step(1/120)
        if(boss){
          reviewStates.add(boss.phase)
          if(boss.junmanFlight)reviewStates.add('launched')
          if(boss.phase!==reviewPrevious){reviewPrevious=boss.phase;reviewEvents.push({t:reviewTime+i/120,phase:boss.phase,hp:boss.hp,kills,mode})}
        }else{
          reviewStates.add(reviewHen.rain?'raised sword':monsterPose(reviewHen))
          if(reviewHen.bloodRage>0&&!reviewRageOn){reviewRageOn=true;reviewEvents.push({t:reviewTime,event:'rage starts'})}
          if(reviewRageOn&&!reviewRageOff&&reviewHen.bloodRage===0){reviewRageOff=true;reviewEvents.push({t:reviewTime,event:'rage expires'})}
          if(shots.some(s=>s.kind==='swordRain'))reviewStates.add('sword rain')
        }
      }
      reviewTime+=1/30
      if(hero.hp!==reviewHp){reviewEvents.push({t:reviewTime,event:'player HP',from:reviewHp,to:hero.hp});reviewHp=hero.hp}
      if(kills!==reviewKills){reviewEvents.push({t:reviewTime,event:'kills',from:reviewKills,to:kills});reviewKills=kills}
      if(!boss&&reviewHen.x-cam>0&&reviewHen.x-cam<1280)reviewVisibleFrames++
      frame()
    }
    window.reviewRender=({title,note,index,total,name})=>{
      const g=reviewCtx
      g.fillStyle='#141126';g.fillRect(0,0,1280,880)
      g.textAlign='left';g.fillStyle='#ffe6ad';g.font='bold 25px sans-serif';g.fillText(title,22,34)
      g.font='17px sans-serif';g.fillStyle='#c5bfd9'
      g.fillText(name+'  |  调试分段实录 · 正常速度 1× · 无音轨',22,63)
      g.textAlign='right';g.fillText(index+' / '+total+'  ·  '+reviewTime.toFixed(1)+'s',1257,63)
      g.drawImage(canvas,0,80)
      if(!boss){
        // Magnify the very same rendered frame so the new face, feathers and
        // sword remain reviewable at normal speed, without altering gameplay.
        g.fillStyle='#19162d';g.fillRect(756,102,504,584)
        g.drawImage(canvas,reviewHen.x-cam-210,200,340,350,764,142,488,502)
        g.textAlign='left';g.fillStyle='#ffe6ad';g.font='18px sans-serif'
        g.fillText('姿态细节 · 当前帧放大',774,127)
        g.fillStyle='#c5bfd9';g.font='16px sans-serif'
        g.fillText('血怒本体 / 动态红焰 / 剑影 / 倒计时',774,671)
      }
      g.fillStyle='#141126';g.fillRect(0,800,1280,80)
      g.textAlign='left';g.font='18px sans-serif';g.fillStyle='#f6eddb';g.fillText(note,22,828)
      const line=boss?'当前状态：'+(boss.junmanFlight?'受击腾空':reviewPhases[boss.phase])+'  |  '+
        (boss.phase==='fallen'||mode!=='play'?'战斗已结束':airborne()?'无敌':'可受击')+
        '  |  首领 '+boss.hp+'/'+boss.max+'  |  玩家 '+hero.hp+'/'+hero.maxHp+'  |  击杀 '+kills+'  |  '+mode:
        '当前状态：'+(reviewHen.bloodRage>0?'血怒 '+reviewHen.bloodRage.toFixed(1)+'s':'常态')+
        '  |  普攻 12 / 暴击 18 / 剑气雨 20  |  玩家 '+hero.hp+'  |  红条为血怒剩余时间'
      g.fillStyle='#8fe8d3';g.font='18px sans-serif';g.fillText(line,22,860)
      return reviewCanvas.toDataURL('image/jpeg',.9).split(',')[1]
    }
  })
  for(const movie of movies.filter(m=>selected==='all'||m.id===selected)){
    const dest=out+'/'+movie.name+'.mp4'
    const ffmpeg=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0',
      '-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','-an',dest],{stdio:['pipe','ignore','pipe']})
    let error='';ffmpeg.stderr.on('data',b=>error+=b)
    const done=once(ffmpeg,'close'),segments=[]
    let frames=0
    try{
      for(const [id,seconds,title,note] of movie.segments){
        await game.evaluate(id=>reviewSetup(id),id)
        const start=frames/fps
        for(let n=0;n<Math.round(seconds*fps);n++){
          const jpg=await game.evaluate(meta=>{reviewAdvance();return reviewRender(meta)},
            {title,note,index:segments.length+1,total:movie.segments.length,name:movie.name})
          if(!ffmpeg.stdin.write(Buffer.from(jpg,'base64')))await once(ffmpeg.stdin,'drain')
          frames++
          if(n===Math.floor(seconds*fps/2)){
            const png=await game.evaluate(()=>reviewCanvas.toDataURL('image/png').split(',')[1])
            writeFileSync(out+'/'+id+'.png',Buffer.from(png,'base64'))
          }
        }
        const evidence=await game.evaluate(()=>({states:[...reviewStates],events:reviewEvents,
          mode,kills,hp:hero.hp,bossHp:boss?.hp,rageOn:reviewRageOn,rageOff:reviewRageOff,visibleFrames:reviewVisibleFrames}))
        segments.push({id,start,seconds,title,...evidence})
        console.log(movie.id+': '+id+' '+JSON.stringify({states:evidence.states,mode:evidence.mode,kills:evidence.kills}))
      }
    }finally{ffmpeg.stdin.end()}
    const [code]=await done
    assert.equal(code,0,error||'FFmpeg failed')
    report.push({id:movie.id,dest,seconds:frames/fps,frames,segments})
  }
  assert.deepEqual(errors,[])
  const boss=report.find(r=>r.id==='boss'),hen=report.find(r=>r.id==='hen')
  if(boss){
    const covered=new Set(boss.segments.flatMap(s=>s.states))
    for(const phase of ['intro','fly','aim','dive','rest','stalk','peck','kick','sweep','charge','beam','recover',
      'wind','burrow','tunnel','lock','burst','land','needles','escape','fallen'])assert(covered.has(phase),'missing boss state: '+phase)
    const byId=id=>boss.segments.find(s=>s.id===id)
    assert.equal(byId('transition').kills,0)
    assert.equal(byId('final-win').mode,'won');assert.equal(byId('final-win').kills,1)
    assert.equal(byId('final-loss').mode,'lost');assert.equal(byId('final-loss').kills,0);assert.equal(byId('final-loss').bossHp,1)
    assert.equal(byId('retry').bossHp,440);assert.equal(byId('retry').kills,0)
    assert(byId('launch').states.includes('launched'),'first-phase punish window can launch')
    assert(!byId('rage-launch').states.includes('launched'),'rage resists charged-kick launch')
  }
  if(hen){
    for(const s of hen.segments.filter(s=>s.id!=='hen-normal'))assert(s.rageOn&&s.rageOff,'rage must start and expire: '+s.id)
    assert(hen.segments.find(s=>s.id==='hen-rain').states.includes('sword rain'))
    for(const s of hen.segments)assert(s.visibleFrames>=s.seconds*fps*.95,'hen must remain visible: '+s.id)
  }
  report.sort((a,b)=>a.id.localeCompare(b.id))
  writeFileSync(reportFile,JSON.stringify(report,null,2))
  const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
  writeFileSync(out+'/视频目录.md',report.map(r=>'## '+r.id+'（'+r.seconds+' 秒）\n\n'+r.segments.map(s=>'- '+time(s.start)+' '+s.title).join('\n')).join('\n\n')+
    '\n\n以实际离线构建运行 step() 与 frame()，120Hz推进、30fps采集、1倍速度播放。起始阶段、生命、随机数及站位为调试设定；非完整通关录像。无音轨。\n')
  console.log('Verified videos:',report.map(r=>({file:r.dest,seconds:r.seconds})))
}finally{await browser.close()}
