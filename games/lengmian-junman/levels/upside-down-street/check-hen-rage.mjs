// Runs inside the actual packed scene; called by check-tuning.mjs / npm test.
export async function checkHenRage(game){
  const result=await game.evaluate(()=>{
    let checks=0
    const check=(ok,name)=>{if(!ok)throw Error('副官血怒: '+name);checks++}
    const random=Math.random,drop=maybeDropHex
    Math.random=()=>.99;maybeDropHex=()=>{}
    function setup(){
      reset();enter(3);started=true;cam=4270
      enemies=enemies.filter(e=>e.type===3||e.type===4)
      const hen=enemies.find(e=>e.type===4),chick=enemies.find(e=>e.type===3)
      for(const e of enemies)Object.assign(e,{spawn:0,delay:99,rainDelay:99,stun:0})
      Object.assign(chick,{x:5000,lovePhase:'rest',loveTime:99})
      Object.assign(hen,{x:4700,dir:1})
      Object.assign(hero,{x:4960,y:535,dir:1,hp:1000,maxHp:1000,inv:999})
      shots=[];fruit=[];fx=[]
      return {hen,chick}
    }
    function kill(chick){
      chick.hp=1;hero.x=chick.x-40;hero.y=chick.y;hero.dir=1
      action('hit',8,.2,0,60,25);strike(hero.act);strike(hero.act)
      hero.act=null;freeze=0
    }
    function advance(t,hz=120,full=false){for(let i=0;i<Math.round(t*hz);i++)(full?step:enemyTick)(1/hz)}
    try{
      for(const dir of [-1,1]){
        const {hen,chick}=setup();hen.dir=dir;kill(chick)
        check(hen.bloodRage===5&&kills===1&&deaths.length===1,'真实击败触发且去重 '+dir)
        check(monsterPose(hen)==='hen-rage-idle','触发后换用专用血怒待战图 '+dir)
        check(!hen.buff&&fruit.filter(f=>f.kind==='speed').length===1,'停旗撤销伤害加成并保留掉落')
        enemyTick(1);recordDefeat(chick,dir)
        check(hen.bloodRage===4,'重复死亡通知不能刷新血怒')
      }
      {
        const {hen,chick}=setup();kill(chick)
        hen.swing=.15
        check(monsterPose(hen)==='hen-rage-attack','血怒刺击保持怒目形象')
        hen.swing=0;hen.rain={t:.1,x:hero.x}
        check(monsterPose(hen)==='hen-rage-rain','血怒举剑使用完整专用姿态')
        check(monsterPose(hen,true)==='hen-defeated','血怒中死亡仍使用原坐倒姿态')
        hen.bloodRage=0;hen.rain=null
        check(monsterPose(hen)==='hen-idle','血怒到期恢复原常态图')
        hen.swing=.15
        check(monsterPose(hen)==='hen-attack','到期后的刺击恢复原图')
      }
      for(const [name,change] of [
        ['未登场副官',({hen})=>hen.spawn=.1],['死亡副官',({hen})=>hen.hp=0],
        ['濒死副官',({hen})=>hen.dying=.1],['未登场雏鸡',({chick})=>chick.spawn=.1],
        ['仍活着的雏鸡',({chick})=>chick.hp=5],
        ['副官不在屏幕',({hen})=>hen.x=4269],['雏鸡不在屏幕',({chick})=>chick.x=5551],
        ['超出目击范围',({hen,chick})=>{hen.x=4300;chick.x=5021}]
      ]){
        const pair=setup();pair.chick.hp=0;change(pair);recordDefeat(pair.chick,1)
        check(!pair.hen.bloodRage,name+'不触发')
      }
      let {hen,chick}=setup();hen.x=4300;chick.x=5020;kill(chick)
      check(hen.bloodRage===5,'720px边界可目击')
      ;({hen,chick}=setup());kill(chick);enemyTick(2)
      const second={...chick,hp:1,defeatShown:false,x:hen.x+50,spawn:0}
      enemies.push(second);kill(second)
      check(hen.bloodRage===5&&hen.speed===176,'新雏鸡倒下只刷新到5秒，不叠加倍率')
      for(const method of ['hexDamage','hexAuto']){
        ;({hen,chick}=setup());chick.hp=1
        if(method==='hexDamage')hexDamage(chick,99)
        else hexAuto()
        check(hen.bloodRage===5&&!enemies.includes(chick),'海克斯击败同样触发 '+method)
      }
      for(const hz of [30,60,120]){
        // Compare actual travelled distance with every other clock left unchanged.
        const distances=[]
        for(const rage of [0,5]){
          ;({hen,chick}=setup());enemies=[hen];hen.bloodRage=rage;hero.x=5500
          const x=hen.x;advance(.5,hz);distances.push(hen.x-x)
        }
        check(abs(distances[1]-2*distances[0])<.001,'移速恰好2倍 '+hz+'Hz')
        for(const rage of [false,true]){
          ;({hen,chick}=setup());enemies=[hen];hen.delay=0;hen.bloodRage=rage?5:0
          const hits=[]
          for(let i=0;i<hz*3;i++){
            hero.x=hen.x+60;hero.inv=999
            const prep=hen.prep;enemyTick(1/hz)
            if(prep>0&&!hen.prep)hits.push(i/hz)
          }
          const period=(hen.wind+hen.rest)/(rage?2:1)
          check(hits.length>=3&&hits.slice(1).every((t,i)=>abs(t-hits[i]-period)<2/hz+.001),'实际出剑周期 '+[hz,rage])
        }
        ;({hen,chick}=setup());kill(chick);enemies=[hen];hen.stun=99
        advance(4.9,hz);check(hen.bloodRage>0&&hen.bloodRage<.11,'硬直中持续计时 '+hz)
        advance(.1,hz);check(hen.bloodRage<1e-8,'5秒恢复 '+hz)
        hen.stun=0;hero.x=5500;const x=hen.x;enemyTick(.1)
        check(abs(hen.x-x-17.6)<.001&&hen.speed===176,'到时恢复基础速度 '+hz)
      }
      ;({hen,chick}=setup());kill(chick);hen.bloodRage=.025;hero.x=5500
      const x=hen.x;enemyTick(.1)
      check(abs(hen.x-x-176*.125)<.001&&hen.bloodRage===0,'到期帧只加速剩余时间')
      for(const rage of [0,5])for(const critical of [false,true]){
        ;({hen,chick}=setup());enemies=[hen];hen.bloodRage=rage
        hero.x=hen.x+70;hero.inv=0;hen.dir=1;hen.prep=.01;hen.critical=critical
        enemyTick(.02)
        check(hero.hp===1000-(critical?18:12),'普攻/暴击伤害不增加 '+[rage,critical])
        const hp=hero.hp;hero.inv=0;enemyTick(.03)
        check(hero.hp===hp,'一次出剑不重复结算 '+[rage,critical])
      }
      for(const [height,inv] of [[-150,0],[0,2]]){
        ;({hen,chick}=setup());enemies=[hen];hen.bloodRage=5;hen.prep=.01
        hero.x=hen.x+70;hero.y=hen.y+height;hero.inv=inv;enemyTick(.02)
        check(hero.hp===1000,'血怒保留跳跃/无敌判定 '+[height,inv])
      }
      // Rain uses the same accelerated attack clock; falling blades keep their speed and damage.
      ;({hen,chick}=setup());enemies=[hen];hen.bloodRage=5;hen.rainDelay=0;hero.x=hen.x+200
      enemyTick(0);const lane=hen.rain.x
      advance(.2);check(hen.rain&&!shots.length,'血怒剑气雨前摇仍有预警')
      hero.x=hen.x+450;enemyTick(.011)
      check(!hen.rain&&shots.length===5&&shots.every(s=>s.d===20&&s.vy===800),'0.21秒释放，数量/伤害/弹速不变')
      check(shots.map(s=>s.x).join()===[-136,-68,0,68,136].map(d=>lane+d).join(),'剑气雨锁定原落点')
      const shared=shots[0].hit
      check(shots.every(s=>s.hit===shared),'五剑仍共享一次命中集合')
      hen.delay=99;advance(2.4)
      check(hen.rain||hen.rainDelay<1e-8,'剑气雨冷却缩短为2.4秒')
      enemyTick(1/120);check(hen.rain,'冷却后实际再次举剑')
      ;({hen,chick}=setup());kill(chick);enemies=[hen];hen.rainDelay=0
      enemyTick(0);hen.stun=.3;enemyTick(.01)
      check(!hen.rain&&!shots.length&&hen.stun>.28,'血怒不缩短硬直，仍可打断剑气雨')
      for(const pause of ['pause','hex','training','freeze']){
        ;({hen,chick}=setup());kill(chick)
        const paused=Training.paused
        try{
          if(pause==='pause')mode='pause'
          if(pause==='hex')hexPaused=true
          if(pause==='training')Training.paused=()=>true
          if(pause==='freeze')freeze=1
          step(.5);check(hen.bloodRage===5,'暂停血怒时钟 '+pause)
        }finally{Training.paused=paused;hexPaused=false}
      }
      ;({hen,chick}=setup());kill(chick);enemies=[hen];hen.stun=99
      field=6;advance(1,120,true)
      check(abs(hen.bloodRage-4)<1e-8,'冷面力场不改变持续秒数')
      enemyTick(.2,1)
      check(abs(hen.bloodRage-3)<1e-8,'旧角色力场减速不延长血怒')
      hen.hp=0;recordDefeat(hen,1);check(hen.bloodRage===0,'副官死亡清理血怒')
      reset();enter(3);check(enemies.every(e=>!e.bloodRage),'重战清理血怒')
      startBoss();check(enemies.length===0&&!boss.bloodRage,'进入首领不带血怒')
      return {checks,duration:5,speed:[176,352],meleeCycle:[1.05,.525],rainWind:[.42,.21],rainCooldown:[4.8,2.4]}
    }finally{Math.random=random;maybeDropHex=drop;reset()}
  })
  console.log('Lieutenant blood rage:',JSON.stringify(result))
  return result
}

// Optional visual/package check, after build: node levels/upside-down-street/check-hen-rage.mjs
if(process.argv[1]?.endsWith('/check-hen-rage.mjs')){
  const {chromium}=await import('playwright-core')
  const {createServer}=await import('node:http')
  const {readFileSync,readdirSync,mkdirSync,writeFileSync}=await import('node:fs')
  const {pathToFileURL}=await import('node:url')
  const {enter}=await import('../../qa/scene.mjs')
  const {offlineFile,webDir}=await import('../../platform/output.mjs')
  const {default:assert}=await import('node:assert/strict')
  const out='output/boss-review',files=new Set(readdirSync(webDir))
  mkdirSync(out,{recursive:true})
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname,name=path.startsWith('/toy/sub/')?path.slice(9):''
    if(!files.has(name)){res.writeHead(404).end();return}
    res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
    res.end(readFileSync(webDir+'/'+name))
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const browser=await chromium.launch({channel:'chrome'})
  try{
    for(const online of [false,true]){
      const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
      await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
      const url=online?'http://127.0.0.1:'+server.address().port+'/toy/sub/index.html':pathToFileURL(offlineFile).href
      const game=await enter(page,url+'?practice=1')
      const png=await game.evaluate(online=>{
        reset();enter(3);started=true;cam=4270;clock=1
        enemies=enemies.filter(e=>e.type===3||e.type===4)
        enemies.forEach(e=>{e.spawn=0;e.delay=e.rainDelay=99})
        const hen=enemies.find(e=>e.type===4),chick=enemies.find(e=>e.type===3)
        hen.x=4750;hen.dir=-1;chick.x=5000;chick.lovePhase='rest';chick.loveTime=99
        hero.x=4500;hero.y=535;frame()
        const sheet=document.createElement('canvas');sheet.width=1600;sheet.height=450
        const g=sheet.getContext('2d');g.fillStyle='#17112a';g.fillRect(0,0,1600,450)
        const capture=(index,title)=>{
          g.font='bold 22px sans-serif';g.fillStyle='#ffedc9';g.fillText(title,index*400+18,35)
          g.drawImage(canvas,hen.x-cam-225,190,450,380,index*400,65,400,338)
        }
        capture(0,'原常态')
        chick.hp=1;hero.x=4960;hero.dir=1
        action('hit',8,.2,0,60,25);strike(hero.act)
        if(hen.bloodRage!==5||!art.hen.complete)throw Error('rage fixture or atlas not ready')
        hero.x=4500;hero.act=null;freeze=shake=0;fx=[];deaths=[];frame()
        capture(1,'血怒 · 待战 / 红焰 / 倒计时')
        hen.swing=.15;frame();capture(2,'血怒 · 刺击 / 双重剑影')
        hen.swing=0;hen.rain={t:.14,x:hero.x};frame();capture(3,'血怒 · 举剑 / 剑气雨')
        hen.rain=null
        g.font='18px sans-serif';g.fillStyle='#c7bedb'
        g.fillText('实际游戏渲染：专用血怒三态 + 动态红焰、剑影及倒计时；身体按比例绘制，脚点贴地。',20,420)
        // Sandboxed HTTP images taint Canvas exports; page screenshots still
        // verify the actual Toy rendering without weakening its sandbox.
        return online?null:sheet.toDataURL('image/png').split(',')[1]
      },online)
      if(!online)writeFileSync(out+'/血怒姿态对照.png',Buffer.from(png,'base64'))
      for(const [name,width,height] of [['desktop',1280,720],['landscape',844,390],['portrait',390,844]]){
        await page.setViewportSize({width,height})
        for(const dir of [-1,1])for(const pose of ['idle','attack','rain']){
          await game.evaluate(({dir,pose})=>{
            const hen=enemies.find(e=>e.type===4)
            Object.assign(hen,{dir,swing:pose==='attack'?.15:0,rain:pose==='rain'?{t:.14,x:hero.x}:null})
            const f=monsterFrames['hen-rage-'+pose],seen=[],draw=c.drawImage
            c.drawImage=function(img,...args){
              if(img===art.hen)seen.push(args.slice(0,4).join())
              return draw.call(this,img,...args)
            }
            try{resize();frame()}finally{c.drawImage=draw}
            if(!seen.includes(f.rect.join()))throw Error('rage sprite not actually drawn: '+pose)
          },{dir,pose})
          await page.screenshot({path:out+'/hen-'+(online?'toy':'offline')+'-'+name+'-'+dir+'-'+pose+'.png'})
        }
      }
      assert.deepEqual(errors,[])
      console.log('Blood rage '+(online?'Toy subdirectory':'offline')+': actual trigger, all 3 new sprites drawn, two facings, desktop/landscape/portrait render OK')
      await page.close()
    }
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
}
