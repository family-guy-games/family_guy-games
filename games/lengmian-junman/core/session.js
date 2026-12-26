const {run,practice,preview,debug,canPlayMini}=/* session */
Object.freeze(run.boons)
Object.freeze(run.completed)
Object.freeze(run)
// Custom defeat screens keep their local retries until the player chooses the bonus.
function openMini(background){
  if(canPlayMini)parent.postMessage({type:'mini',background:background.getAttribute('src')},'*')
}
function send(type,kills,hp){
  parent.postMessage({type,kills,hp},'*')
}
addEventListener('error',()=>send('error'))
addEventListener('unhandledrejection',()=>send('error'))
