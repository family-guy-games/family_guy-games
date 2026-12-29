// Real browser keyboard route; no state mutation or fixture hooks.
// From games/lengmian-junman; compile a fresh isolated preview from the current source.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const evidence=process.env.EVIDENCE_DIR||mkdtempSync(join(tmpdir(),'mushroom-play-'))
mkdirSync(evidence,{recursive:true})
// The formal build deliberately skips unpublished levels. Never mistake a
// previously generated output/preview HTML for the currently tested draft.
const {pack,launcher}=await import(pathToFileURL(join(process.cwd(),'platform/levels.mjs')).href)
const preview=launcher([pack('mushroom-street')],true,true)
const previewPath=join(evidence,'fresh-preview.html')
writeFileSync(previewPath,preview)
console.log('FRESH PREVIEW SHA256',createHash('sha256').update(preview).digest('hex'))
const hero=process.env.HERO||'冷面俊男'
const lv=process.env.LV||'10'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const p=await b.newPage({viewport:{width:1280,height:720}});const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
// Seed only randomness, never HP, positions, XP or skills.
if(process.env.SEED!=='random')await p.addInitScript(seed=>{let x=seed>>>0;Math.random=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}},Number(process.env.SEED||20261229))
await p.goto(pathToFileURL(previewPath).href)
await p.locator('select').nth(0).selectOption(lv)
if(process.env.INV==='1')await p.locator('input[type=checkbox]').first().check()
if(process.env.ENERGY==='100')await p.locator('select').nth(1).selectOption('100')
await p.getByText(hero,{exact:true}).click()
await p.locator('.loading').waitFor({state:'detached'})
let f=p.frames()[1];await f.waitForFunction(()=>window.mushroomDebug)
await f.locator('canvas').click({position:{x:205,y:635}})
const snap=()=>f.evaluate(()=>mushroomDebug.snapshot())
let skillChoices=0,hexChoices=0,holdPickups=0,revives=0;let captured=new Set(),logState='',resting=false,won=false,allKills=false,recoveries=0,lowMercy=100,lastHP=0,lastSins=0
const started=Date.now()
const release=async()=>{for(const k of ['a','d','j','i'])await p.keyboard.up(k)}
async function revive(){
 await release()
 const choice=p.getByText('玩小游戏变强',{exact:true})
 if(!await choice.waitFor({timeout:5000}).then(()=>true,()=>false))return false
 await choice.click()
 await p.frameLocator('iframe:visible').locator('#start').waitFor({timeout:15000})
 const mini=p.frames().find(k=>k!==p.mainFrame()&&k!==f)
 await mini.locator('#start').click()
 for(let layer=1;layer<=3;layer++){
   await mini.waitForFunction(n=>miniGame.debug.snapshot().layer===n,layer)
   const path=await mini.evaluate(()=>RollBlocks.solvePath(miniGame.debug.snapshot().level))
   for(const [i,dir] of path.entries()){
     await mini.locator('#dir-'+dir).click()
     if(i+1<path.length)await mini.waitForFunction(n=>miniGame.debug.snapshot().moves===n,i+1)
   }
   console.log('MINIGAME REAL PATH',layer,path.length)
 }
 await p.getByRole('button',{name:/体魄/}).click()
 await f.waitForFunction(()=>!mushroomDebug.snapshot().ended)
 const s=await snap()
 assert.equal(s.hp,s.maxHP,'shared revival restores full HP')
 revives++;resting=false;console.log('REVIVED REAL',JSON.stringify({revives,kills:s.kills,hp:s.hp,sins:s.mercy.sins}))
 return true
}
try{
for(let i=0;i<2200;i++){
 if(await p.getByText(/通关成功|挑战完成/).count()){won=true;console.log('WIN',await p.locator('body').innerText());break}
 assert.equal(await p.locator('.skill-layer').count(),0,'automatic upgrades must not mount a skill modal')
 if(await p.locator('.hex-layer:not(.skill-layer)').count()){
   await release()
   const layer=await p.locator('.hex-layer:not(.skill-layer)').elementHandle()
   await p.locator('.hex-layer:not(.skill-layer) .hex-choice').first().click({timeout:5000})
   // A full deck can immediately replace this DOM layer with another dialog.
   await layer.waitForElementState('hidden',{timeout:10000})
   await p.waitForTimeout(180);hexChoices++;continue
 }
 let s;try{s=await snap()}catch{
   // The host can replace the sandbox in between the win poll and snapshot.
   won=await p.getByText(/通关成功|挑战完成/).first().waitFor({timeout:2000}).then(()=>true,()=>false)
   console.log('FRAME END',await p.locator('body').innerText());break
 }
 const learned=Object.values(s.skill||{}).reduce((n,v)=>n+v.level,0)
 if(learned>skillChoices){skillChoices=learned;console.log('TRAINING AUTO APPLIED',skillChoices,JSON.stringify(s.skill))}
 if(s.kills===s.totalKills)allKills=true
 lowMercy=Math.min(lowMercy,s.mercy.value);lastHP=s.hp;lastSins=s.mercy.sins
 if(s.mercy.poisoned||s.mercy.value<32)resting=true
 if(s.mercy.value>=72&&!s.mercy.poisoned&&resting){resting=false;recoveries++;console.log('MERCY RECOVERED',JSON.stringify({t:(Date.now()-started)/1000,w:s.wave,k:s.kills,hp:s.hp,mercy:s.mercy.value,sins:s.mercy.sins}))}
 const label=[s.wave,s.kills,s.boss?.bar,s.boss?.state,s.boss?.attack,s.mercy.sins].join('/')
 if(label!==logState){console.log(JSON.stringify({t:(Date.now()-started)/1000,k:s.kills,w:s.wave,hp:s.hp,mercy:Math.round(s.mercy.value),sin:s.mercy.sins,b:s.boss&&[s.boss.bar,s.boss.hp,s.boss.state,s.boss.attack,s.boss.chainDodges,s.boss.chainHits,s.boss.guardHits],foes:s.foes.length}));logState=label}
 if(s.ended){console.log('LOSS',JSON.stringify({kills:s.kills,w:s.wave,sins:s.mercy.sins,hp:s.hp}));if(process.env.REVIVE==='1'&&await revive())continue;break}
 if(s.paused){await p.keyboard.press('p');continue}
 if(!s.boss&&s.burrows.some(g=>g.triggered)&&!captured.has('rise'+s.wave)){captured.add('rise'+s.wave);await p.screenshot({path:join(evidence,hero+'-rise-'+(s.wave+1)+'.png')})}
 if(!s.boss&&!captured.has('wave'+s.wave)){captured.add('wave'+s.wave);await p.screenshot({path:join(evidence,hero+'-wave-'+(s.wave+1)+'.png')})}
 if(s.film||s.boss&&['pull','barrage','executePull','executeRaise','executeSlash'].includes(s.boss.state)){await release();await p.waitForTimeout(120);continue}
 const e=s.foes.filter(e=>e.hp>0).sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]
 let target=e?.x??s.orbs[0]?.x??s.burrows.filter(g=>!g.triggered).sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]?.x??s.x
 if(!s.boss&&!e&&s.orbs.length&&Math.abs(s.orbs[0].x-s.x)<42&&s.z===0&&!s.move){
   for(const key of ['a','d','i'])await p.keyboard.up(key)
   await p.keyboard.down('j');await p.waitForTimeout(1600);holdPickups++;continue
 }
 if(s.boss&&!captured.has('bar'+s.boss.bar)){captured.add('bar'+s.boss.bar);await p.screenshot({path:join(evidence,hero+'-bar-'+s.boss.bar+'.png')})}
 if(s.boss?.bar===1&&s.boss.state==='cry'&&!captured.has('cry-gap')){
   const expected={'冷面俊男':158,'麦给':172,'翘不惹':154,'萧承煦':155}[hero],gap=Math.abs(s.boss.x-s.x)
   if(Math.abs(gap-expected)<1&&s.z<15&&!s.move){
     captured.add('cry-gap');console.log('REAL CRY GAP',JSON.stringify({hero,gap,mercy:s.mercy.value,x:s.x,bossX:s.boss.x,hp:s.hp,bossHP:s.boss.hp}))
     await p.screenshot({path:join(evidence,hero+'-cry-gap.png')})
   }
 }
 if(s.boss){
    const boss=s.boss,dist=Math.abs(boss.x-s.x),away=boss.x>s.x?'a':'d',toward=boss.x>s.x?'d':'a'
    // Every decision uses the visible windup, coordinates and real keys.
    const dangerous=boss.state==='wind'&&['slash','jump','thrust','chain'].includes(boss.attack) || ['leap','thrust','chain'].includes(boss.state)
    const abstain=resting||boss.state==='cry'||boss.state==='block'||boss.state==='wind'&&['cry','block'].includes(boss.attack)
    await release()
    if((boss.attack==='chain'&&['wind','chain'].includes(boss.state))){
      if((boss.state==='wind'&&boss.left<.12||boss.state==='chain'&&Math.abs((boss.chainX||boss.x)-s.x)<240)&&s.z<45)await p.keyboard.press('Space')
    }else if(dangerous){
      const boundary=away==='a'?s.x<155:s.x>1125
      if(boundary||boss.state==='thrust'||boss.state==='leap') {
        if(s.z<52)await p.keyboard.press('Space')
        await p.keyboard.down(boundary?toward:away)
      }else await p.keyboard.down(away)
    }else if(abstain){
      if(dist<(boss.bar===1?190:275)){
       if((away==='a'&&s.x<120)||(away==='d'&&s.x>1160)){if(s.z<40)await p.keyboard.press('Space');await p.keyboard.down(toward)}
       else await p.keyboard.down(away)
      }
    }else{
      const goal=boss.bar===1?80:145
      if(dist>goal)await p.keyboard.down(toward)
      if(dist<goal+80)await p.keyboard.down('j')
      if(dist<250&&s.energy===100)await p.keyboard.press('k')
      if(dist<175&&s.cd?.punch===0)await p.keyboard.press('u')
      if(dist<185&&s.cd?.kick===0&&i%8===0){
        await p.keyboard.down('i');await p.waitForTimeout(340);await p.keyboard.up('i')
      }
    }
 }else{
   const moveKey=direction=>direction*(s.confused?-1:1)>0?'d':'a'
   const key=moveKey(target>s.x?1:-1)
   const threats=s.foes.filter(e=>e.hp>0&&(
     e.state==='rush'&&Math.abs(e.x-s.x)<200||
     e.state==='wind'&&e.left<.30&&Math.abs(e.x-s.x)<(e.attack==='slam'?225:e.attack==='rush'?250:140)
   ))
   const shotNear=s.shots.some(o=>Math.abs(o.x-s.x)<110&&o.z<180)
   await release()
   if((threats.length||shotNear)&&s.z<55)await p.keyboard.press('Space')
   if(resting&&e){
     // Keep moving while waiting: flee the nearest foe, cross it at arena edges.
     let d=e.x>s.x?-1:1
     if(s.x<125&&d<0||s.x>1155&&d>0){d=-d;if(s.z<55)await p.keyboard.press('Space')}
     await p.keyboard.down(moveKey(d))
   }else{
     const close=!e?24:83
     if(Math.abs(target-s.x)>close)await p.keyboard.down(key)
     if(e&&Math.abs(target-s.x)<160)await p.keyboard.down('j')
     if(e&&Math.abs(target-s.x)<160&&s.cd?.punch===0)await p.keyboard.press('u')
     if(e&&Math.abs(target-s.x)<250&&s.energy===100)await p.keyboard.press('k')
     if(hero==='麦给'&&e&&Math.abs(target-s.x)<175&&s.cd?.kick===0)await p.keyboard.press('i')
     if(hero==='麦给'&&e&&i%8===0)await p.keyboard.press('f')
   }
 }
 await p.waitForTimeout(125)
}
}finally{
await release();console.log('LAST',JSON.stringify(await snap().catch(()=>null)),'ERRORS',errors);console.log('PAGE',await p.locator('body').innerText());await p.screenshot({path:join(evidence,hero+'-result-Lv'+lv+'.png')});await b.close()
}
assert.ok(won&&allKills&&errors.length===0,'Normal route must complete all configured kills without page errors')
console.log('PASS real keyboard',hero,'Lv'+lv,JSON.stringify({elapsed:(Date.now()-started)/1000,recoveries,lowMercy,lastHP,lastSins,skillChoices,hexChoices,holdPickups,revives,invincible:process.env.INV==='1',forcedEnergy:process.env.ENERGY==='100'}),'evidence:',evidence)
