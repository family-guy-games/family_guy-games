import {chromium} from '../../../../games/lengmian-junman/node_modules/playwright-core/index.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const path='games/lengmian-junman/output/preview/upside-down-street.html'
const html=await readFile(path)
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await page.goto(pathToFileURL(resolve(path)).href)
  await page.locator('button.card').filter({hasText:'冷面俊男'}).evaluate(el=>el.click())
  await page.waitForSelector('iframe',{timeout:10000})
  const game=page.frames()[1]
  await game.waitForFunction(()=>typeof assets!=='undefined',null,{polling:50,timeout:10000})
  await game.evaluate(()=>Promise.all(assets))
  await page.locator('.loading').waitFor({state:'detached',timeout:10000})
  const result=await game.evaluate(()=>({
    frame:monsterFrames['roach-fly'],
    atlas:{loaded:art.monsters.complete,width:art.monsters.naturalWidth,height:art.monsters.naturalHeight},
    playable:typeof playable==='undefined'?null:playable
  }))
  assert.deepEqual(result.frame,{rect:[8,776,368,335],body:204.874,anchor:[173.95,335]})
  assert.ok(result.atlas.loaded&&result.atlas.width>0&&result.atlas.height>0)
  assert.notEqual(result.playable,false)
  assert.deepEqual(errors,[])
  const report={preview:path,sha256:createHash('sha256').update(html).digest('hex'),...result,pageErrors:errors,passed:true}
  await writeFile('tmp/imagegen/XIONGJI-138/leap-v6/preview-check.json',JSON.stringify(report,null,2)+'\n')
  console.log(report)
}finally{await browser.close()}
