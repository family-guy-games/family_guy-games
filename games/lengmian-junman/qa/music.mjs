import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const sources=[],buffers=[],events={}
class Audio {
  state='running';currentTime=0;destination={}
  constructor(){Audio.context=this}
  createBuffer(ch,n,sr){
    const arrays=Array.from({length:ch},()=>new Float32Array(n))
    const b={arrays,duration:n/sr,getChannelData:i=>arrays[i]};buffers.push(b);return b
  }
  createBufferSource(){
    const node={connect:g=>g,start(t,o){node.started=t;node.offset=o;sources.push(node)},stop(t){node.stopped=t},disconnect(){}}
    return node
  }
  createGain(){return {gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(){}}}
  resume(){return Promise.resolve()}
}
const document={hidden:false}
const music=runInNewContext(readFileSync(new URL('../core/music.js',import.meta.url),'utf8')+'\ncreateGameMusic()',{
  window:{AudioContext:Audio},document,addEventListener:(k,f)=>events[k]=f,Float32Array,Map,Math
})
assert.equal(music.current,null)
music.unlock();assert.equal(music.current,'menu')
let c=Audio.context
c.currentTime=1;music.track('upside-down-street')
assert.equal(music.current,'upside-down-street');assert(sources.at(-2).stopped<sources.at(-1).started)
const count=sources.length;music.track('upside-down-street');assert.equal(sources.length,count)
c.currentTime=2;music.pause();assert.equal(music.current,null)
music.unlock();assert.equal(music.current,null,'new gesture does not restart a paused game')
c.currentTime=3;music.resume();assert.equal(music.current,'upside-down-street');assert(sources.at(-1).offset>0)
c.currentTime=4;music.setEnabled(false);assert.equal(music.current,null)
music.track('boss');assert.equal(music.current,null)
music.setEnabled(true);assert.equal(music.current,'boss')
c.currentTime=5;document.hidden=true;events.visibilitychange();assert.equal(music.current,null)
document.hidden=false;events.visibilitychange();assert.equal(music.current,'boss')
music.pause();document.hidden=true;events.visibilitychange();document.hidden=false;events.visibilitychange()
assert.equal(music.current,null,'visibility return respects explicit pause')
music.resume()
for(const song of ['carrot-rescue','next-stop','gold-coast','mushroom-street'])music.track(song)
assert.equal(buffers.length,7,'seven original distinct scores, cached per host')
for(const b of buffers)for(const channel of b.arrays){
  assert(channel[0]===0&&channel.at(-1)===0)
  let peak=0,sum=0
  for(const n of channel){assert(Number.isFinite(n));peak=Math.max(peak,Math.abs(n));sum+=n*n}
  assert(peak*.66<.25&&sum>0,'musical loop has signal and headroom')
}
music.track(null);assert.equal(music.current,null,'loading cancels music')
console.log('Music: seven authored score buffers, loop edges, headroom, one voice, same-song idempotence, pause/resume, mute, visibility and loading passed')
