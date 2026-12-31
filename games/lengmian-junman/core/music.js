// Original procedural arcade score. All motifs, progression and timbres authored
// for this game. No external audio assets. PCM loops use sample-aligned beats.
function createGameMusic(){
  const songs={
    menu:{bpm:100,key:0,minor:false,roots:[0,9,5,7],lead:[[0,4,7,9,7,4],[2,5,9,7,5,2],[4,7,12,9,7,4],[2,5,7,11,7,2]]},
    'upside-down-street':{bpm:124,key:2,minor:false,roots:[0,5,9,7],lead:[[0,4,7,4,9,7],[5,7,9,12,9,7],[9,12,14,12,16,12],[7,11,14,11,7,2]]},
    'carrot-rescue':{bpm:112,key:5,minor:false,roots:[0,0,5,7],lead:[[0,7,4,0,4,7],[9,7,4,2,0,7],[5,9,12,9,7,5],[7,11,14,7,5,2]]},
    'next-stop':{bpm:120,key:-2,minor:true,roots:[0,8,3,10],lead:[[0,3,7,10,7,3],[8,12,15,12,10,8],[3,7,10,12,10,7],[10,14,17,14,10,5]]},
    'gold-coast':{bpm:116,key:7,minor:false,roots:[0,7,9,5],lead:[[0,4,7,12,9,7],[7,11,14,11,9,7],[9,12,16,14,12,9],[5,9,12,9,7,4]]},
    'mushroom-street':{bpm:98,key:-5,minor:true,roots:[0,5,8,7],lead:[[0,3,7,10,7,3],[5,8,12,15,12,8],[8,12,15,17,15,12],[7,10,14,10,7,2]]},
    boss:{bpm:144,key:0,minor:true,roots:[0,8,5,7],lead:[[0,7,12,10,7,3],[8,12,15,12,8,7],[5,8,12,15,12,8],[7,10,14,17,14,7]]}
  }
  const cache=new Map(),tau=2*Math.PI,rate=24000
  const freq=n=>440*2**((n-69)/12)
  function render(ctx,id){
    if(cache.has(id))return cache.get(id)
    const s=songs[id]||songs.menu,step=Math.round(rate*60/s.bpm/4),bar=step*16,n=bar*8
    const buf=ctx.createBuffer(2,n,rate),l=buf.getChannelData(0),r=buf.getChannelData(1)
    const add=(start,len,midi,amp,kind,pan=0)=>{
      const end=Math.min(n,start+len),hz=freq(midi),a=Math.min(len*.17,rate*.012),release=Math.min(len*.32,rate*.12),p=tau*hz/rate
      for(let i=start;i<end;i++){
        const j=i-start,env=Math.min(1,j/Math.max(1,a),(len-j)/Math.max(1,release)),t=j*p
        const w=kind==='bass'?Math.sin(t)*.86+Math.sin(t*2)*.13:
          kind==='pad'?Math.sin(t)*.73+Math.sin(t*2)*.17+Math.sin(t*3)*.06:
          Math.sin(t)*.75+Math.sin(t*2)*.17+Math.sin(t*3)*.07
        const v=w*Math.max(0,env)*amp
        l[i]+=v*(1-pan);r[i]+=v*(1+pan)
      }
    }
    const drum=(start,kind,amp)=>{
      const len=Math.round(rate*(kind==='kick'?.19:kind==='tap'?.105:.055)),end=Math.min(n,start+len)
      let seed=(start+19)|0,old=0
      for(let i=start;i<end;i++){
        const t=(i-start)/rate
        seed=(Math.imul(seed,1664525)+1013904223)|0
        const noise=(seed>>>0)/2147483648-1
        old+=.22*(noise-old)
        const osc=kind==='kick'?Math.sin(tau*(49*t+48*(1-Math.exp(-25*t))/25))*Math.exp(-23*t):
          kind==='tap'?(Math.sin(tau*185*t)*.68+old*.32)*Math.exp(-36*t):
          (noise-old)*Math.exp(-75*t)*.34
        const v=osc*amp*Math.min(1,t/.002)
        l[i]+=v;r[i]+=v
      }
    }
    for(let b=0;b<8;b++){
      const root=s.roots[b%4],base=b*bar,tonic=48+s.key+root,minor=s.minor?[0,3,5].includes(root):[2,4,9].includes(root)
      for(const [j,iv] of [0,minor?3:4,7].entries())add(base,bar-2*step,tonic+12+iv,.021,'pad',(j-1)*.22)
      const bassPattern=id==='boss'?[0,3,6,8,11,14]:id==='carrot-rescue'?[0,6,8,14]:[0,4,8,12]
      bassPattern.forEach((beat,j)=>add(base+beat*step,Math.round(step*(id==='boss'?2.3:3.2)),tonic+(j%2?7:0),.105,'bass',-.08))
      const melody=s.lead[b%4]
      const notes=id==='carrot-rescue'?[0,3,6,8,11,14]:id==='next-stop'?[1,3,6,9,11,14]:[0,2,5,8,10,13]
      notes.forEach((beat,j)=>{
        const midi=60+s.key+melody[j]
        add(base+beat*step,Math.round(step*(id==='carrot-rescue'?1.55:j===5?2.55:1.75)),midi,.105,'lead',.16)
        // Delayed soft echo, not a simultaneous duplicate voice.
        if(j%2===0)add(base+(beat+1)*step,Math.round(step*1.5),midi,.018,'lead',-.24)
      })
      if(id!=='menu'){
        ;(id==='boss'?[0,6,8,10]:[0,8]).forEach(x=>drum(base+x*step,'kick',.13))
        ;[4,12].forEach(x=>drum(base+x*step,'tap',.075))
        ;[2,6,10,14].forEach(x=>drum(base+x*step,'hat',.028))
      }
    }
    // Deterministic headroom and exact zero edges; no click on loop wraps.
    const edge=Math.round(rate*.018)
    for(let i=0;i<n;i++){const f=Math.min(1,i/edge,(n-1-i)/edge);l[i]=Math.tanh(l[i])*.72*f;r[i]=Math.tanh(r[i])*.72*f}
    cache.set(id,buf);return buf
  }
  let ctx,voice=null,wanted='menu',offset=0,enabled=true,paused=false
  function stop(keep=false){
    if(!voice)return
    const now=ctx.currentTime,v=voice
    if(keep)offset=(v.offset+Math.max(0,now-v.start))%v.node.buffer.duration
    try{v.gain.gain.cancelScheduledValues(now);v.gain.gain.setValueAtTime(v.gain.gain.value,now);v.gain.gain.linearRampToValueAtTime(0,now+.075);v.node.stop(now+.08)}catch{try{v.node.disconnect()}catch{}}
    voice=null
  }
  function start(){
    if(!ctx||ctx.state!=='running'||!enabled||paused||!wanted||document.hidden||voice)return
    try{
      const buf=render(ctx,wanted),node=ctx.createBufferSource(),gain=ctx.createGain(),now=ctx.currentTime+.085
      node.buffer=buf;node.loop=true
      gain.gain.value=0;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.66,now+.09)
      node.connect(gain).connect(ctx.destination);node.start(now,offset%buf.duration)
      node.onended=()=>{node.disconnect();gain.disconnect()}
      voice={node,gain,start:now,offset:offset%buf.duration,id:wanted}
    }catch{/* Unsupported or interrupted audio must never block the battle. */}
  }
  function unlock(){
    try{
      if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio()}
      if(ctx.state==='running'){start();return}
      ctx.resume().then(()=>{start()},()=>{})
    }catch{}
  }
  function track(id){
    if(id===wanted){start();return}
    stop(false);wanted=id;offset=0;paused=false;start()
  }
  function pause(){paused=true;stop(true)}
  function resume(){paused=false;start()}
  function setEnabled(on){enabled=!!on;if(!enabled)stop(true);else if(ctx)unlock()}
  addEventListener('visibilitychange',()=>document.hidden?stop(true):start())
  addEventListener('pagehide',()=>stop(false))
  return {track,pause,resume,setEnabled,unlock,get enabled(){return enabled},get current(){return voice?.id||null},get wanted(){return wanted}}
}
