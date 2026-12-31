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
      for(const [phase,base,next] of [['aim',.6,'dive'],['rest',1.25,'stalk'],['stalk',.65,'kick'],
        ['charge',.98,'beam'],['recover',.95,'fly'],['lock',.55,'burst']]){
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
      for(const [phase,starts,duration] of [['peck',[.4,.82],.18],['kick',[.55],.38]]){
        setup(phase,rate)
        const original=damage,hits=[]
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
        check(hits.every(h=>h.d===Difficulty.hit(phase==='peck'?9:15)),phase+' damage unchanged')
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
    for(const rate of [1,1.4])for(const dir of [-1,1])for(const phase of ['fly','aim','dive','peck','kick','sweep','needles','charge','lock','rest','recover']){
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
    }
    reset(true)
    return {checks,spans}
  })
  console.log('Boss tempo and cues:',JSON.stringify(result))
  return result
}
