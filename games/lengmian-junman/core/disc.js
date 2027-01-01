// Shared logical coordinates: no input zone overlaps a neighboring skill.
// All actions still pass through each level's normal press/release path.
const Disc=(()=>{
  const x=153,y=601,r=93,dead=18
  const slots={punch:[975,518,98,92],kick:[1086,496,98,92],step:[1197,494,98,92],field:[866,627,98,100],back:[972,627,98,100],attack:[1100,610,142,114],jump:[1225,622,98,100]}
  const ids=k=>k==='jab'?'attack':['book','tooth','lasso'].includes(k)?'back':k
  const wheel=(px,py)=>Math.hypot(px-x,py-y)<=r
  function direction(px,py){
    const dx=px-x,dy=py-y
    if(dy>dead&&dy>Math.abs(dx))return 'crouch'
    if(Math.abs(dx)>dead&&Math.abs(dx)>=Math.abs(dy))return dx>0?'right':'left'
    return 'neutral'
  }
  function disc(c,held){
    c.save();c.lineWidth=4;c.strokeStyle='#fff9e8';c.fillStyle='#171329bb'
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke()
    c.beginPath();c.arc(x,y,r-9,0,Math.PI*2);c.lineWidth=1.5;c.strokeStyle='#fff9e870';c.stroke()
    c.translate(x+(held('right')?43:held('left')?-43:0),y+(held('crouch')?43:0))
    c.beginPath();c.arc(0,0,36,0,Math.PI*2)
    c.fillStyle='#63ffcbf5';c.fill();c.lineWidth=4;c.strokeStyle='#10122d';c.stroke()
    c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fillStyle='#10122d';c.fill();c.restore()
  }
  const shapes=new Map()
  // Composite the whole key once, so overlapping fills stay translucent.
  let layer
  // Draw directly in logical canvas space; skill art must never gate scene loading.
  function button(target,key,{color,name='',off=false,on=false,progress=null,caption='',blade=false}={}){
    const k=ids(key), [cx,cy,w,h]=slots[k], W=w*.86,H=h*.86
    const dark='#18132b',white='#fff9ed',dim='#a69fbd'
    const accent={attack:'#ffda36',jump:'#50ffcb',back:'#67ffc7',field:'#ff69bb',step:'#6beaff',kick:'#ff8643',punch:'#ffbc56'}[k]||color
    const solid=!off&&(k==='attack'||k==='jump'),fg=off?dim:solid?dark:white
    if(!layer){
      layer=document.createElement('canvas')
      layer.width=168;layer.height=144
    }
    const c=layer.getContext('2d')
    c.clearRect(0,0,168,144)
    const phase=on?1:.5+.5*Math.sin(performance.now()*.006+cx)
    c.save();c.translate(84,72);c.transform(1,0,-.07,1,0,0)
    c.lineJoin='round';c.lineCap='round'
    const panel=(inset,y,fill,edge,line)=>{
      c.beginPath();c.roundRect(-W/2+inset,-H/2+inset+y,W-2*inset,H-2*inset,16-inset)
      c.fillStyle=fill;c.fill();c.lineWidth=line;c.strokeStyle=edge;c.stroke()
    }
    panel(0,4,'#100c23',dark,5)
    panel(1,0,solid?accent:'#211932',off?'#877e95':dark,4)
    panel(5,0,solid?accent:off?'#29243e':'#302140',off?'#655777':solid?white:accent,on?4:2)
    c.save();c.translate(0,caption?-9:0)
    if(caption)c.scale(.8,.8)
    function shape(path,fill=fg,edge=solid?white:dark,width=2){
      if(!shapes.has(path))shapes.set(path,new Path2D(path))
      const v=shapes.get(path)
      if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(v)}
      c.fillStyle=fill;c.fill(v)
    }
    if(!off&&!solid){
      const glow=c.createRadialGradient(0,0,2,0,0,36)
      glow.addColorStop(0,accent+'c0');glow.addColorStop(1,accent+'00')
      c.globalAlpha=.6+.4*phase;c.fillStyle=glow;c.fillRect(-36,-36,72,72);c.globalAlpha=1
    }
    if(k==='jump'){
      shape('M-25 0L0 -26L25 0H14V15H-14V0ZM-19 19H19V24H-19Z',fg,white,4)
    }else if(k==='step'){
      for(let i=-1;i<=1;i++){c.save();c.translate(i*17,0)
        shape('M-12 -17H0L14 0L0 17H-12L1 0Z',off?dim:i===1?white:accent,'#142543',3);c.restore()}
    }else if(k==='field'){
      shape('M0 -28L-17 4H-4L-10 28L19 -8H5L12 -28Z',off?'#c485aa':accent)
    }else if(k==='back'){
      if(key==='book'&&(!blade||caption==='海克斯'))shape('M-24 -19L0 -14L24 -19V19L0 24L-24 19ZM-2 -11V20H2V-11Z')
      else if(blade||key==='lasso')shape('M-6 12C-44 -10 8 -39 23 -18C38 5 6 23 -7 16L-17 28L-22 23ZM0 9C23 17 33 -22 11 -17C-8 -15 -22 -3 0 9Z')
      else shape('M0 -16C-22 -26 -25 -8 -16 12Q-10 31 -6 17Q0 -1 6 17Q12 32 17 10C26 -12 20 -27 0 -16Z')
    }else if(blade){
      c.rotate(k==='attack'?0:k==='punch'?-.7:.68)
      if(!off)shape('M-32 15Q-27 -19 25 -31Q-15 -12 -32 15Z',solid?white:accent,null)
      shape('M-26 21L-16 11L-22 4L-18 0L-12 5L14 -22L28 -27L22 -13L-5 12L0 18L-5 22L-11 16L-21 27Z')
      if(k==='punch')shape('M-22 -18L-30 7L-25 5ZM13 22L26 1L22 21Z',fg,null)
      if(k==='kick')shape('M30 -11Q35 18 -9 29Q27 13 30 -11Z',fg,null)
    }else if(k==='kick'){
      if(!off)shape('M-34 20Q-7 19 29 -28Q20 17 -34 20Z',accent,null)
      shape('M-21 2L-9 -8L-3 -4L10 -15L20 -16L24 -9L12 -2L1 10L-9 14Z',off?dim:'#ffad64',dark,4)
      if(!off)shape('M15 -27L22 -21L29 -25L27 -18L35 -15L25 -12Z',white,null)
    }else{
      if(k==='punch'){
        c.rotate(-.35);c.scale(.81,.81)
        if(!off)shape('M-23 30Q-45 0 -21 -27L-25 0L-12 -16L-15 12L-5 26L-6 37Z',accent,null)
      }else c.scale(1.13,1.13)
      shape('M-24 -10L-17 -10L-12 0H10V-3H-12V-21H-5V-9H-2V-25H5V-9H8V-22H15V-9H18V-17H25V2L14 16H-10L-24 1ZM-10 19H14V25H-10Z',off?dim:solid?dark:'#ffb347',solid?white:dark,3)
      if(!off&&!solid)shape('M18 -32L23 -25L35 -29L29 -20L35 -15L23 -16Z',white,null)
    }
    c.restore()
    if(progress!=null){c.fillStyle=dark;c.fillRect(-W/2+9,H/2-9,W-18,5);c.fillStyle='#ffe047';c.fillRect(-W/2+9,H/2-9,(W-18)*Math.max(0,Math.min(1,progress)),5)}
    c.restore()
    target.save()
    target.globalAlpha*=on?.96:progress!=null||caption==='拾取'?.88:off?.54:.66
    target.translate(cx,cy+(on?4:0))
    target.scale(.85,.85)
    target.drawImage(layer,-84,-72)
    // Caption is painted on the real game canvas at the same transformed
    // location as its key, not an invisible duplicate or a test-only label.
    if(caption){
      target.transform(1,0,-.07,1,0,0)
      target.font='900 17px system-ui'
      target.textAlign='center';target.textBaseline='middle'
      target.fillStyle=solid?dark:white
      target.fillText(caption,0,H/2-17,W-14)
    }
    target.restore()
  }
  function pad(key,name,color){const [x,y,w]=slots[ids(key)];return [key,x,y,w,'',name,color]}
  function inside(key,px,py){const [x,y,w,h]=slots[ids(key)];return Math.abs(px-x)<w/2&&Math.abs(py-y)<h/2}
  const frames=[
    [[26,42,178,204,102],[278,55,231,191,360],[549,66,201,180,623]],
    [[10,292,195,186,116],[252,300,276,178,366],[530,311,211,167,619]]
  ]
  const sheet=typeof Image==='function'?new Image():null
  if(sheet)sheet.src='/* crouchAtlas */'
  function kneel(c,p,held,ground,y,t,attack,collect){
    if(!Crouch.active(p,held,ground)||!sheet?.naturalWidth)return false
    const knight=run.hero==='maigei'
    if(!knight&&run.hero!=='lengmian-junman')return false
    const mode=collect?2:attack?1:0
    const [sx,sy,w,h,foot]=frames[+knight][mode],scale=knight ? .38 : .35
    const phase=attack?Math.max(0,Math.min(1,attack.life?attack.t/attack.life:attack.time?1-attack.left/attack.time:.5)):0
    const thrust=mode===1?Math.sin(Math.PI*phase):0
    c.save();c.translate(p.x,y);c.scale(p.dir||1,1)
    if((p.inv||p.immune)>0&&Math.sin(t*37)>0)c.globalAlpha*=.57
    c.rotate(mode===2 ? .055 : mode===1 ? .06*thrust : .018*Math.sin(t*5))
    c.drawImage(sheet,sx,sy,w,h,(sx-foot)*scale,-h*scale+1,w*scale,h*scale)
    if(thrust>.1){
      c.globalAlpha*=thrust;c.lineCap='round';c.strokeStyle=knight?'#73faff':'#ffe465';c.lineWidth=3
      c.beginPath();c.moveTo(27,-23);c.lineTo(40+thrust*32,-23);c.stroke()
      c.strokeStyle='#fff';c.lineWidth=1.5;c.beginPath();c.moveTo(34,-26);c.lineTo(48+thrust*34,-26);c.stroke()
    }
    c.restore();return true
  }
  function pose(c,held,x,y,ground,draw){c.save();try{draw()}finally{c.restore()}}
  return {slots,ids,wheel,direction,disc,button,pad,inside,pose,kneel}
})()
