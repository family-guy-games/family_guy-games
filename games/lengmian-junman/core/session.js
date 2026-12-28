const {run,practice,preview,debug}=/* session */
Object.freeze(run.boons)
Object.freeze(run.completed)
if(run.bossEscaped)Object.freeze(run.bossEscaped)
if(run.hex){
  Object.freeze(run.hex.active)
  Object.freeze(run.hex.kept)
  if(run.hex.stacks)Object.freeze(run.hex.stacks)
  if(run.hex.pending)Object.freeze(run.hex.pending.offer)
  if(run.hex.pending)Object.freeze(run.hex.pending)
  Object.freeze(run.hex)
}
if(run.skillLevels)Object.freeze(run.skillLevels)
if(run.skillPending){
  Object.freeze(run.skillPending.offer)
  Object.freeze(run.skillPending)
}
Object.freeze(run)
function send(type,kills,hp,bossEscaped){
  parent.postMessage({type,kills,hp,bossEscaped},'*')
}
addEventListener('error',()=>send('error'))
addEventListener('unhandledrejection',()=>send('error'))
