// Actual packed state machine at three update rates; also used by qa/check.mjs.
export async function checkBossTempo(game){
  const result=await game.evaluate(()=>{
    let checks=0
    const check=(ok,label)=>{if(!ok)throw Error('Boss tempo: '+label);checks++}
    function setup(phase,rate=1){
      reset(true);started=true;freeze=0
      Object.assign(boss,{phase,rate,rage:rate>1,speed:rate>1?1.35:1,dig:rate,
        x:cam+1000,y:arenaY,dir:-1,sx:cam+1000,tx:cam+300,lx:cam+500,lane:cam+500,cut:1})
      Object.assign(hero,{x:cam+100,y:arenaY,hp:1000,maxHp:1000,inv:999})
    }
    const spans=[]
    for(const hz of [30,60,120])for(const rate of [1,1.4]){
      for(const [phase,base,next] of [['aim',.42,'dive'],['rest',1.25,'stalk'],
        ['charge',.68,'beam'],['recover',.12,'stalk'],['lock',.4,'burst']]){
        setup(phase,rate)
        let n=0
        while(boss.phase===phase&&n<hz*3){tickBoss(1/hz);n++}
        check(boss.phase===next,phase+' transitions at '+hz+'/'+rate)
        check(abs(n/hz-base/rate)<=1/hz+1e-7,phase+' scales exactly once at '+hz+'/'+rate)
        spans.push({hz,rate,phase,seconds:n/hz})
      }
      setup('fly',rate)
      const drops=[]
      for(let n=1;n<hz*6&&boss.phase==='fly';n++){
        tickBoss(1/hz)
        if(boss.bombs.some(egg=>egg.age===0))drops.push(n/hz)
      }
      check(drops.length===3&&boss.phase==='aim','three bombs then aim '+hz+'/'+rate)
      check(drops.slice(1).every((t,i)=>abs(t-drops[i]-.72/rate)<1/hz+1e-7),'bomb interval '+hz+'/'+rate)
      for(const [phase,starts,duration] of [['peck',[.4,.82],.18],['kick',[0],.38]]){
        setup(phase,rate)
        const original=damage,hits=[],startX=boss.x
        let n=0
        damage=(d,...args)=>{hits.push({t:n/hz,d});return original(d,...args)}
        try{
          while(boss.phase===phase&&n<hz*3){
            hero.x=boss.x+boss.dir*80
            n++;tickBoss(1/hz)
          }
        }finally{damage=original}
        for(const wind of starts){
          const window=hits.filter(h=>h.t>=wind/rate-1e-7&&h.t<(wind+duration)/rate+1e-7)
          check(window.length>0&&abs(window[0].t-wind/rate)<=1/hz+1e-7,phase+' keeps hit window '+wind+'/'+hz+'/'+rate)
        }
        check(hits.every(h=>starts.some(w=>h.t>=w/rate-1e-7&&h.t<(w+duration)/rate+1e-7)),phase+' no early/late hit '+hz+'/'+rate)
        check(hits.every(h=>h.d===Difficulty.hit(9)*(phase==='kick'?2:1)),phase+' basic / critical damage')
        if(phase==='kick')check(boss.x===startX,'critical kick stays planted '+hz+'/'+rate)
      }
      setup('sweep',rate)
      const wavesAt=[]
      let count=0
      for(let n=1;n<hz*5&&boss.phase==='sweep';n++){
        tickBoss(1/hz)
        if(boss.phase==='sweep'&&waves().length>count){count=waves().length;wavesAt.push(n/hz)}
      }
      check(wavesAt.length===(rate===1?1:2),'sweep wave count '+hz+'/'+rate)
      check(wavesAt.every((t,i)=>abs(t-[.72,1.92][i]/rate)<=1/hz+1e-7),'sweep launches '+hz+'/'+rate)
      setup('needles',rate)
      let falling=0
      for(let n=1;n<hz*3&&boss.phase==='needles';n++){
        tickBoss(1/hz)
        if(!falling&&boss.t>=.88)falling=n/hz
      }
      check(abs(falling-.88/rate)<=1/hz+1e-7&&boss.phase==='stalk','needle release and recovery '+hz+'/'+rate)
    }
    // Observe rendered calls in every warned phase, including both facings.
    // The same shared ring is retained: removing it would affect ordinary mobs.
    for(const rate of [1,1.4])for(const dir of [-1,1])for(const phase of ['fly','aim','dive','peck','kick','sweep','needles','charge','lock','rest','recover','wind']){
      setup(phase,rate);boss.dir=dir;boss.t=.1
      if(phase==='fly')boss.bombs=[{x:cam+400,from:boss.x,y:310,age:.8}]
      const drawn=[],oldText=text,oldArrow=chevron,oldDash=c.setLineDash,oldRing=targetRing
      let arrows=0,dashes=0,rings=0
      text=(...args)=>{drawn.push(args);return oldText(...args)}
      chevron=(...args)=>{arrows++;return oldArrow(...args)}
      c.setLineDash=function(value){if(value.length)dashes++;return oldDash.call(this,value)}
      targetRing=(...args)=>{rings++;return oldRing(...args)}
      try{drawBoss();bossStatus()}
      finally{text=oldText;chevron=oldArrow;c.setLineDash=oldDash;targetRing=oldRing}
      check(!arrows&&!dashes&&!drawn.some(a=>a[0]==='!'),'removed overlays '+phase+'/'+rate+'/'+dir)
      check(!drawn.some(a=>a[2]===123),'removed H1/H2 '+phase)
      check(drawn.some(a=>a[0]==='抖动的凶鸡'),'health HUD retained')
      if(['fly','aim','dive','sweep','needles','lock'].includes(phase))check(rings>0,'range ring retained '+phase)
      if(['peck','kick'].includes(phase)){
        const oldRect=rect,oldPoly=poly;let strips=0
        rect=(...args)=>{strips++;return oldRect(...args)}
        poly=(...args)=>{strips++;return oldPoly(...args)}
        try{hairStrike(boss)}finally{rect=oldRect;poly=oldPoly}
        check(!strips,'ordinary attacks have no ground charge strip '+phase)
      }
    }
    reset(true)
    return {checks,spans}
  })
  console.log('Boss tempo and cues:',JSON.stringify(result))
  await checkBossDecisions(game)
  return result
}

async function checkBossDecisions(game){
  const result=await game.evaluate(()=>{
    let checks=0
    const check=(ok,label)=>{if(!ok)throw Error('Boss decisions: '+label);checks++}
    const random=Math.random
    function setup(rate=1){
      reset(true);started=true;freeze=0
      Object.assign(boss,{phase:'stalk',x:cam+640,dir:-1,rate,rage:rate>1,speed:rate>1?1.35:1,defense:0})
      boss.specialBag=roosterPool()
      Object.assign(hero,{x:boss.x-100,y:arenaY,dir:1,hp:1000,maxHp:1000,inv:999})
    }
    const tick=(seconds,hz=120)=>{for(let n=0;n<Math.round(seconds*hz);n++)tickBoss(1/hz)}
    const hit=amount=>{action('hit',8,.2,0,122,amount);strike(hero.act);freeze=0}
    const seed=n=>{Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
    try{
      for(const hz of [30,60,120])for(const rate of [1,1.4]){
        // Enter dizziness through a real dive. A counter earned during the punish
        // window must wait; stars and vulnerability persist until the full timeout.
        setup(rate)
        Object.assign(boss,{phase:'dive',sx:cam+900,tx:cam+640,y:310})
        for(let n=0;n<hz&&boss.phase==='dive';n++)tickBoss(1/hz)
        check(boss.phase==='rest'&&boss.y===arenaY,'dive lands into dizziness '+hz+'/'+rate)
        hero.x=boss.x-80
        const dizzyHp=boss.hp;hit(80)
        check(boss.hp===dizzyHp-80&&boss.windPending&&!airborne(),'dizzy boss takes damage and queues wind')
        hero.act=null;hero.inv=0
        const position=[boss.x,boss.y],playerHp=hero.hp
        let frames=0,stars=0
        const oldStar=star
        star=(...args)=>{if(args[2]===14&&args[3]===5)stars++;return oldStar(...args)}
        try{
          while(boss.phase==='rest'&&frames<hz*2){
            drawBoss();tickBoss(1/hz);frames++
          }
        }finally{star=oldStar}
        check(abs(frames/hz-1.25/rate)<=1/hz+1e-7,'full dizziness despite queued wind '+hz+'/'+rate)
        check(stars===frames*3,'three stars drawn throughout dizziness')
        check(boss.phase==='stalk'&&boss.windPending&&boss.basicTime===0,'dizziness preserves counter and filler budget')
        check(boss.x===position[0]&&boss.y===position[1]&&hero.hp===playerHp,'dizziness stays still and does not attack')
        tickBoss(1/hz)
        check(boss.phase==='wind'&&!boss.windPending,'queued wind starts after dizziness')
        setup(rate);boss.phase='rest';tick(.3,hz);activate('pause')
        const dizzyTime=boss.t
        for(let n=0;n<hz;n++)step(1/hz)
        check(boss.phase==='rest'&&boss.t===dizzyTime,'pause holds dizziness')
        activate('accept')
        boss.hp=1;hit(80)
        check(boss.phase==='burrow'&&boss.finale===(rate>1)&&kills===0,'empty bar interrupts dizziness without awarding a kill')
        for(const roll of [.249999,.25,.99]){
          setup(rate);Math.random=()=>roll;tickBoss(1/hz)
          check(boss.phase===(roll<.25?'kick':'peck'),'critical boundary '+roll+'/'+hz+'/'+rate)
        }
        setup(rate);boss.phase='kick';hero.inv=0
        const x=boss.x,hp=hero.hp
        tickBoss(1/hz)
        check(hero.hp===hp-14&&boss.x===x,'immediate stationary critical '+hz+'/'+rate)
        hero.inv=0;tick(.2,hz)
        check(hero.hp===hp-14,'critical hits once even if immunity expires')
        setup(rate);boss.phase='kick';hero.x=boss.x-250;hero.inv=0;tick(.38/rate,hz)
        check(hero.hp===1000&&boss.x===cam+640,'kick cannot reach distant player')
        setup(rate);boss.phase='kick';hero.x=boss.x+100;hero.inv=0;tick(.38/rate,hz)
        check(hero.hp===1000,'kick cannot hit behind')
        setup(rate);boss.phase='kick';hero.y=arenaY-160;hero.inv=0;tick(.38/rate,hz)
        check(hero.hp===1000,'jump clears kick')
        setup(rate);boss.phase='peck';hero.inv=0
        let hits=0,last=hero.hp
        for(let n=0;n<hz*1.1/rate;n++){
          hero.x=boss.x-100;hero.inv=0;tickBoss(1/hz)
          if(hero.hp<last){hits++;last=hero.hp}
        }
        check(hits===2&&hero.hp===986,'two independently deduplicated pecks')
        for(const dir of [-1,1]){
          setup(rate);boss.phase='wind';boss.dir=dir;hero.x=boss.x+dir*170;hero.inv=0
          const x=hero.x
          for(let n=0;n<hz*.65/rate;n++){
            // Full physics integration, including actual knockback and floor collision.
            step(1/hz)
          }
          check(hero.hp===1000&&hero.x*dir>x*dir+80,'wind pushes without damage '+dir+'/'+hz+'/'+rate)
          check(boss.y<arenaY,'wind jumps before landing')
          tick(1,hz);check(boss.y===arenaY,'wind returns to floor')
        }
      }
      const sequences=[]
      for(const rate of [1,1.4])for(const initialSeed of [7,1984,9001]){
        setup(rate);seed(initialSeed);boss.phase='intro'
        const pool=roosterPool(),moves=[],basics=new Set();let previous=''
        for(let n=0;n<120*150&&moves.length<pool.length*3;n++){
          hero.x=boss.x-boss.dir*-100;hero.inv=999
          tickBoss(1/120)
          if(boss.phase!==previous){
            previous=boss.phase
            if(pool.includes(previous))moves.push(previous)
            if(['peck','kick'].includes(previous))basics.add(previous)
          }
        }
        check(moves.length===pool.length*3,'three cycles finish')
        for(let i=0;i<moves.length;i+=pool.length)check(new Set(moves.slice(i,i+pool.length)).size===pool.length,'complete bag before repeating')
        check(moves.every((k,i)=>!i||moves[i-1]!==k),'no consecutive special repeats')
        check(basics.has('peck')&&basics.has('kick'),'both basics fill skill gaps')
        sequences.push({rate,seed:initialSeed,moves})
      }
      check(new Set(sequences.filter(s=>s.rate===1).map(s=>s.moves.join())).size>1,'order varies across seeds')
      setup();const healthy=roosterGap();boss.hp=boss.observedHp=110
      const low=roosterGap();boss.combatTime=2;boss.damageLog=[{at:2,amount:150}]
      const pressured=roosterGap()
      check(healthy>low&&low>pressured&&pressured===.35,'health and damage rate shorten gaps')
      // Observe actual transitions, not only the budget helper.
      const gaps=[]
      for(const hp of [440,110]){
        setup();Math.random=()=>.99;boss.hp=boss.observedHp=hp;boss.x=cam+1100;hero.x=cam+40
        let n=0;while(boss.phase==='stalk'&&n<600){tickBoss(1/120);n++}
        gaps.push(n/120);check(roosterPool().includes(boss.phase),'far chase ends in a special')
      }
      check(gaps[1]<gaps[0],'low health actually shortens filler')
      setup();hit(22);strike(hero.act)
      check(boss.damageLog.reduce((n,h)=>n+h.amount,0)===22,'duplicate attack is not pressure')
      hit(22);check(!boss.windPending,'below pressure threshold')
      hit(22);check(boss.windPending,'two-second damage threshold')
      boss.stun=.3;tick(.2);check(boss.phase==='stalk'&&boss.windPending,'stun is not cancelled by wind')
      tick(.2);check(boss.phase==='wind'&&boss.windCooldown>6,'wind starts after stun')
      tick(1);check(boss.phase!=='wind','wind terminates')
      hero.x=boss.x-80;boss.phase='stalk';hit(80)
      check(!boss.windPending,'cooldown prevents repeated counter')
      setup();hit(44);boss.combatTime=2.01;hit(22)
      check(!boss.windPending,'old damage expires from pressure window')
      setup();boss.phase='charge';hit(80);tickBoss(.01)
      check(boss.phase==='charge'&&boss.windPending,'special finishes before queued counter')
      tick(1.5);check(boss.phase==='wind','queued counter follows special')
      for(const kind of ['behind','far','high','immune']){
        setup();boss.phase='wind';hero.inv=kind==='immune'?1:0
        hero.x=boss.x+(kind==='behind'?100:kind==='far'?-600:-170)
        if(kind==='high')hero.y=arenaY-300
        tick(.8);check(!hero.stun&&hero.hp===1000,'wind dodge: '+kind)
      }
      setup();hit(80);tickBoss(.01);activate('pause')
      const state=JSON.stringify([boss.t,boss.combatTime,boss.windCooldown,boss.damageLog])
      for(let n=0;n<120;n++)step(1/120)
      check(state===JSON.stringify([boss.t,boss.combatTime,boss.windCooldown,boss.damageLog]),'pause freezes AI and reaction clocks')
      activate('accept');reset(true)
      check(!boss.windPending&&!boss.windCooldown&&!boss.damageLog.length&&boss.specialBag.length===3&&!boss.gust,'rematch resets AI')
      setup();hit(80);boss.hp=1;hit(80)
      check(boss.phase==='burrow'&&!boss.windPending&&!boss.gust&&kills===0,'empty first bar overrides counter')
      tick(4);check(boss.rage&&boss.phase==='needles'&&boss.specialBag.length===3,'second phase opens with needles then fresh bag')
      setup(1.4);boss.hp=1;hit(80)
      check(boss.phase==='burrow'&&boss.finale&&boss.hp===0&&!boss.windPending,'lethal hit never waits for skill coverage')
      return {checks,gaps,sequences}
    }finally{Math.random=random;reset(true)}
  })
  console.log('Boss adaptive combat:',JSON.stringify(result))
}
