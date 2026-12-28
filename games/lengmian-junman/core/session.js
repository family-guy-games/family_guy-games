const {run,practice,preview,debug}=/* session */
Object.freeze(run.boons)
Object.freeze(run.completed)
if(run.hex){
  Object.freeze(run.hex.active)
  Object.freeze(run.hex.kept)
  if(run.hex.pending)Object.freeze(run.hex.pending.offer)
  if(run.hex.pending)Object.freeze(run.hex.pending)
  Object.freeze(run.hex)
}
Object.freeze(run)
function send(type,kills,hp){
  parent.postMessage({type,kills,hp},'*')
}
addEventListener('error',()=>send('error'))
addEventListener('unhandledrejection',()=>send('error'))
