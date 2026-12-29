const {run:initialRun,practice,preview,debug,canPlayMini,hexStage,hexBan}=/* session */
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
Hex.attach(run.hex,{stage:hexStage,ban:hexBan})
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
