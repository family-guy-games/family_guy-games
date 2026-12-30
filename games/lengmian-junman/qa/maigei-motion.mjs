// Exercise the packed shared visual view in each released level.
// Only these temporary launchers expose the closure; no production test hook.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import {buildEntry} from '../levels/upside-down-street/build.mjs'
import {catalog,launcher,wrap} from '../platform/levels.mjs'
import {screenshotDir} from '../platform/output.mjs'
const entry=buildEntry(),levels=[wrap(entry.meta,entry.offline),...catalog().filter(x=>x.published)]
assert.equal(levels.length,5)
const out=screenshotDir+'/maigei-motion';mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const results=[]
try{
  for(const level of levels){
    const src=launcher([level],true,true)
    const instrumented=src
      .replace('function createBladeView(world){','function createBladeView(world){window.motionQAWorld=world;')
      .replace('return {drawHero,drawBook,bladeEffect}','window.motionQADraw=drawHero;return {drawHero,drawBook,bladeEffect}')
    assert.notEqual(src,instrumented)
    const file=resolve(out,level.id+'.html');writeFileSync(file,instrumented)
    for(const role of ['麦给','冷面俊男']){
      const page=await browser.newPage({viewport:{width:1280,height:720}})
      const errors=[];page.on('pageerror',e=>errors.push(e.message))
      await page.goto(pathToFileURL(file).href)
      await page.getByText(role,{exact:true}).click()
      await page.frameLocator('iframe').locator('canvas').waitFor()
      await page.locator('.loading').waitFor({state:'detached',timeout:15000})
      const frame=page.frames()[1]
      await frame.waitForFunction(()=>{try{return playable}catch{return true}})
      await page.frameLocator('iframe').locator('canvas').focus()
      if(role==='麦给'){
        await frame.waitForFunction(()=>window.motionQAWorld?.art.maigei?.complete)
        const before=await frame.evaluate(()=>{
          const w=motionQAWorld,s=w.skills,a=w.me
          const sample=()=>{
            const original=w.ctx.drawImage,poses=[]
            w.ctx.drawImage=function(image,...args){
              if(image===w.art.maigei&&args.length===8)poses.push((args[0]/256)+(args[1]/256)*4)
              return original.call(this,image,...args)
            }
            const x=a.x,z=a.z,dir=a.dir,move=s.move,charge=s.charge
            try{motionQADraw()}finally{w.ctx.drawImage=original}
            if(a.x!==x||a.z!==z||a.dir!==dir||s.move!==move||s.charge!==charge)throw Error('view mutated gameplay state')
            return poses.at(-1)
          }
          // Real side-scroller adapter reports ground independent of z:
          // stand at positive z (platform), inspect, restore immediately.
          const oldZ=a.z
          let elevated=null
          if(w.grounded===true){a.z=120;elevated=sample();a.z=oldZ}
          return {x:a.x,initial:sample(),elevated}
        })
        if(before.elevated!==null)assert.equal(before.elevated,1,level.id+' grounded elevated pose')
        await page.keyboard.down('ArrowRight');await page.waitForTimeout(270);await page.keyboard.up('ArrowRight')
        const after=await frame.evaluate(()=>motionQAWorld.me.x)
        assert(after>before.x+10,level.id+' real right movement')
        await page.keyboard.down('ArrowLeft');await page.waitForTimeout(140);await page.keyboard.up('ArrowLeft')
        assert((await frame.evaluate(()=>motionQAWorld.me.x))<after,level.id+' turn left')
        await page.keyboard.press('Space');await page.waitForTimeout(80)
        assert(await frame.evaluate(()=>motionQAWorld.me.z>0),level.id+' real jump')
        await page.waitForTimeout(850)
        await page.keyboard.press('j');await page.waitForTimeout(50)
        assert(await frame.evaluate(()=>motionQAWorld.skills.move?.type==='jab'),level.id+' real jab')
        await page.screenshot({path:out+'/'+level.id+'-maigei.png'})
        results.push({level:level.id,role,groundedAtHeight:before.elevated,right:after-before.x,errors})
      }else{
        // Non-knight must still use the unchanged renderer and accept input.
        await page.keyboard.down('ArrowRight');await page.waitForTimeout(300);await page.keyboard.up('ArrowRight')
        await page.keyboard.press('j')
        results.push({level:level.id,role,errors})
      }
      assert.deepEqual(errors,[],level.id+' '+role)
      await page.close()
    }
  }
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(results,null,2))
  await browser.close()
}
console.log(JSON.stringify(results))
