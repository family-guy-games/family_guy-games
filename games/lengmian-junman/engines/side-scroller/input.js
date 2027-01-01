const keys={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',ArrowDown:'crouch',KeyS:'crouch',Space:'jump',KeyW:'jump',ArrowUp:'jump',KeyJ:'attack',KeyU:'punch',KeyI:'kick',KeyO:'step',KeyK:'field',KeyF:'back',Escape:'pause',KeyP:'pause',Enter:'accept'}
keys.KeyM='mute';keys.KeyN='music'
const touch=phonePad||navigator.maxTouchPoints>0
const pointers=new Map(),down=new Map()
let buttons=[]
function clearInput(){
  clearHexHold()
  if(sword()||run.hero==='lengmian-junman')cancelCharge()
  pointers.clear();down.clear();held.clear();Crouch.reset(hero)
}
function activate(k){
  if(k==='book'){deck.toggleBook();frame();return}
  if(!k)return
  if(k==='mini'&&mode==='lost'&&canRevive()){
    clearInput();openMini(art.sky,revive);return
  }
  if(k==='levels'&&mode!=='play'&&!practice){
    clearInput();send('exit');return
  }
  if(k==='music'){SceneMusic.toggle();frame();return}
  if(k==='mute'){
    muted=!muted;SceneMusic.setSfx(!muted)
    if(!muted&&mode==='play')unlockSound()
  }else if(k==='reset'){
    // 「从头开始」交给宿主，先清掉本关临时海克斯再重新加载这一关。
    clearInput();send('restart')
  }else if(k==='accept'&&(mode==='won'||mode==='lost')){
    clearInput();reset(mode==='lost'&&!!boss)
  }else if(mode==='pause'&&(k==='pause'||k==='accept')){
    mode='play';clearInput()
  }else if(k==='pause'&&mode==='play'){
    mode='pause';clearInput()
  }else if(mode==='play'&&k!=='accept'&&!held.has(k)){
    held.add(k);if(!['neutral','crouch'].includes(k))press(k)
  }
  syncSound();frame()
}
function release(k){
  if([...pointers.values(),...down.values()].includes(k))return
  held.delete(k);if(k==='crouch')Crouch.reset(hero)
  if(k==='attack')clearHexHold()
  if(k==='kick'&&mode==='play'&&hero.charge)finishCharge(false)
  if(k==='field'&&hero.fieldCharge)releaseFieldCharge()
}
function point(e){
  const r=canvas.getBoundingClientRect()
  const u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
  const rotated=r.height>r.width
  const x=1280*(rotated?v:u),y=720*(rotated?1-u:v)
  return [x,y]
}
function target(e){
  const [x,y]=point(e)
  return buttons.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)?.key
}
canvas.onpointerdown=e=>{
  if(!playable)return
  if(deck?.book&&e.button===0){deck.bookClick(...point(e));frame();return}
  let k=target(e)
  if(k==='wheel')k=Disc.wheel(...point(e))?Disc.direction(...point(e)):undefined
  if(!k||e.button!==0)return
  unlockSound()
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,k);activate(k)
}
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId),k=touch&&['left','right','neutral','crouch'].includes(old)?Disc.direction(...point(e)):target(e)
  canvas.style.cursor=k?'pointer':'default'
  if(['left','right','neutral','crouch'].includes(old)&&['left','right','neutral','crouch'].includes(k)&&old!==k){
    pointers.set(e.pointerId,k);release(old);activate(k)
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  const k=pointers.get(e.pointerId)
  if((sword()||run.hero==='lengmian-junman')&&(k==='kick'||k==='field')&&e.type!=='pointerup')cancelCharge()
  if(k){pointers.delete(e.pointerId);release(k)}
}
onkeydown=e=>{
  if(!playable)return
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&deckKey(e))return
  const k=e.code==='KeyG'&&mode==='lost'&&canRevive()?'mini':
    e.code==='KeyL'&&mode!=='play'&&!practice?'levels':keys[e.code]
  if(!k||e.metaKey||e.ctrlKey||e.altKey)return
  e.preventDefault()
  if(e.repeat)return
  unlockSound()
  down.set(e.code,k);activate(k)
}
onkeyup=e=>{const k=down.get(e.code);down.delete(e.code);release(k)}
onblur=()=>{if(playable&&!hexPaused&&!Training.paused()&&!deck?.book&&started&&mode==='play')activate('pause');clearInput()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
function resize(){
  // CSS handles screen fitting/orientation; keep the backing store in the
  // same 1280x720 logical resolution used by the arena stages. No high-DPI
  // supersampling, and do not clear an unchanged canvas on browser resize.
  if(canvas.width!==1280)canvas.width=1280
  if(canvas.height!==720)canvas.height=720
}
let previous
function loop(now){
  const dt=min(.067,max(0,(now-(previous??now))/1000));previous=now
  const count=Math.ceil(dt*120)
  for(let i=0;i<count;i++)step(dt/count)
  if(shouldRenderFrame(now))frame()
  requestAnimationFrame(loop)
}
