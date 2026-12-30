import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { readFileSync,writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { offlineFile } from '../../platform/output.mjs'
const source=JSON.parse(readFileSync('output/qa/carrot-remaster/natural-route.json','utf8'))
const b=await chromium.launch({channel:'chrome'})
const results=[]
try{
 for(const record of source){
   const page=await b.newPage({viewport:{width:1280,height:720}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(pathToFileURL(offlineFile).href)
   await page.evaluate(r=>localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r)),record.settled)
   await page.reload()
   const cont=page.getByRole('button',{name:/继续 ·/});if(await cont.count())await cont.click()
   const reward=page.locator('.hex-reward button:not(.hex-skip)').first()
   await reward.waitFor({timeout:8000});await reward.click()
   await page.waitForSelector('iframe',{timeout:8000})
   const child=page.frames()[1]
   await page.locator('.loading').waitFor({state:'detached',timeout:8000})
   await child.waitForFunction(()=>typeof playable!=='undefined'&&playable,null,{timeout:8000})
   const r=await page.evaluate(()=>JSON.parse(localStorage.getItem('junman.v1:'+location.pathname)))
   assert.equal(r.stage,'next-stop');assert.equal(r.xp,200);const maxHp=await page.evaluate(r=>Adventure.stats(r).maxHp,r);assert.equal(r.hp,Math.min(maxHp,record.settled.hp+25));assert.deepEqual(r.completed,['upside-down-street','carrot-rescue']);assert.equal(r.revivesLeft,5)
   assert.deepEqual(r.hex.kept,[...record.settled.hex.kept,record.settled.hex.active[0]]);assert.deepEqual(errors,[])
   results.push({id:record.id,card:record.card,xp:r.xp,hp:r.hp,kept:r.hex.kept,stage:r.stage,revives:r.revivesLeft,errors})
   await page.screenshot({path:'output/qa/carrot-remaster/'+(record.route||record.id)+'-third-entry.png'})
   await page.close()
 }
 writeFileSync('output/qa/carrot-remaster/cross.json',JSON.stringify(results,null,2));console.log(results)
}finally{await b.close()}
