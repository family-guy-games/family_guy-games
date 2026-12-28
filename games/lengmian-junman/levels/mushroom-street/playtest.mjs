// Real browser keyboard route; no state mutation or fixture hooks.
// From games/lengmian-junman, npm run dev -- mushroom-street first.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdirSync,mkdtempSync} from 'node:fs'
const evidence=process.env.EVIDENCE_DIR||mkdtempSync(join(tmpdir(),'mushroom-play-'))
mkdirSync(evidence,{recursive:true})
const hero=process.env.HERO||'冷面俊男'
const lv=process.env.LV||'1'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const p=await b.newPage({viewport:{width:1280,height:720}});const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
// Seed only randomness, never HP, positions, XP or skills.
if(process.env.SEED!=='random')await p.addInitScript(seed=>{let x=seed>>>0;Math.random=()=>{x=(1664525*x+1013904223)>>>0;return x/4294967296}},Number(process.env.SEED||20261229))
await p.goto(pathToFileURL(join(process.cwd(),'output/preview/mushroom-street.html')).href)
await p.locator('select').nth(0).selectOption(lv)
if(process.env.INV==='1')await p.locator('input[type=checkbox]').first().check()
if(process.env.ENERGY==='100')await p.locator('select').nth(1).selectOption('100')
await p.getByText(hero,{exact:true}).click()
await p.locator('.loading').waitFor({state:'detached'})
let f=p.frames()[1];await f.waitForFunction(()=>window.mushroomDebug)
await f.locator('canvas').click({position:{x:205,y:635}})
const snap=()=>f.evaluate(()=>mushroomDebug.snapshot())
let captured=new Set(),logState='',resting=false,won=false,eleven=false
const started=Date.now()
const release=async()=>{for(const k of ['a','d','j','i'])await p.keyboard.up(k)}
try{
for(let i=0;i<1300;i++){
 if(await p.getByText(/通关成功|挑战完成/).count()){won=true;console.log('WIN',await p.locator('body').innerText());break}
 if(await p.locator('.hex-choice').count()){await release();await p.locator('.hex-choice').first().click({timeout:2000}).catch(()=>{});await p.waitForTimeout(650);continue}
 let s;try{s=await snap()}catch{console.log('FRAME END',await p.locator('body').innerText());break}
 if(s.kills===11)eleven=true
 const label=[s.wave,s.kills,s.boss?.bar,s.boss?.state,s.boss?.attack,s.mercy.sins].join('/')
 if(label!==logState){console.log(JSON.stringify({t:(Date.now()-started)/1000,k:s.kills,w:s.wave,hp:s.hp,mercy:Math.round(s.mercy.value),sin:s.mercy.sins,b:s.boss&&[s.boss.bar,s.boss.hp,s.boss.state,s.boss.attack,s.boss.chainDodges,s.boss.chainHits,s.boss.guardHits],foes:s.foes.length}));logState=label}
 if(s.ended){console.log('END',JSON.stringify(s));break}
 if(s.paused){await p.keyboard.press('p');continue}
 if(!s.boss&&!captured.has('wave'+s.wave)){captured.add('wave'+s.wave);await p.screenshot({path:join(evidence,hero+'-wave-'+(s.wave+1)+'.png')})}
 if(s.film||s.boss&&['pull','barrage','executePull','executeRaise','executeSlash'].includes(s.boss.state)){await release();await p.waitForTimeout(120);continue}
 const e=s.foes.filter(e=>e.hp>0).sort((a,b)=>Math.abs(a.x-s.x)-Math.abs(b.x-s.x))[0]
 let target=e?.x??s.orbs[0]?.x??s.x
 if(s.boss&&!captured.has('bar'+s.boss.bar)){captured.add('bar'+s.boss.bar);await p.screenshot({path:join(evidence,hero+'-bar-'+s.boss.bar+'.png')})}
 if(s.boss){
    const boss=s.boss,dist=Math.abs(boss.x-s.x),away=boss.x>s.x?'a':'d',toward=boss.x>s.x?'d':'a'
    if(s.mercy.poisoned||s.mercy.value<32)resting=true
    if(s.mercy.value>=72&&!s.mercy.poisoned)resting=false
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
   const key=(target>s.x?'d':'a')
   await p.keyboard.up(key==='a'?'d':'a')
   const close=!e?24:83
   if(Math.abs(target-s.x)>close)await p.keyboard.down(key)
   else await p.keyboard.up(key)
   if(e)await p.keyboard.down('j');else await p.keyboard.up('j')
   if(e&&Math.abs(target-s.x)<160&&i%6===0)await p.keyboard.press('u')
   if(e&&Math.abs(target-s.x)<250&&i%19===0)await p.keyboard.press('k')
   if(s.confused&&e){await p.keyboard.up(key);await p.keyboard.down(key==='a'?'d':'a')}
 }
 await p.waitForTimeout(125)
}
}finally{
await release();console.log('LAST',JSON.stringify(await snap().catch(()=>null)),'ERRORS',errors);console.log('PAGE',await p.locator('body').innerText());await p.screenshot({path:join(evidence,hero+'-result-Lv'+lv+'.png')});await b.close()
}
assert.ok(won&&eleven&&errors.length===0,'Normal route must complete exactly eleven kills without page errors')
console.log('PASS real keyboard',hero,'Lv'+lv,'evidence:',evidence)
