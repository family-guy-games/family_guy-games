import assert from 'node:assert/strict'

// Exercise the packed game's real AI, gravity and combat, at three frame rates.
export async function checkNavigation(game){
  const result=await game.evaluate(()=>{
    let checks=0
    const check=(v,label)=>{if(!v)throw Error('平台追击: '+label);checks++}
    const random=Math.random
    Math.random=()=>.99
    const types=[0,1,2,4,berryType]
    function one(type,zone=2){
      reset();enter(zone);started=true
      const floor=roads[zone][2]
      const e={...enemies[0],...enemyStats(type,1),type,x:3210,y:floor,floor,
        spawn:0,flight:null,flightDelay:0,rain:null,rainDelay:99,volley:null,
        delay:0,prep:0,swing:0,stun:0,vy:0,push:0,dying:0,bloodRage:0,
        form:0,tile:12,throwTile:12}
      enemies=[e];shots=[];fx=[];fruit=[]
      Object.assign(hero,{x:3540,y:368,hp:1000,maxHp:1000,inv:0})
      return e
    }
    function land(e,hz=120){
      for(let i=0;i<hz*3&&e.flight?.phase!=='land';i++)enemyTick(1/hz)
      return e.flight?.phase==='land'&&e.y===e.floor&&e.vy===0
    }
    function takeoff(e){
      for(let i=0;i<120&&e.flight?.phase!=='air';i++)enemyTick(1/120)
      check(e.flight?.phase==='air','蓄势后实际离地 '+e.type)
    }
    try{
      for(const hz of [30,60,120])for(const type of types){
        // Every authored ledge, both approach directions and directly below.
        for(let zone=0;zone<roads.length;zone++)for(const [left,top,width] of roads[zone][3]){
          for(const offset of [-360,0,360]){
            const e=one(type,zone),x=left+width/2
            e.x=clamp(x+offset,roads[zone][0]+70,roads[zone][1]-70)
            hero.x=x;hero.y=top
            enemyTick(0)
            check(e.flight?.kind==='move','起跳 '+[hz,type,zone,left,offset])
            check(land(e,hz)&&e.floor===top&&abs(e.x-x)<8,'登台落稳 '+[hz,type,zone,left,offset])
            check(hero.hp===1000&&!shots.length&&!e.prep&&!e.swing,'移动跳跃没有附带攻击 '+[hz,type,zone,left,offset])
          }
        }
        // Drop through a one-way platform to a player directly underneath.
        let e=one(type);Object.assign(e,{x:3540,y:368,floor:368});hero.y=555
        enemyTick(0)
        check(e.flight?.kind==='move'&&land(e,hz)&&e.y===555&&hero.hp===1000,'正下方下台 '+[hz,type])
        for(let i=0;i<hz;i++)enemyTick(1/hz)
        check(!e.flight&&e.flightDelay>0,'落地恢复及跳跃冷却 '+[hz,type])

        e=one(type);enemyTick(0)
        const target=[e.flight.x,e.flight.y]
        hero.x=3025;hero.y=390
        check(land(e,hz)&&e.y===target[1]&&abs(e.x-target[0])<8,'空中不追踪新目标 '+[hz,type])

        e=one(type);e.x=2800
        for(let i=0;i<hz*8&&!e.flight;i++)enemyTick(1/hz)
        check(e.flight?.kind==='move'&&land(e,hz)&&e.y===368,'远处走近后能登台 '+[hz,type])
      }
      for(const type of types){
        let e=one(type);e.x=3540-520
        enemyTick(0);check(!e.flight,'水平520边界 '+type)
        e=one(type,0);e.x=1130;hero.x=1450;hero.y=366
        enemyTick(0);check(!e.flight,'不跨路段 '+type)
        for(const state of ['spawn','stun','prep','swing','flightDelay']){
          e=one(type);e[state]=.3;enemyTick(.01)
          check(!e.flight,'未就绪不跳 '+[type,state])
        }
        e=one(type);e.y-=20;e.vy=-100;enemyTick(.01)
        check(!e.flight,'浮空不能二次起跳 '+type)
        e=one(type);Object.assign(e,{x:3421,y:368,floor:368,flightDelay:99,delay:99})
        hero.x=2750;hero.y=555
        for(let i=0;i<120;i++)enemyTick(1/120)
        check(e.x<3420&&e.y===555&&e.floor===555,'走出台边正常下落 '+type)

        e=one(type);enemyTick(0);e.stun=.2;enemyTick(.01)
        check(!e.flight&&e.y===e.floor&&e.flightDelay>0,'硬直取消起跳 '+type)
        e=one(type);enemyTick(0)
        takeoff(e)
        for(let i=0;i<20;i++)enemyTick(1/120)
        hero.x=e.x-20;hero.y=e.y;hero.dir=1
        const hp=e.hp
        action('hit',8,.2,0,122,25);strike(hero.act)
        const hitHp=e.hp;strike(hero.act)
        check(hitHp<hp&&e.hp===hitHp,'跳跃可受击且命中去重 '+type)
        enemyTick(0)
        check(e.flight.cancelled,'空中受击停止追击 '+type)
        check(land(e)&&hero.hp===1000,'受击后正常落地且无砸地伤害 '+type)
        if(type!==berryType){
          e=one(type);enemyTick(0)
          takeoff(e)
          e.hp=1;hero.x=e.x-20;hero.y=e.y;hero.dir=1
          action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
          check(!e.flight&&!enemies.length&&kills===1,'空中击败只结算一次并清理跳跃 '+type)
        }

        e=one(type);enemyTick(0)
        const state=()=>JSON.stringify([e.x,e.y,e.vy,e.flight,e.flightDelay])
        const before=state();mode='pause';step(.5)
        check(before===state(),'暂停冻结 '+type)
        mode='play';hexPaused=true;step(.5);hexPaused=false
        check(before===state(),'选卡冻结 '+type)
        // The existing field adapter passes scaled enemy time and real time.
        enemyTick(.02,.1)
        check(abs(e.flight.t-(enemyTakeoff-.02))<.0001,'旧角色力场减速 '+type)
        reset();check(enemies.every(e=>!e.flight&&e.flightDelay===1.2),'重开清理跳跃 '+type)
      }
      // Special attacks complete before navigation starts; rage keeps gravity unchanged.
      let e=one(4);e.rain={t:.01,x:hero.x,y:hero.y}
      enemyTick(.02)
      check(!e.flight&&!e.rain&&shots.length===5,'剑气雨出手不被跳跃吞掉')
      e=one(berryType);e.volley={left:3,t:.01,tile:12,d:e.power,hit:new Set()}
      enemyTick(.02)
      check(!e.flight&&e.volley.left===2&&shots.length===1,'四连发不被跳跃吞掉')
      for(const variant of ['weak','rage','sick']){
        e=one(variant==='weak'?1:variant==='rage'?4:berryType)
        if(variant==='weak')e.hp=1
        if(variant==='rage')e.bloodRage=5
        if(variant==='sick')e.form=1
        enemyTick(0)
        check(e.flight?.kind==='move'&&land(e)&&e.y===368,'特殊状态也能登台 '+variant)
      }
      // Dying mid-jump falls, bursts once, and cannot leave a stale flight behind.
      e=one(berryType);enemyTick(0)
      takeoff(e)
      for(let i=0;i<25;i++)enemyTick(1/120)
      e.hp=0;settleJunmanEnemy(e,1,false)
      hero.inv=999;enemyTick(.01)
      check(e.dying>0&&!e.flight&&kills===0,'空中濒死取消跳跃并延迟结算')
      for(let i=0;i<240;i++)enemyTick(1/120)
      check(kills===1&&!enemies.length&&e.y===e.floor,'落地后爆浆只结算一次')
      for(const type of [0,1,4,berryType]){
        e=one(type);hero.y=e.y;hero.x=e.x+300;enemyTick(0)
        check(!e.flight,'同层不借用大力螂砸地 '+type)
      }
      return checks
    }finally{Math.random=random;reset()}
  })
  assert(result>900)
  console.log('Platform navigation: '+result+' checks OK')
}
