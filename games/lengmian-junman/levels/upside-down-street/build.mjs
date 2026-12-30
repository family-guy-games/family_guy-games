import {checkCharacters} from '../../platform/characters.mjs'
import {difficultySource,checkReleaseDifficulty} from '../../platform/difficulty.mjs'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

const path=name=>fileURLToPath(new URL(name,import.meta.url))
const read=name=>readFileSync(path(name),'utf8')

// Compile the original scene into the same sandbox contract as other levels.
export function buildEntry({release=false}={}){
  const {title,published,order,characters,difficulty,maxKills=13}=JSON.parse(read('level.json'))
  checkCharacters('levels/upside-down-street',characters)
  if(!published||order!==0||!title)throw Error('倒悬街区是固定入口，必须发布且 order 为 0')
  if(release)checkReleaseDifficulty({published,difficulty},'levels/upside-down-street')
  if(!Number.isSafeInteger(maxKills)||maxKills<0||maxKills>1000)throw Error('level.json 的 maxKills 须在 0 到 1000 之间')
  const code=difficultySource(difficulty,'levels/upside-down-street')+['src/sound','src/enemies','src/love-chick','src/battle','../../engines/side-scroller/player',
    'src/monster-atlas','src/scene','src/boss','../../engines/side-scroller/input','src/hud'].map(n=>read(n+'.js')).join('\n')
  let html=read('src/index.html').replace('/* game */',()=>code)
    .replace('/* sound */',readFileSync(path('art/sound/game.mp3')).toString('base64'))
  const images=new Map()
  const assets={sky:'sky',hero:'hero',foes:'foes',road:'road',boss:'boss',fringe:'fringe',fury:'fury',
    gunner:'monsters/egg-gunner/atlas',roach:'monsters/hammer-roach/atlas',
    hen:'monsters/yingji-lieutenant/atlas',berry:'monsters/mahjong-berry/atlas',
    boxer:'monsters/melancholy-boxer/atlas',loveChick:'monsters/love-chick/atlas',loveChickRush:'monsters/love-chick/rush'}
  for(const [key,source] of Object.entries(assets)){
    const data=execFileSync('cwebp',['-quiet','-q','91',path('art/'+source+'.png'),'-o','-'],{maxBuffer:8e6})
    // Preserve asset keys and source paths; release names match the strict ZIP gate.
    const name=key.toLowerCase()+'.'+createHash('sha256').update(data).digest('hex').slice(0,10)+'.webp'
    images.set(name,data)
    html=html.replace('./'+source+'.webp','./'+name)
  }
  let offline=html
  for(const [name,data] of images){
    offline=offline.replace('./'+name,'data:image/webp;base64,'+data.toString('base64'))
  }
  return {meta:{id:'upside-down-street',title,order,published,maxKills},html,images,offline}
}
