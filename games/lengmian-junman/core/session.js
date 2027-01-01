const {run:initialRun,practice,preview,debug,canPlayMini,audioPrefs={},phonePad=false}=/* session */
function freezeRun(state){
  Object.freeze(state.boons)
  Object.freeze(state.completed)
  if(state.bossEscaped)Object.freeze(state.bossEscaped)
  if(state.hex){
    Object.freeze(state.hex.active)
    Object.freeze(state.hex.kept)
    if(state.hex.stacks)Object.freeze(state.hex.stacks)
    if(state.hex.pending)Object.freeze(state.hex.pending.offer)
    if(state.hex.pending)Object.freeze(state.hex.pending)
    Object.freeze(state.hex)
  }
  if(state.skillLevels)Object.freeze(state.skillLevels)
  if(state.skillPending){
    Object.freeze(state.skillPending.offer)
    Object.freeze(state.skillPending)
  }
  return Object.freeze(state)
}
let run=freezeRun(initialRun)
Hex.attach(run.hex,run.hero)
Training.attach(run.skillLevels,!!run.skillPending,run.skillBase)
let resumeLevel=null
const canRevive=()=>canPlayMini&&run.revivesLeft>0
function openMini(background,onRevive,remainingHp=0){
  if(!canRevive()||resumeLevel)return
  resumeLevel=onRevive
  parent.postMessage({type:'mini',remainingHp,background:background.getAttribute('src'),resume:!!onRevive},'*')
}
addEventListener('message',e=>{
  if(e.source!==parent||!resumeLevel||e.data?.type!=='revive')return
  run=freezeRun(e.data.run)
  // 复活拿回的是宿主最新存档，训练锁定/进度要一起同步，避免沿用旧的 pending 卡死战斗。
  Training.attach(run.skillLevels,!!run.skillPending,run.skillBase)
  const resume=resumeLevel
  resumeLevel=null
  resume()
})
function send(type,kills,hp,bossEscaped){
  parent.postMessage({type,kills,hp,bossEscaped},'*')
}
addEventListener('error',()=>send('error'))
addEventListener('unhandledrejection',()=>send('error'))


// The simulation and input still run at the display's rAF cadence; only
// presentation is budgeted to an average of 60 frames/second. Preserve phase
// across high-refresh callbacks (e.g. 144Hz alternates 2/3 ticks), never
// replay missed paints, and restart the paint clock after visibility gaps.
function createRenderGate(){
  const interval=1000/60
  let deadline=null,previous=null
  return now=>{
    if(!Number.isFinite(now)){deadline=previous=null;return true}
    if(previous===null||now<previous||now-previous>100){
      previous=now;deadline=now+interval;return true
    }
    previous=now
    // rAF timestamp rounding/jitter at a nominal 60Hz must not halve FPS.
    if(now+.5<deadline)return false
    deadline+=interval*Math.max(1,Math.floor((now-deadline)/interval)+1)
    return true
  }
}
const shouldRenderFrame=createRenderGate()
