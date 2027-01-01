import {dirname,resolve} from 'node:path'
import {previewFile} from './output.mjs'
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, cpSync, lstatSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {checkCharacters} from './characters.mjs'
import {Script} from 'node:vm'
import {difficultySource,checkReleaseDifficulty} from './difficulty.mjs'

const read=path=>readFileSync(path,'utf8')
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c')
const roster={}
const stickers={}
for(const id of ['lengmian-junman','qiao-bu-re','xiao-cheng-xu','maigei']){
  const dir='characters/'+id
  const sticker=dir+'/sticker.webp'
  if(existsSync(sticker))stickers[id]='data:image/webp;base64,'+readFileSync(sticker).toString('base64')
  const skills=JSON.parse(read(dir+'/skills.json'))
  if(skills.style==='fist')Object.assign(skills,JSON.parse(read('characters/fist.json')))
  const profile=JSON.parse(read(dir+'/character.json'))
  if(profile.published!==undefined&&typeof profile.published!=='boolean')
    throw Error(dir+'/character.json 的 published 必须为布尔值')
  if(skills.trait!==profile.trait||!['fist','blade'].includes(skills.style)||
     !['jab','punch','kick','step','ultimate'].every(slot=>skills[slot]?.name))
    throw Error(dir+'/skills.json 技能定义不完整')
  roster[id]={...profile,skills,image:'data:image/webp;base64,'+readFileSync(dir+'/portrait.webp').toString('base64')}
}
export const skillImages=new Map()
const art={},embedded={}
for(const file of readdirSync('characters/maigei/assets').filter(f=>f.endsWith('.webp')).sort()){
  const data=readFileSync('characters/maigei/assets/'+file)
  const id=file.slice(0,-5)
  const name=id.replaceAll('-','')+'.'+createHash('sha256').update(data).digest('hex').slice(0,10)+'.webp'
  skillImages.set(name,data)
  art[id]='./'+name
  embedded[id]='data:image/webp;base64,'+data.toString('base64')
}
const junmanArt={},junmanEmbedded={}
const junmanPath='characters/lengmian-junman/assets/action-poses.webp'
if(existsSync(junmanPath)){
  const data=readFileSync(junmanPath)
  const name='junmanposes.'+createHash('sha256').update(data).digest('hex').slice(0,10)+'.webp'
  skillImages.set(name,data)
  junmanArt['junman-poses']='./'+name
  junmanEmbedded['junman-poses']='data:image/webp;base64,'+data.toString('base64')
}
const adventure=read('core/adventure.js').replace('/* roster */',()=>json(roster))
const validId=id=>/^[a-z][a-z0-9-]{0,39}$/.test(id??'')
const trainingCode=read('core/training.js')
const hexCode=['characters/maigei/card-catalog.js','core/hex-common-expansion.js','core/hex-cold-expansion.js','core/hex-universal-a.js','core/hex-universal-b.js','core/hex-universal-c.js','core/hex.js'].map(read).join('\n')
function folder(id){
  if(!validId(id))throw Error('关卡 ID 请用小写字母开头，最多 40 位，可带数字和短横线')
  return 'levels/'+id
}

export function packMiniGame(id,dir='mini-games/'+id){
  if(!validId(id))throw Error('小游戏 ID 请用小写字母开头，最多 40 位，可带数字和短横线')
  const {title,published,order}=JSON.parse(read(dir+'/mini.json'))
  if(typeof title!=='string'||!title.trim()||typeof published!=='boolean'||!Number.isSafeInteger(order)||order<0)
    throw Error(dir+'/mini.json 需要标题 title、布尔值 published 和非负整数 order')
  const html=read(dir+'/index.html')
  if(!/<html[\s>]/i.test(html)||!/<\/html>/i.test(html))throw Error(dir+'/index.html 需要完整 HTML 文档')
  const bundle='window.registerMiniGame('+json(id)+','+json(html)+')'
  const hash=createHash('sha256').update(bundle).digest('hex').slice(0,10)
  return {id,title,published,order,bundle,file:'mini-'+id+'.'+hash+'.js'}
}

export function miniCatalog(){
  if(!existsSync('mini-games'))return []
  return readdirSync('mini-games',{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.name.startsWith('.'))
    .map(d=>packMiniGame(d.name)).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id,'en'))
}

export function pack(id,dir=folder(id),{release=false}={}){
  const {title,published,order,characters,maxKills=0,difficulty}=JSON.parse(read(dir+'/level.json'))
  if(typeof title!=='string'||!title.trim()||typeof published!=='boolean'||!Number.isSafeInteger(order))
    throw Error(dir+'/level.json 需要标题 title、布尔值 published 和整数 order')
  if(!Number.isSafeInteger(maxKills)||maxKills<0||maxKills>1000||order<=0)throw Error(dir+' 需要正整数 order，maxKills 须在 0 到 1000 之间')
  checkCharacters(dir,characters)
  if(release)checkReleaseDifficulty({published,difficulty},dir)
  const code=difficultySource(difficulty,dir)+read(dir+'/game.js').replace('/* side-scroller */',()=>read('engines/side-scroller/player.js'))
  new Script("'use strict'\n"+code,{filename:dir+'/game.js'})
  if(/<\/script/i.test(code))throw Error(dir+'/game.js 请转义 script 结束标签')
  const assets={}
  const types={png:'image/png',webp:'image/webp',jpg:'image/jpeg',glb:'model/gltf-binary'}
  if(existsSync(dir+'/assets')){
    for(const name of readdirSync(dir+'/assets').sort()){
      if(name.startsWith('.'))continue
      const path=dir+'/assets/'+name
      const mime=types[name.split('.').pop()]
      if(!/^[\w-]+\.(png|jpg|webp|glb)$/.test(name)||!lstatSync(path).isFile())throw Error('不支持的资源 '+path)
      assets[name]='data:'+mime+';base64,'+readFileSync(path).toString('base64')
    }
  }
  const page=read('platform/frame.html').replace('/* assets */',()=>json(assets)).replace('/* game */',()=>code)
  return wrap({id,title,published,order,maxKills},page)
}

export function wrap(meta,page){
  const {id}=meta
  const bundle='window.registerLevel('+json(id)+','+json(page)+')'
  const hash=createHash('sha256').update(bundle).digest('hex').slice(0,10)
  return {...meta,bundle,file:'level-'+id+'.'+hash+'.js'}
}

// The first scene has an atlas compiler. All scenes run under the same host.
export const entryId='upside-down-street'
export function catalog({release=false}={}){
  return readdirSync('levels',{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name!==entryId&&!d.name.startsWith('.'))
    .map(d=>pack(d.name,folder(d.name),{release})).sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id,'en'))
}

export function launcher(levels,offline,preview=false,single=false,minis=miniCatalog()){
  const list=levels.map(({id,title,file,maxKills})=>({id,title,file,maxKills}))
  const released=minis.filter(m=>m.published)
  const runtime=read('core/session.js')+'\n'+read('core/scene-music.js')+'\n'+read('core/combat.js')+'\n'+read('core/skills.js')+'\n'+read('core/junman-impact.js')+'\n'+read('core/turns.js')+'\n'+read('core/disc.js').replace('/* crouchAtlas */',()=> 'data:image/webp;base64,'+readFileSync('characters/crouch.webp').toString('base64'))+'\n'+read('core/crouch.js')+
    '\nconst skillArt=kit.style==="blade"?'+json(offline?embedded:art)+':run.hero==="lengmian-junman"?'+json(offline?junmanEmbedded:junmanArt)+':{}\n'+
    read('characters/maigei/cards.js')+'\n'+read('characters/maigei/view.js')
  new Script(runtime.replace('/* session */','{}'),{filename:'shared-runtime.js'})
  const host=read('platform/host.js').replace('/* config */',()=>json({list,preview,single,runtime,stickers:released.length?stickers:{},minis:released.map(({id,title,file})=>({id,title,file}))}))
  const source=[trainingCode,hexCode,adventure,read('core/music.js'),host,...(offline?levels:[]).map(l=>l.bundle),...(offline?released:[]).map(m=>m.bundle)].join(';\n')
  return read('platform/index.html').replace('/* source */',()=>source)
}

const [action,id]=process.argv.slice(2)
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&(action==='new'||action==='preview')){
  const dir=folder(id)
  if(action==='new'){
    mkdirSync(dir)
    cpSync('platform/template',dir,{recursive:true})
  }
  let level
  if(id===entryId){
    const {buildEntry}=await import('../levels/upside-down-street/build.mjs')
    const {meta,offline}=buildEntry()
    level=wrap(meta,offline)
  }else level=pack(id)
  const file=previewFile(id)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,launcher([level],true,true))
  console.log('用浏览器打开 '+resolve(file)+'，修改后运行 npm run preview -- '+id+' 并刷新')
}
