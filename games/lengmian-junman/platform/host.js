;(()=>{
  const {list,preview,single,runtime}=/* config */
  const Hex=Adventure.hex
  const HEX_BAN={'next-stop':['sugar']}
  const pages=new Map()
  window.registerLevel=(id,page)=>pages.set(id,page)
  const root=document.querySelector('main')
  const param=new URL(location.href).searchParams.get('practice')
  const practice=!preview&&/^(boss|[1-6])$/.test(param)?param:null
  const key='junman.v1:'+location.pathname
  let run,active,frame,debug,storage=true,snapshot=null,hexOpen=null,hexBusy=false
  function restore(){
    snapshot=localStorage.getItem(key)
    if(snapshot!==null)return JSON.parse(snapshot)
    // Migrate only the corresponding installation, leaving the original save intact.
    const url=new URL(location.href)
    const offline='/output/offline/'+encodeURIComponent('冷面俊男历险记-离线版.html')
    if(url.pathname.endsWith(offline))url.pathname=url.pathname.slice(0,-offline.length)+'/倒悬街区-离线试玩.html'
    else if(url.pathname.endsWith('/output/web/index.html'))url.pathname=url.pathname.replace(/output\/web\/index\.html$/,'dist/index.html')
    else return null
    return JSON.parse(localStorage.getItem('junman.v1:'+url.pathname))
  }
  async function persist(state,keepFrame=false){
    run=state
    if(preview||practice||!storage)return true
    // Normal transitions detach the old frame before waiting for another tab.
    if(!keepFrame)screen('正在保存…')
    function write(){
      if(localStorage.getItem(key)!==snapshot)return false
      // Even a new adventure with the same hero must have a distinct revision.
      const revision=crypto.getRandomValues(new Uint32Array(4)).join('-')
      const data=JSON.stringify({...run,revision})
      localStorage.setItem(key,data)
      snapshot=data
      return true
    }
    try{
      const saved=navigator.locks?await navigator.locks.request(key,write):write()
      if(!saved){
        screen('其他页面已更新存档')
        element('p','已停止保存，重新加载可读取最新进度。')
        button('重新加载',()=>location.reload()).focus()
        return false
      }
    }catch{storage=false}
    return true
  }
  async function save(state,proceed){
    if(await persist(state))proceed()
  }
  function element(tag,text,parent=root){
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  function screen(title){
    closeHex()
    frame=active=null
    root.replaceChildren()
    element('h1',title)
    if(!storage)element('p','浏览器未开放存储，进度仅保留到本页关闭')
  }
  function button(text,fn,parent){
    const b=element('button',text,parent)
    b.onclick=()=>{if(b.isConnected)fn()}
    return b
  }
  function summary(){
    const s=Adventure.stats(run)
    element('p',Adventure.roster[run.hero].name+' · Lv.'+s.level+' · 生命 '+run.hp+'/'+s.maxHp+' · 经验 '+run.xp)
    if(run.hex)element('p','本关海克斯 '+run.hex.active.length+' / '+Hex.MAX_ACTIVE+' · 本轮永久保留 '+run.hex.kept.length+' · 幸运 '+(run.hex.luck||0))
  }
  function select(){
    screen(preview?(single?'单关试玩 · ':'单关调试 · ')+list[0].title:'冷面俊男历险记')
    if(!preview)element('p','选一位冒险者，连闯 '+list.length+' 关 · 拾取海克斯发球三选一 · 每关首领后永久保留 1 张 · 途中不能换人')
    else element('p',single?'1 级满血开局 · 无前关强化 · 不影响冒险存档':'选择冒险者 · 本轮途中不能更换')
    let lv,energy,invincible,infinite
    if(preview&&!single){
      const tools=element('section','')
      function option(label,values){
        const field=element('label',label+' ',tools)
        const sel=element('select','',field)
        for(const v of values)element('option',v,sel)
        return sel
      }
      lv=option('等级',[1,3,5,10,20])
      energy=option('能量',[0,50,100])
      function toggle(text){
        const label=element('label',text,tools)
        const input=element('input','',label)
        input.type='checkbox'
        return input
      }
      invincible=toggle('无敌')
      infinite=toggle('无限能量')
    }
    const row=element('section','')
    for(const [id,f] of Object.entries(Adventure.roster)){
      const b=button('',()=>{
        const start=Adventure.begin(id,list[0].id)
        if(preview&&!single){
          start.xp=(Number(lv.value)-1)*40
          start.hp=Adventure.stats(start).maxHp
          debug={energy:infinite.checked?100:Number(energy.value),invincible:invincible.checked,infinite:infinite.checked}
        }
        save(start,play)
      },row)
      b.className='card';b.style.setProperty('--accent',f.color)
      const pic=element('span','',b)
      const [x,y,w]=f.crop
      pic.style.backgroundImage='url('+f.image+')'
      pic.style.backgroundSize=360/w*100+'%'
      pic.style.backgroundPosition=x/(360-w)*100+'% '+y/(240-w)*100+'%'
      element('strong',f.name,b)
      element('small','专属 · '+f.trait,b)
      element('small',f.desc,b)
    }
    element('p','J 普攻　U / I / O 主动技能　F 回牙 / 捆绑　K 大招')
    row.firstChild.focus({preventScroll:true})
  }
  function home(){
    if(!run||preview)return select()
    if(run.hex?.pending)return play()
    if(run.pending)return reward()
    screen(run.done?'冒险完成':'继续冒险')
    summary()
    if(run.boons.length)element('p',run.boons.map(id=>Adventure.upgrades[id].split(' · ')[0]).join(' / '))
    if(run.hex?.kept.length)element('p','永久海克斯 · '+run.hex.kept.map(id=>Hex.card(id).name).join(' / '))
    if(run.hex?.active.length)element('p','本关海克斯 · '+run.hex.active.map(id=>Hex.card(id).name).join(' / '))
    if(!run.done)button('继续 · '+list.find(l=>l.id===run.stage).title,play).focus()
    button('新冒险',()=>{
      screen('开始新冒险？')
      element('p','选定新角色后，本轮存档将被替换。')
      button('重新选人',select)
      button('返回',home)
    })
  }
  function reward(){
    if(single){
      screen('单关试玩完成')
      summary()
      button('重新选人',home).focus()
      return
    }
    if(run.hex){
      screen('通关成功 · 保留一个海克斯')
      summary()
      element('p','本关临时海克斯将在下一关重置；可选择 1 张永久保留到整轮结束。之前保留的能力不占本关 4 格。')
      if(!run.hex.active.length)element('p','本关没有获得海克斯，可以直接继续冒险。')
      const row=element('section','')
      row.className='hex-reward'
      function settle(id){
        const next=Adventure.keepHex(run,id,list)
        if(!next)return
        save(next,next.done?home:play)
      }
      for(const id of run.hex.active){
        const card=Hex.card(id)
        const b=button(card.name+'｜'+card.effect,()=>settle(id),row)
        b.className='t'+card.tier
      }
      const skip=button(run.hex.active.length?'全部放生 · 继续冒险':'继续冒险',()=>settle(null),row)
      skip.className='hex-skip'
      row.firstChild.focus()
      return
    }
    screen('通关成功 · 选择一项强化')
    summary()
    element('p','强化持续本轮冒险，结算后回复 25 点生命')
    const row=element('section','')
    for(const [id,label] of Object.entries(Adventure.upgrades)){
      button(label,()=>{
        const next=Adventure.choose(run,id,list)
        save(next,next.done?home:play)
      },row)
    }
    row.firstChild.focus()
  }
  function closeHex(){
    if(!hexOpen)return
    document.removeEventListener('keydown',hexOpen.onKey,true)
    hexOpen.layer.remove()
    hexOpen=null
    sealGame(false)
  }
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  const beat=ms=>new Promise(done=>setTimeout(done,calm()?0:ms))
  // The game iframe spans the viewport under the popup: hand focus and pointer
  // input to the dialog while it is up, and give it back once the layer is gone.
  function sealGame(sealed){
    if(frame)frame.inert=sealed
  }
  const trace=line=>{if(Array.isArray(window.__hexTrace))window.__hexTrace.push(line)}
  async function dismissHex(){
    if(!hexOpen)return
    const layer=hexOpen.layer
    document.removeEventListener('keydown',hexOpen.onKey,true)
    hexOpen=null
    layer.classList.add('hex-closing')
    await beat(230)
    layer.remove()
    sealGame(false)
  }
  function markChoice(id,label){
    if(!hexOpen)return
    const layer=hexOpen.layer
    layer.classList.add('hex-locking')
    const target=layer.querySelector('.hex-choice[data-hex-id="'+id+'"]')
    if(!target)return
    target.classList.add('hex-picked')
    const stamp=element('b',label,target)
    stamp.className='hex-stamp'
    stamp.setAttribute('aria-hidden','true')
  }
  function announceHex(cardId,tag){
    const card=Hex.card(cardId)
    if(!card)return
    for(const old of document.querySelectorAll('.hex-toast-wrap'))old.remove()
    const wrap=element('div','',document.body)
    wrap.className='hex-toast-wrap'
    const node=element('div','',wrap)
    node.className='hex-toast t'+card.tier
    node.setAttribute('role','status')
    element('span',tag,node)
    element('strong',card.name,node)
    setTimeout(()=>wrap.remove(),calm()?1400:1750)
  }
  function sparkle(card,parent){
    if(card.tier!==2)return
    for(const [cls,glyph] of [['s1','✦'],['s2','✧']]){
      const spark=element('i',glyph,parent)
      spark.className='hex-spark '+cls
      spark.setAttribute('aria-hidden','true')
    }
  }
  function hexChoice(id,onPick,parent){
    const card=Hex.card(id)
    const choice=button('',onPick,parent)
    choice.className='hex-choice t'+card.tier
    choice.dataset.hexId=id
    choice.setAttribute('aria-label',card.name+'：'+card.effect)
    element('strong',card.name,choice)
    element('small',card.kind+' · '+card.effect,choice)
    sparkle(card,choice)
    return choice
  }
  function showHex(){
    if(hexOpen||!run?.hex?.pending)return
    hexBusy=false
    const pending=run.hex.pending
    sealGame(true)
    trace('show '+pending.offer.join('/')+(pending.pick?' pick='+pending.pick:''))
    const layer=element('div','',document.body)
    layer.className='hex-layer'
    layer.setAttribute('role','dialog')
    layer.setAttribute('aria-modal','true')
    layer.setAttribute('aria-labelledby','hex-title')
    const panel=element('section','',layer)
    panel.className='hex-panel'
    const eyebrow=element('p',pending.pick?'街区空投 · 满格替换':
      run.hex.active.length>=Hex.MAX_ACTIVE?'街区空投 · 已满 '+Hex.MAX_ACTIVE+' 格':
      '街区空投 · 本关第 '+(run.hex.active.length+1)+' / '+Hex.MAX_ACTIVE+' 格',panel)
    eyebrow.className='hex-eyebrow'
    const title=element('h1',pending.pick?'满 '+Hex.MAX_ACTIVE+' 格了，换哪一张？':'海克斯发球拆开了！',panel)
    title.id='hex-title'
    let onKey,focusTarget
    if(pending.pick){
      const fresh=Hex.card(pending.pick)
      element('p','新海克斯要占一格。从下面已拥有的 '+Hex.MAX_ACTIVE+' 张里选 1 张替换掉，被替换的这张本关失效。',panel).className='hex-copy'
      const chip=element('p','',panel)
      chip.className='hex-new t'+fresh.tier
      element('span','新',chip)
      element('strong',fresh.name,chip)
      element('small',fresh.kind+' · '+fresh.effect,chip)
      sparkle(fresh,chip)
      const grid=element('div','',panel)
      grid.className='hex-grid hex-swap'
      for(const id of run.hex.active)hexChoice(id,()=>replaceHex(id),grid)
      const drop=button('放弃这张 · 不替换',()=>discardPick(),panel)
      drop.className='hex-discard'
      element('p','键盘按 1 - 4 选择要替换掉的海克斯；Esc 放弃这张',panel).className='hex-hint'
      onKey=event=>{
        if(event.repeat||event.metaKey||event.ctrlKey||event.altKey)return
        if(event.code==='Escape'){
          event.preventDefault()
          event.stopPropagation()
          discardPick()
          return
        }
        const index=['Digit1','Digit2','Digit3','Digit4'].indexOf(event.code)
        if(index<0||!run.hex.active[index])return
        event.preventDefault()
        event.stopPropagation()
        replaceHex(run.hex.active[index])
      }
      focusTarget=grid.firstChild
    }else{
      element('p','三选一，立刻生效；Boss 后本关未保留的能力会清空。',panel).className='hex-copy'
      const stage=Math.max(1,list.findIndex(item=>item.id===run.stage)+1)
      const available=Hex.availableTiers(run.hex,stage,HEX_BAN[run.stage])
      const chances=Hex.tierChances(run.hex.luck,available).map(n=>Math.round(n*100))
      const locked=Hex.tiers.filter((name,tier)=>!available[tier])
      element('p','本抽品质权重　普通 '+chances[0]+'% · 黄金 '+chances[1]+'% · 棱彩 '+chances[2]+'%'+
        (locked.length?'（'+locked.join('、')+'暂无可抽卡；':'（')+'该档可抽卡不足 3 张时向下顺延补位）'+
        (run.hex.luck?'　幸运 '+run.hex.luck:''),panel).className='hex-odds'
      const grid=element('div','',panel)
      grid.className='hex-grid'
      for(const id of pending.offer)hexChoice(id,()=>takeHex(id),grid)
      if(run.hex.dice>0){
        const again=button('重抽三张 · 消耗 1 颗重抽骰（剩 '+run.hex.dice+'）',()=>rerollHex(),panel)
        again.className='hex-reroll'
      }
      element('p','键盘按 1 / 2 / 3，也可点击或触摸选择'+(run.hex.dice>0?'；按 R 重抽':''),panel).className='hex-hint'
      onKey=event=>{
        if(event.repeat||event.metaKey||event.ctrlKey||event.altKey)return
        if(event.code==='KeyR'&&run.hex.dice>0){
          event.preventDefault()
          event.stopPropagation()
          rerollHex()
          return
        }
        const index=['Digit1','Digit2','Digit3'].indexOf(event.code)
        if(index<0||!pending.offer[index])return
        event.preventDefault()
        event.stopPropagation()
        takeHex(pending.offer[index])
      }
      focusTarget=grid.firstChild
    }
    document.addEventListener('keydown',onKey,true)
    hexOpen={layer,onKey}
    focusTarget.focus()
  }
  async function rerollHex(){
    trace('reroll busy='+hexBusy+' dice='+run?.hex?.dice)
    if(!hexOpen||hexBusy||!run?.hex?.pending||run.hex.dice<=0)return
    const stage=Math.max(1,list.findIndex(item=>item.id===run.stage)+1)
    const next=Adventure.rerollHex(run,stage,undefined,HEX_BAN[run.stage])
    if(!next)return
    hexBusy=true
    try{
      hexOpen.layer.classList.add('hex-rerolling')
      const [saved]=await Promise.all([persist(next,true),beat(200)])
      if(!saved){
        closeHex()
        return
      }
      if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-sync',hex:next.hex},'*')
      closeHex()
      showHex()
    }finally{hexBusy=false}
  }
  async function takeHex(id){
    trace('take '+id+' open='+!!hexOpen+' busy='+hexBusy)
    if(!hexOpen||hexBusy||run?.hex?.pending?.pick)return
    const next=Adventure.pickHex(run,id)
    if(!next)return
    hexBusy=true
    try{
      markChoice(id,next.hex.pending?.pick?'到手！':'拿下！')
      const [saved]=await Promise.all([persist(next,true),beat(430)])
      if(!saved){
        closeHex()
        return
      }
      if(next.hex.pending?.pick){
        await dismissHex()
        showHex()
        return
      }
      await dismissHex()
      announceHex(id,'海克斯生效')
      if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-apply',hex:next.hex,cardId:id},'*')
      frame?.contentWindow?.focus()
    }finally{hexBusy=false}
  }
  async function replaceHex(removeId){
    trace('replace '+removeId+' busy='+hexBusy)
    if(!hexOpen||hexBusy||!run?.hex?.pending?.pick)return
    const cardId=run.hex.pending.pick
    const next=Adventure.replaceHex(run,removeId)
    if(!next)return
    hexBusy=true
    try{
      markChoice(removeId,'换掉！')
      const [saved]=await Promise.all([persist(next,true),beat(430)])
      if(!saved){
        closeHex()
        return
      }
      await dismissHex()
      announceHex(cardId,'海克斯生效')
      if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-apply',hex:next.hex,cardId},'*')
      frame?.contentWindow?.focus()
    }finally{hexBusy=false}
  }
  async function discardPick(){
    trace('discard busy='+hexBusy)
    if(!hexOpen||hexBusy||!run?.hex?.pending?.pick)return
    const next=Adventure.discardHex(run)
    if(!next)return
    hexBusy=true
    try{
      if(!await persist(next,true)){
        closeHex()
        return
      }
      await dismissHex()
      cancelHex()
    }finally{hexBusy=false}
  }
  function cancelHex(){
    if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-cancel'},'*')
    frame?.contentWindow?.focus()
  }
  async function requestHex(){
    if(hexOpen)return
    if(run?.hex?.pending)return showHex()
    const stage=Math.max(1,list.findIndex(item=>item.id===run?.stage)+1)
    const next=run?Adventure.offerHex(run,stage,undefined,HEX_BAN[run?.stage]):null
    if(!next)return cancelHex()
    if(!await persist(next,true))return closeHex()
    showHex()
  }
  async function pickupHex(msg){
    if(msg.item!=='dice'||!run?.hex)return
    const next=Adventure.addHexDice(run)
    if(!next)return
    if(!await persist(next,true))return
    frame?.contentWindow?.postMessage({type:'hex-sync',hex:next.hex},'*')
  }
  function failure(title){
    screen(title)
    button('重试本关',play).focus()
    button(preview&&!single?'返回调试':'返回菜单',home)
  }
  async function failRun(title){
    const next=Adventure.retryHex(run)
    if(next!==run&&!await persist(next,true))return
    failure(title)
  }
  function play(){
    const item=list.find(l=>l.id===run.stage)
    screen(item.title)
    button('取消加载',home)
    const session=active={}
    function start(){
      if(session!==active)return
      if(!pages.has(item.id))return failure('关卡加载失败')
      frame=document.createElement('iframe')
      frame.title=item.title
      frame.sandbox='allow-scripts'
      const init=JSON.stringify({run,debug,practice,preview:preview&&!single}).replaceAll('<','\\u003c')
      frame.srcdoc=pages.get(item.id).replace('/* runtime */',()=>{
        const shared='const Hex=('+createHex.toString()+')();\n'+
          'const Adventure=('+createAdventure.toString()+')('+JSON.stringify(Adventure.roster)+',Hex)'
        return shared+';\n'+runtime.replace('/* session */',()=>init+'\nHex.attach(run.hex)')
      })
      frame.onload=()=>{
        if(active!==session)return
        if(run.hex?.pending)showHex()
        else frame.contentWindow.focus()
      }
      root.replaceChildren(frame)
      frame.focus()
    }
    if(pages.has(item.id))return start()
    const script=document.createElement('script')
    script.src='./'+item.file
    script.onload=script.onerror=()=>{script.remove();start()}
    document.head.append(script)
  }
  addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return
    const msg=e.data
    if(msg?.type==='exit')return home()
    if(msg?.type==='error')return failRun('关卡运行出错')
    if(msg?.type==='lose')return failRun('挑战失败')
    if(msg?.type==='hex-open')return requestHex()
    if(msg?.type==='hex-pickup')return pickupHex(msg)
    if(msg?.type!=='win'||practice)return
    const next=Adventure.clear(run,msg,list.find(l=>l.id===run.stage).maxKills)
    if(!next)return failRun('关卡结算数据无效')
    save(next,reward)
  })
  addEventListener('DOMContentLoaded',()=>{
    if(practice){run=Adventure.begin(Object.keys(Adventure.roster)[0],list[0].id);play();return}
    if(!preview){
      try{
        const state=restore()
        if(Adventure.valid(state,list)){
          run=Adventure.resume(state,list)
          if(snapshot===null||run!==state)return save(run,home)
        }
      }catch{storage=false}
    }
    home()
  })
})()
