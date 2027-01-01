import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const art=name=>'data:image/webp;base64,'+readFileSync(name).toString('base64')
const js=readFileSync('core/crouch.js','utf8')+'\n'+readFileSync('core/disc.js','utf8').replace('/* crouchAtlas */',art('characters/crouch.webp'))
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
try{
const p=await b.newPage()
await p.addScriptTag({content:js+'\nconst run={hero:"maigei"};'})
const result=await p.evaluate(async src=>{
 const standing=new Image();standing.src=src;await standing.decode()
 const canvas=document.createElement('canvas');canvas.width=1180;canvas.height=386
 const c=canvas.getContext('2d')
 c.fillStyle='#f4ecd9';c.fillRect(0,0,1180,386)
 c.fillStyle='#baaa93';c.fillRect(40,350,1100,2)
 c.save();c.translate(142,352);c.scale(-1,1);c.drawImage(standing,256,0,256,256,-160,-320,320,320);c.restore()
 const unit={x:0,dir:1},held=k=>k==='crouch'
 for(let i=0;i<11;i++)Crouch.tick(unit,1/120,held,true)
 if(Crouch.active(unit,held,true))throw Error('premature dodge')
 Crouch.tick(unit,1/120,held,true)
 if(Crouch.overlaps(69,unit,held,true)||!Crouch.overlaps(68,unit,held,true)||!Crouch.overlaps(100,unit,held,false))throw Error('invalid crouch')
 for(let i=0;i<3;i++){
   c.save();c.translate([380,647,966][i],350);c.scale(3.1,3.1)
   if(!Disc.kneel(c,unit,held,true,0,0,i===1?{life:1,t:0}:null,i===2))throw Error('missing sprite')
   c.restore()
 }
 return canvas.toDataURL()
},art('characters/maigei/assets/maigei.webp'))
assert(result.startsWith('data:image/png'))
writeFileSync('output/maigei-poses.png',Buffer.from(result.split(',')[1],'base64'))
}finally{await b.close()}
