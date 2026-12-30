import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
const root=process.cwd(),game=resolve(root,'games/lengmian-junman')
const {chromium}=await import(pathToFileURL(join(game,'node_modules/playwright-core/index.mjs')))
const {enter}=await import(pathToFileURL(join(game,'qa/scene.mjs')))
const {checkLoveChick}=await import(pathToFileURL(join(game,'levels/upside-down-street/check-love-chick.mjs')))
const out=resolve(root,'tmp/imagegen/XIONGJI-139/v5-integration')
const browser=await chromium.launch({channel:'chrome',args:['--disable-site-isolation-trials']})
const server=createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    if(!path.startsWith('/toy/')||path.includes('..'))throw Error('bad path')
    const file=join(game,'output/web',path.slice(5)||'index.html')
    const data=await readFile(file)
    const mime=file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':file.endsWith('.webp')?'image/webp':file.endsWith('.json')?'application/json':'application/octet-stream'
    res.writeHead(200,{'Content-Type':mime});res.end(data)
  }catch{res.writeHead(404);res.end('not found')}
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const summary={checks:[],errors:[]}
const setup=async(f,phase,dir)=>f.evaluate(({phase,dir})=>{
  reset();enter(1);started=true;clock=1;cam=1370;fx=[]
  const flag=enemies.find(e=>e.type===3),friend=enemies.find(e=>e.type===0)
  enemies=[flag,friend];shots=[]
  for(const e of enemies){e.spawn=0;e.y=e.floor=roads[1][2];e.flash=0;e.stun=0}
  Object.assign(flag,{x:2050,dir,lovePhase:phase,loveTime:phase==='wave'?.7:.5,rushEnd:2050+dir*380})
  Object.assign(friend,{x:2420,stun:99})
  hero.x=dir<0?1700:2330;hero.y=hero.floor=roads[1][2];hero.ground=true;hero.dir=-dir;hero.inv=0
  refreshLoveBuffs();frame()
  return {name:flag.name,phase:flag.lovePhase,dir:flag.dir,buff:friend.buff}
},{phase,dir})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>summary.errors.push(e.message))
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
  const offline=pathToFileURL(join(game,'output/offline/冷面俊男历险记-离线版.html')).href
  const f=await enter(page,offline+'?practice=1')
  await checkLoveChick(f)
  for(const [name,phase,dir] of [['wave','wave',-1],['rush-left','rush',-1],['rush-right','rush',1],['rest','rest',1]]){
    summary.checks.push({name,...await setup(f,phase,dir)})
    await page.screenshot({path:join(out,name+'.png')})
  }
  await page.close()
  for(const [name,url,viewport,hasTouch] of [
    ['toy','http://127.0.0.1:'+server.address().port+'/toy/index.html?practice=1',{width:1280,height:720},false],
    ['portrait',pathToFileURL(join(game,'output/preview/upside-down-street.html')).href,{width:390,height:844},true]
  ]){
    const context=await browser.newContext({viewport,hasTouch})
    const p=await context.newPage(),failed=[]
    p.on('pageerror',e=>summary.errors.push(name+': '+e.message))
    p.on('requestfailed',r=>failed.push(r.url()))
    await p.addInitScript(()=>window.requestAnimationFrame=()=>0)
    let f
    if(name==='portrait'){
      await p.goto(url)
      await p.getByRole('button',{name:/冷面俊男/}).click()
      await p.waitForSelector('iframe')
      f=p.frames()[1]
      await f.waitForFunction(()=>typeof assets!=='undefined',null,{polling:30})
      await f.evaluate(()=>Promise.all(assets))
      await f.waitForFunction(()=>playable,null,{polling:30})
    }else f=await enter(p,url)
    await setup(f,'rush',1)
    const state=await f.evaluate(()=>({width:art.loveChickRush.naturalWidth,height:art.loveChickRush.naturalHeight,src:art.loveChickRush.src,touch:navigator.maxTouchPoints,touchLayout:touch,playable}))
    assert.equal(state.width,1172);assert.equal(state.height,615)
    assert.equal(state.playable,true);assert.deepEqual(failed,[])
    if(name==='toy')assert.match(state.src,/\/toy\/.*lovechickrush\.[a-f0-9]{10}\.webp$/)
    else {assert.match(state.src,/^data:image\/webp;base64,/);assert(state.touch>0);assert.equal(state.touchLayout,true)}
    summary.checks.push({name,width:state.width,height:state.height,touch:state.touch,touchLayout:state.touchLayout,playable:state.playable,requestFailures:failed})
    await p.screenshot({path:join(out,name+'.png')})
    await context.close()
  }
  assert.deepEqual(summary.errors,[])
  await writeFile(join(out,'verification.json'),JSON.stringify(summary,null,2)+'\n')
  console.log(JSON.stringify(summary,null,2))
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
