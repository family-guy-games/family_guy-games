const {run:initialRun,practice,preview,debug,canPlayMini}=/* session */
function freezeRun(state){
  Object.freeze(state.boons)
  Object.freeze(state.completed)
  return Object.freeze(state)
}
let run=freezeRun(initialRun)
let resumeLevel=null
function openMini(background,onRevive){
  if(!canPlayMini||resumeLevel)return
  resumeLevel=onRevive
  parent.postMessage({type:'mini',background:background.getAttribute('src'),resume:!!onRevive},'*')
}
addEventListener('message',e=>{
  if(e.source!==parent||!resumeLevel||e.data?.type!=='revive')return
  run=freezeRun(e.data.run)
  const resume=resumeLevel
  resumeLevel=null
  resume()
})
function send(type,kills,hp){
  parent.postMessage({type,kills,hp},'*')
}
addEventListener('error',()=>send('error'))
addEventListener('unhandledrejection',()=>send('error'))
