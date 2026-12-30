import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {writeFileSync,mkdirSync} from 'node:fs'
import {offlineFile} from '../../platform/output.mjs'
const dir='output/qa/carrot-boss-remaster';mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'}),results=[]
try{
 for(const id of ['maigei','lengmian-junman'])for(const moment of ['p1','swarm','p2']){
  const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(offlineFile).href)
  await p.evaluate(id=>{const r=Adventure.begin(id,'carrot-rescue');r.completed=['upside-down-street'];r.xp=130;r.hp=115;r.hex.kept=['fruit'];r.hex.active=['skin'];r.hexGuideSeen=true;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))},id)
  await p.reload();await p.getByRole('button',{name:/继续 ·/}).click();await p.waitForSelector('iframe')
  const f=p.frames()[1];await f.waitForFunction(()=>typeof startRabbit==='function');await f.evaluate(()=>Promise.all(assets));await p.locator('.loading').waitFor({state:'detached'});await f.waitForFunction(()=>playable)
  const before=await f.evaluate(moment=>{
    // Fixture only positions/lowers health to reach the desired death stage.
    // All transition hits run through the actual action/strike/tick loop.
    kills=6;startRabbit();const startCycle=boss.cycle;started=true;boss.phase='stalk';boss.hp=234;hero.x=boss.x-65;hero.dir=1;hero.inv=0
    if(moment!=='p1'){
      boss.hp=1;boss.defense=0;action('hit',8,.2,0,160,40);strike(hero.act)
      for(let i=0;i<380&&boss.phase!=='swarm';i++)step(1/120)
      if(boss.phase!=='swarm'||bugs.length!==3)throw Error('swarm missing')
      if(moment==='p2'){
        for(const bug of [...bugs]){bug.spawn=0;bug.hp=1;bug.phase='recover';hero.x=bug.x-50;hero.y=bug.y;hero.dir=1;action('hit',8,.2,0,160,40);strike(hero.act)}
        for(let i=0;i<440&&boss.phase!=='stalk';i++)step(1/120)
        if(bugs.length||!boss.rage||boss.phase!=='stalk')throw Error('P2 missing')
        boss.hp=234
      }
    }
    const checkpoint={startCycle,phase:boss.phase,rage:boss.rage,hp:boss.hp,kills,bugs:bugs.length,fruit:fruit.length}
    hero.inv=0;hero.hp=1;damage(99,1);frame()
    if(mode!=='lost')throw Error('not lost')
    return checkpoint
  },moment)
  const point=await f.evaluate(()=>{const q=buttons.find(x=>x.key==='mini'),r=canvas.getBoundingClientRect();if(!q)throw Error('mini button missing');return{x:r.left+(q.x+q.w/2)*r.width/1280,y:r.top+(q.y+q.h/2)*r.height/720}})
  await p.mouse.click(point.x,point.y)
  await p.frameLocator('iframe:visible').locator('#start').waitFor({timeout:12000})
  const mini=p.frames().find(x=>x!==p.mainFrame()&&x!==f)
  await mini.waitForFunction(()=>typeof miniGame!=='undefined')
  await mini.evaluate(()=>miniGame.debug.setSeed(303))
  await mini.locator('#start').click()
  for(let layer=1;layer<=3;layer++){
    await mini.waitForFunction(n=>miniGame.debug.snapshot().layer===n,layer)
    const path=await mini.evaluate(()=>RollBlocks.solvePath(miniGame.debug.snapshot().level))
    for(const [i,dir] of path.entries()){
      await p.keyboard.press('Arrow'+dir[0].toUpperCase()+dir.slice(1))
      if(i+1<path.length)await mini.waitForFunction(n=>miniGame.debug.snapshot().moves===n,i+1)
    }
  }
  await p.getByText('小游戏通关 · 选择一项强化').waitFor({timeout:10000})
  await p.getByRole('button',{name:/体魄/}).click()
  await f.waitForFunction(()=>mode==='play')
  const after=await f.evaluate(()=>({cycle:boss.cycle,phase:boss.phase,rage:boss.rage,hp:boss.hp,max:boss.max,kills,bugs:bugs.length,shots:shots.length,attack:boss.atk??null,released:!!boss.released,fruit:fruit.length,feed,cratesUp,player:hero.hp,maxPlayer:hero.maxHp,revives:run.revivesLeft,kept:run.hex.kept,active:run.hex.active,energy:hero.energy,inv:hero.inv}))
  assert.deepEqual({rage:after.rage,hp:after.hp,max:after.max,kills:after.kills,bugs:after.bugs,shots:after.shots,attack:after.attack,released:after.released,fruit:after.fruit,feed:after.feed,cratesUp:after.cratesUp,revives:after.revives,energy:after.energy},{rage:false,hp:560,max:560,kills:6,bugs:0,shots:0,attack:null,released:false,fruit:0,feed:null,cratesUp:false,revives:4,energy:0})
  assert.equal(after.cycle,before.startCycle);assert.equal(after.player,after.maxPlayer);assert(after.inv>0);assert.deepEqual(after.kept,['fruit']);assert.deepEqual(after.active,['skin']);assert.deepEqual(errors,[])
  await p.screenshot({path:dir+'/'+id+'-'+moment+'-revived.png'})
  results.push({id,moment,before,after,errors});console.log('REVIVE PASS',id,moment,JSON.stringify(before),JSON.stringify(after))
  await p.close()
 }
 writeFileSync(dir+'/revive.json',JSON.stringify(results,null,2));console.log('ALL REAL HOST REVIVES PASS',results.length)
}finally{await b.close()}
