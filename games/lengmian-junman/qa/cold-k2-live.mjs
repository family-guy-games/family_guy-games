import {createServer} from 'node:http'
import {readdirSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
// Real source WebAudio/key/RAF test with only target placement, energy and HP fixture.
const zipDir=process.env.PACKAGE_DIR||'output/web',files=new Set(readdirSync(zipDir))
const prep=({arena,stage,key})=>{
 const a=arena?me:hero, state=arena?p:hero
 if(arena){
  started=true;boss=null;between=0;hexPaused=false;hazards=[];shots=[]
  if(stage==='next-stop'){oilIn=999;pool=null;pickups=[];hexOrbs=[];effects=[];stop=0}
  else{burrows=[];puddles=[];orbs=[];food=[];confused=0;resetMercy();fx=[]}
  Object.assign(me,{x:300,z:0,vz:0,dx:0,dir:1,stun:0,immune:0,jumps:0})
  const e=stage==='next-stop'?createFoe('chicken',410,0):createFoe('belly',410,0)
  Object.assign(e,{hp:1000,max:1000,cd:99,speed:0,spawnGuard:0});foes=[e]
 }else{
 started=true;freeze=0;const e=enemies[0]
 if(!e)throw Error('no enemy')
 Object.assign(e,{hp:1000,max:1000,spawn:0,delay:99,prep:0,swing:0,stun:0,x:410,y:hero.y,floor:hero.y,push:0,vy:0,speed:0});enemies=[e];shots=[]
 Object.assign(hero,{x:300,dir:1,ground:true,vy:0,inv:0,stun:0})
 }
 Object.assign(state,{energy:100,hp:100,shield:0})
 return {hp:1000,role:run.hero}
 }
const after=arena=>({hp:(arena?foes:enemies)[0]?.hp,field:arena?skills.field:field,mode:typeof mode==="undefined"?"arena":mode,heroHp:(arena?p:hero).hp,role:run.hero,audio:typeof audio!=='undefined'?audio?.state:typeof soundCtx!=='undefined'?soundCtx?.state:null,time:arena?time:clock,ended:arena?ended:false})
const server=createServer((req,res)=>{
 const prefix='/toy/lengmian-junman/',name=decodeURIComponent(req.url.split('?')[0]).slice(prefix.length)
 if(!req.url.startsWith(prefix)||!files.has(name)){res.writeHead(404).end();return}
 res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.webp')?'image/webp':'text/html')
 let body=readFileSync(zipDir+'/'+name)
 if(name.startsWith('level-')){const code=body.toString(),idx=code.indexOf(',');const raw=JSON.parse(code.slice(idx+1,-1)), marker=name.includes('next-stop')||name.includes('mushroom-street')?'function update(dt){':'function step(dt){';const injected=raw.replace(marker,"window.attackPrep=("+prep.toString()+");window.attackAfter=("+after.toString()+");"+marker);body=code.slice(0,idx+1)+JSON.stringify(injected)+')'}
 res.end(body)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const url='http://127.0.0.1:'+server.address().port+'/toy/lengmian-junman/index.html'
const browser=await chromium.launch({channel:'chrome'})
const stages=['upside-down-street','carrot-rescue','next-stop','gold-coast','mushroom-street']
import assert from 'node:assert/strict'
try {
for(const stage of stages)for(const hold of stage==='gold-coast'?[0,550,1500]:[1500]){
 const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 const role='lengmian-junman',i=stages.indexOf(stage)
 if(i===0)await page.getByText('冷面俊男',{exact:true}).click()
 else{await page.evaluate(({role,stage,completed})=>{const r=Adventure.begin(role,stage);r.completed=completed;localStorage.setItem('junman.v1:'+location.pathname,JSON.stringify(r))},{role,stage,completed:stages.slice(0,i)})
 await page.reload();await page.getByRole('button',{name:/继续 ·/}).click()}
 await page.locator('iframe').waitFor();await page.frameLocator('iframe').locator('canvas').waitFor();await page.locator('.loading').waitFor({state:'detached'})
 const frame=page.frames()[1],arena=['next-stop','mushroom-street'].includes(stage);await frame.evaluate(args=>attackPrep(args),{stage,arena,key:'KeyK'})
 await page.waitForTimeout(300);await frame.locator('canvas').click({position:{x:640,y:300}})
 await page.keyboard.press('KeyK')
 await frame.waitForFunction(arena=>attackAfter(arena).field>0&&attackAfter(arena).audio==='running',arena)
 const first=await frame.evaluate(arena=>attackAfter(arena),arena);assert.equal(first.hp,1000);assert.equal(first.role,role)
 await page.keyboard.down('KeyK');if(hold)await page.waitForTimeout(hold);await page.keyboard.up('KeyK')
 await frame.waitForFunction(arena=>attackAfter(arena).hp<1000,arena)
 const landed=await frame.evaluate(arena=>attackAfter(arena),arena),damage=1000-landed.hp
 await page.waitForTimeout(350);const later=await frame.evaluate(arena=>attackAfter(arena),arena)
 const want=hold===0?70:hold===550?85:100
 assert(Math.abs(damage-want)<=(hold===550?1:0),'actual live charge damage '+damage+' expected '+want)
 assert.equal(landed.audio,'running');assert.equal(landed.role,role);assert(later.time>landed.time)
 assert.equal(later.ended,false);assert(['play','arena'].includes(later.mode));assert.equal(await page.getByText('关卡运行出错',{exact:true}).count(),0);assert.deepEqual(errors,[])
 console.log(JSON.stringify({stage,hold,first,landed,later,damage,errors}))
 await page.close()
}
}finally{await browser.close();server.close()}
