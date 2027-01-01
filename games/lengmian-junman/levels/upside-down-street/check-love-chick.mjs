import assert from 'node:assert/strict'

export async function checkLoveChick(frame){
  const result=await frame.evaluate(()=>{
    const check=(v,name)=>{if(!v)throw Error('纯爱雏鸡: '+name)}
    const random=Math.random;Math.random=()=>.99
    const fixture=()=>{
      reset();enter(1);started=true;hero.x=1750;hero.y=hero.floor=roads[1][2]
      enemies.forEach(e=>{e.spawn=0;e.delay=99;if(e.type!==3)e.stun=99})
      const flag=enemies.find(e=>e.type===3)
      flag.lovePhase='rest';flag.loveTime=.01
      return flag
    }
    const advance=(t,hz=120)=>{for(let n=0;n<Math.round(t*hz);n++)enemyTick(1/hz)}
    let f=fixture(),friend=enemies[0]
    friend.x=f.x-700
    enemyTick(.02)
    check(loveWaving(f)&&enemies.every(e=>e.buff),'摇旗覆盖全部已登场存活怪物，包括自己及远处同伴')
    friend.spawn=.2;refreshLoveBuffs();check(!friend.buff,'未登场小怪不获得鼓舞')
    friend.spawn=0;friend.hp=0;friend.dying=1;refreshLoveBuffs();check(!friend.buff,'濒死小怪不获得鼓舞')
    friend.hp=friend.max;friend.dying=0
    const dir=f.dir;hero.x=f.x+100
    advance(.74)
    check(f.lovePhase==='rush'&&f.dir===dir&&enemies.every(e=>!e.buff),'起冲帧撤销鼓舞且方向锁定')
    hero.x=f.x-180;hero.inv=0;const hp=hero.hp
    advance(.4)
    check(hero.hp===hp-f.power&&hero.knock<0&&hero.stun>0,'冲锋伤害与击退')
    hero.x=f.x;hero.inv=0;const after=hero.hp
    advance(.1);check(hero.hp===after,'一次冲锋只结算一次命中')
    advance(.5);check(f.lovePhase==='rest'&&!loveWaving(f),'收招阶段没有加成')
    advance(1);check(loveWaving(f),'收招后再次摇旗')
    for(const hz of [30,60,120]){
      f=fixture();hero.x=f.x-200;enemyTick(.02);advance(.74,hz)
      const hp=hero.hp;hero.y=f.y-120
      advance(.6,hz);check(hero.hp===hp,'跳跃躲避 '+hz+'Hz')
      f=fixture();hero.x=f.x-200;hero.inv=999;enemyTick(.02);advance(2,hz)
      check(hero.hp===hero.maxHp,'无敌躲避 '+hz+'Hz')
    }
    for(const hz of [30,60,120])for(const dir of [-1,1]){
      f=fixture();enemies=[f]
      const [left,top,width]=roads[1][3][1]
      hero.x=left+width/2;hero.y=top;hero.inv=0
      f.x=hero.x-dir*120
      enemyTick(.02)
      const end=f.rushEnd,hp=hero.hp
      check(loveWaving(f)&&f.dir===dir,'玩家在台上仍摇旗蓄力 '+[hz,dir])
      advance(.74,hz)
      check(f.lovePhase==='rush'&&!f.buff&&!f.flight,'台上目标不取消冲锋且停旗撤销增益 '+[hz,dir])
      advance(.8,hz)
      check(f.lovePhase==='rest'&&abs(f.x-end)<.01&&f.y===roads[1][2]&&hero.hp===hp,
        '沿地面冲过台下、台上不受伤、到终点收招 '+[hz,dir])
    }
    f=fixture();enemyTick(.02);f.loveTime=.3
    mode='pause';const before=[f.x,f.loveTime,hero.hp];step(.5)
    check(JSON.stringify(before)===JSON.stringify([f.x,f.loveTime,hero.hp]),'暂停冻结技能')
    mode='play';field=6;step(.1)
    check(abs(f.loveTime-.2)<.001&&f.lovePhase==='wave','冷面K不减速摇旗蓄力，仍为真实时钟')
    f=fixture();enemyTick(.02);hero.x=f.x-40;hero.dir=1
    action('hit',8,.2,0,122,25);strike(hero.act)
    check(f.hp>0&&f.stun>0&&f.lovePhase==='rest'&&enemies.every(e=>!e.buff),'受击打断立即撤销鼓舞')
    f=fixture();enemyTick(.02);f.hp=1;hero.x=f.x-40;hero.dir=1
    const fruitBefore=fruit.filter(e=>e.kind==='speed').length
    action('hit',8,.2,0,122,25);strike(hero.act);strike(hero.act)
    check(kills===1&&!enemies.includes(f)&&enemies.every(e=>!e.buff),'死亡只结算一次且撤销鼓舞')
    check(fruit.filter(e=>e.kind==='speed').length===fruitBefore+1,'死亡保留加速果掉落')
    check(deaths.length===1&&deaths[0].type===3,'V4击败图的绘制入口')
    f=fixture();enemyTick(.02);friend=enemies[0]
    const projectile=()=>shots.push({source:friend,x:hero.x,y:hero.y-62,vx:1,vy:0,d:friend.power})
    projectile();enemyTick(.01)
    check(hero.hp===hero.maxHp-Math.round(friend.power*1.5),'摇旗时弹丸获得鼓舞')
    hero.hp=hero.maxHp;hero.inv=0;f.loveTime=.001
    projectile();enemyTick(.01)
    check(hero.hp===hero.maxHp-friend.power,'已发出的弹丸也在停旗后解除加成')
    f=fixture();enemyTick(.02)
    const second={...f,x:f.x-200}
    enemies.push(second);refreshLoveBuffs()
    check(f.buff&&second.buff,'多只雏鸡均受鼓舞')
    restLoveChick(f);refreshLoveBuffs();check(enemies[0].buff,'其他摇旗来源仍可提供鼓舞')
    restLoveChick(second);refreshLoveBuffs();check(enemies.every(e=>!e.buff),'最后一个来源结束后解除全部鼓舞')
    f=fixture();enemyTick(.02)
    for(const type of [0,1,2,3,4,berryType]){
      const target={...enemies[0],type,...enemyStats(type,1),x:cam-1500,y:100,lovePhase:'rest'}
      enemies.push(target);refreshLoveBuffs()
      check(target.buff,'屏幕外、不同高度的已登场怪物也获得鼓舞 '+type)
      target.hp=0;refreshLoveBuffs();check(!target.buff,'已被击败的怪物不获得鼓舞 '+type)
      enemies.pop()
    }
    f=fixture();hero.x=roadEnd();
    function roadEnd(){return roads[stage][1]-44}
    f.x=roadEnd()-10;enemyTick(.02);advance(1.2)
    check(f.x<=roadEnd()&&f.lovePhase==='rest','冲锋不会越过路段边界')
    reset();check(enemies.every(e=>!e.buff&&!e.lovePhase),'重开清理技能和增益')
    check(species[3][0]==='纯爱雏鸡'&&species[3][1]===78,'正式名称与基础生命')
    check(art.loveChick.complete&&art.loveChick.naturalWidth===1536,'V4图集解码')
    check(art.loveChick.naturalHeight===1127&&!art.loveChickRush,'V4/V5合并图集解码')
    f=fixture()
    const drawImage=c.drawImage,calls=[]
    c.save();c.setTransform(1,0,0,1,0,0)
    c.drawImage=function(image,...args){
      if(image===art.loveChick)calls.push({image,args,m:c.getTransform()})
      return drawImage.call(this,image,...args)
    }
    try{
      for(const dir of [-1,1]){
        f.dir=dir;f.lovePhase='rush';calls.length=0;drawLoveChick(f)
        check(calls.length===1&&calls[0].image===art.loveChick&&calls[0].args[1]===512,'冲锋使用V5专用姿态 '+dir)
        const {args,m}=calls[0],[sx,sy,sw,sh,x,y,w,h]=args
        check(args.length===8&&sw===1172&&sh===615&&abs(w/1172-h/615)<.002,'宽幅图完整等比绘制')
        check(m.a*dir<0&&abs(m.b)<.001&&abs(m.c)<.001,'旗杆沿冲锋方向而非旋转直立图 '+dir)
        const footY=m.b*(x+w*656/1172)+m.d*(y+h*512/615)+m.f
        check(abs(footY-f.floor)<1,'冲锋前脚贴地而非按旗布底边悬空 '+dir)
        check(x<0&&x+w>0,'冲锋躯干跨过角色中心')
      }
      for(const [phase,sourceX] of [['rest',0],['wave',512]]){
        f.lovePhase=phase;calls.length=0;drawLoveChick(f)
        check(calls.length===1&&calls[0].image===art.loveChick&&calls[0].args[0]===sourceX,'非冲锋状态保留V4 '+phase)
      }
      deaths=[{...f,age:.2,end:.7,hard:false}];calls.length=0;drawDeaths()
      check(calls.length===1&&calls[0].image===art.loveChick&&calls[0].args[0]===1024,'共用死亡绘制保留V4击败姿态')
    }finally{c.drawImage=drawImage;c.restore()}
    Math.random=random;reset()
    return 'wave/rush/recovery, aura, hit, dodge, stun, death, pause, field, restart, V4/V5 OK'
  })
  assert.match(result,/V4\/V5 OK$/)
  console.log('Pure-love chick: '+result)
}
