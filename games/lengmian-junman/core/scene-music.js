// Only the active game iframe sends state changes to its single host soundtrack.
const SceneMusic=(()=>{
  let muted=audioPrefs.music===false,sfxMuted=audioPrefs.sfx===false,last=''
  const post=(type,fields={})=>parent.postMessage({type,...fields},'*')
  function sync(paused,boss){
    const state=paused?'pause':boss?'boss':'stage'
    if(state===last)return
    last=state;post('music-state',{state})
  }
  function toggle(){muted=!muted;post('music-toggle',{enabled:!muted})}
  function setSfx(on){sfxMuted=!on;post('sfx-setting',{enabled:!!on})}
  // Direct practice links may have no host button gesture before entering the game.
  addEventListener('pointerdown',()=>post('music-gesture'),{capture:true,once:true})
  addEventListener('keydown',()=>post('music-gesture'),{capture:true,once:true})
  addEventListener('message',e=>{if(e.source===parent&&e.data?.type==='music-setting')muted=!e.data.enabled})
  function draw(ctx,x=416,y=125){
    ctx.save();ctx.beginPath();ctx.arc(x,y,26,0,Math.PI*2);ctx.fillStyle='#16132d';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff7e1';ctx.stroke()
    ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=muted?'#ff657e':'#80ffe0';ctx.fillText('♪',x,y+1)
    if(muted){ctx.beginPath();ctx.moveTo(x-12,y-12);ctx.lineTo(x+12,y+12);ctx.strokeStyle='#ff657e';ctx.lineWidth=4;ctx.stroke()}
    ctx.restore()
  }
  return {sync,toggle,setSfx,draw,get muted(){return muted},get sfxMuted(){return sfxMuted}}
})()
