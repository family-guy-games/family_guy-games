;(()=>{
  const {list,preview,single,runtime,minis,stickers}=/* config */
  const pages=new Map(),miniPages=new Map()
  const Hex=Adventure.hex
  const Training=Adventure.training
  const HEX_BAN={'next-stop':['sugar']}
  window.registerLevel=(id,page)=>pages.set(id,page)
  window.registerMiniGame=(id,page)=>miniPages.set(id,page)
  const root=document.querySelector('main')
  const music=createGameMusic(),audioKey='junman.audio.v1'
  let audioPrefs={music:true,sfx:true},sceneAudioState='stage'
  try{const saved=JSON.parse(localStorage.getItem(audioKey));if(saved)audioPrefs={music:saved.music!==false,sfx:saved.sfx!==false}}catch{}
  music.setEnabled(audioPrefs.music)
  const saveAudio=()=>{try{localStorage.setItem(audioKey,JSON.stringify(audioPrefs))}catch{}}
  addEventListener('pointerdown',()=>music.unlock(),{capture:true})
  addEventListener('keydown',()=>music.unlock(),{capture:true})
  function musicSetting(on){audioPrefs.music=!!on;music.setEnabled(on);saveAudio();try{frame?.contentWindow?.postMessage({type:'music-setting',enabled:on},'*')}catch{}}
  const param=new URL(location.href).searchParams.get('practice')
  const practice=!preview&&/^(boss|[1-6])$/.test(param)?param:null
  const key='junman.v1:'+location.pathname
  let miniBackground=null,suspended=null,remainingHp=0
  let run,active,frame,debug,storage=true,snapshot=null,miniChance=false,mini=false,hexOpen=null,hexBusy=false
  let stackTimer=0
  let rewardQueue=Promise.resolve()
  let screenEpoch=0
  function restore(){
    snapshot=localStorage.getItem(key)
    if(snapshot!==null)return JSON.parse(snapshot)
    // Migrate only the corresponding installation, leaving the original save intact.
    const url=new URL(location.href)
    // 这里匹配历史离线安装的存档路径；关卡改名不能改写这个旧文件名。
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
  // Removing the suspended iframe would discard the live level and its enemies.
  function clearScreen(keep=suspended){
    for(const node of [...root.children])if(node!==keep)node.remove()
  }
  function screen(title,followCanvas=false){
    music.track('menu');music.resume()
    sceneAudioState='stage'
    screenEpoch++
    closeLoader()
    closeHex()
    frame=active=null
    mini=false
    clearScreen()
    root.classList.toggle('follow-canvas',followCanvas)
    element('h1',title)
    if(!storage)element('p','浏览器未开放存储，进度仅保留到本页关闭')
  }
  let loader=null
  const loadingQuips=[
    '碳水正在加餐增胖 · NO CAP',
    '水水水水正在喝茶 · STAY CHILL',
    '俊男正在四处找厕所 · BRB',
    '凶鸡正在赢之 · LET’S GO',
    '麦给正在擦拭鞭子 · HOLD UP',
    '翘不惹正在偷偷练背 · LOW KEY',
    '蓝莓派正在发起离职申请 · I QUIT',
    '兔老大正在清点胡萝卜 · CHECK IT',
    '凶鸡正在打扫鸡窝 · HOME SWEET HOME',
    '胡萝卜正在排队下锅 · COOKIN’',
    '血条正在热身 · WARM UP',
    '冒险者正在系鞋带 · ONE SEC',
    '存档小精灵正在搬砖 · ON THE GRIND',
    '前方高能正在装可爱 · ACT NATURAL'
  ]
  let lastQuip=''
  function nextLoadingQuip(){
    let quip=lastQuip
    while(loadingQuips.length>1&&quip===lastQuip)quip=loadingQuips[Math.floor(Math.random()*loadingQuips.length)]
    lastQuip=quip
    return quip
  }
  function closeLoader(){
    if(!loader)return
    loader.close()
    loader=null
  }
  function serializeReward(task){
    rewardQueue=rewardQueue.then(task).catch(()=>{})
    return rewardQueue
  }
  function createLoader(title,onCancel,onArm,onReveal){
    closeLoader()
    const box=document.createElement('div')
    box.className='loading'
    box.tabIndex=-1
    box.setAttribute('role','dialog')
    box.setAttribute('aria-modal','true')
    box.setAttribute('aria-label','正在加载 '+title)
    const card=document.createElement('section')
    const head=document.createElement('h1')
    head.textContent=title
    const quip=document.createElement('p')
    quip.className='load-quip'
    quip.textContent=nextLoadingQuip()
    const stage=document.createElement('p')
    stage.className='load-stage'
    stage.textContent='关卡开场中…'
    const bar=document.createElement('div')
    bar.className='load-bar'
    bar.setAttribute('role','progressbar')
    bar.setAttribute('aria-label',title+' 加载进度')
    bar.setAttribute('aria-valuemin','0')
    bar.setAttribute('aria-valuemax','100')
    bar.setAttribute('aria-valuenow','0')
    const fill=document.createElement('i')
    bar.append(fill)
    const foot=document.createElement('div')
    foot.className='load-foot'
    const pct=document.createElement('span')
    pct.className='load-pct'
    pct.textContent='0%'
    const cancel=document.createElement('button')
    cancel.type='button'
    cancel.textContent='取消加载'
    foot.append(pct,cancel)
    card.append(head,quip,stage,bar,foot)
    box.append(card)
    document.body.append(box)
    root.inert=true
    box.focus({preventScroll:true})
    const started=performance.now()
    let value=0,crawl=0,timer=0,closed=false,done=false
    const ui={closed:false}
    function trap(event){
      if(closed)return
      if(event.code==='Tab'||event.target===cancel)return
      event.preventDefault()
      event.stopPropagation()
    }
    document.addEventListener('keydown',trap,true)
    document.addEventListener('keyup',trap,true)
    function paint(){
      const rounded=Math.round(value)
      fill.style.width=value+'%'
      pct.textContent=rounded+'%'
      bar.setAttribute('aria-valuenow',String(rounded))
    }
    function settle(){
      if(crawl){clearInterval(crawl);crawl=0}
    }
    ui.set=(next,text)=>{
      if(closed||done)return
      const number=Number(next)
      if(Number.isFinite(number))value=Math.max(value,Math.min(100,number))
      if(text)stage.textContent=text
      paint()
    }
    ui.crawl=text=>{
      if(closed||done)return
      if(text)stage.textContent=text
      if(crawl)return
      crawl=setInterval(()=>{
        if(closed||done)return
        value=Math.min(46,value+(46-value)*.05+.15)
        paint()
      },64)
    }
    ui.settle=settle
    ui.finish=()=>{
      if(closed||done)return
      done=true;settle();cancel.disabled=true
      value=100;paint()
      stage.textContent='灯光就位 · 开街！'
      box.classList.add('ready')
      const hold=Math.max(0,320-(performance.now()-started))
      timer=setTimeout(()=>{
        box.classList.add('done')
        root.inert=false
        onArm?.()
        timer=setTimeout(()=>{
          if(closed)return
          ui.close()
          onReveal?.()
        },260)
      },hold)
    }
    ui.close=()=>{
      if(closed)return
      closed=ui.closed=true;settle()
      clearTimeout(timer)
      document.removeEventListener('keydown',trap,true)
      document.removeEventListener('keyup',trap,true)
      box.remove()
      if(loader===ui){
        loader=null
        root.inert=false
      }
    }
    cancel.onclick=()=>{if(!closed&&!done)onCancel()}
    return ui
  }
  function button(text,fn,parent){
    const b=element('button',text,parent)
    b.onclick=()=>{if(b.isConnected)fn()}
    return b
  }
  // Append after the original menu actions so selection/continue keep the
  // first focusable button and existing keyboard/DOM navigation.
  function menuMusicButton(){
    const musicButton=button(audioPrefs.music?'♪ 音乐开':'♪ 音乐关',()=>{musicSetting(!audioPrefs.music);musicButton.textContent=audioPrefs.music?'♪ 音乐开':'♪ 音乐关'})
    musicButton.className='music-menu-button'
  }
  function summary(hp=run.hp){
    const s=Adventure.stats(run)
    element('p',Adventure.roster[run.hero].name+' · Lv.'+s.level+' · 生命 '+hp+'/'+s.maxHp+' · 经验 '+run.xp)
    if(run.hex)element('p','本关海克斯 '+run.hex.active.length+' / '+Hex.MAX_ACTIVE+' · 本轮永久保留 '+run.hex.kept.length+' · 幸运 '+(run.hex.luck||0))
    const learned=Training?.slots.map(id=>Adventure.skillInfo(run,id)).filter(info=>info.level>0)
    if(learned?.length)element('p','技能强化 · '+learned.map(info=>info.name+' Lv.'+info.level).join(' / '))
  }
  function select(){
    screen(preview?(single?'单关试玩 · ':'单关调试 · ')+list[0].title:'冷面俊男历险记')
    if(!preview)element('p','选一位冒险者，连闯 '+list.length+' 关 · 每关通关后强化一次 · 途中不能换人')
    else element('p',single?'1 级满血开局 · 无前关强化 · 不影响冒险存档':'选择冒险者 · 本轮途中不能更换')
    if(minis.length)element('p','每轮冒险共可满血复活 '+Adventure.MAX_REVIVES+' 次，各关共享')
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
      // Public release and single-level trial share availability. Old saves
      // and developer previews keep every registered character intact.
      const selectable=(preview&&!single)||f.published!==false
      const b=button('',()=>{
        if(!selectable)return
        const start=Adventure.begin(id,list[0].id)
        if(preview&&!single){
          start.xp=(Number(lv.value)-1)*40
          if(Training)start.skillBase=Adventure.stats(start).level
          start.hp=Adventure.stats(start).maxHp
          debug={energy:infinite.checked?100:Number(energy.value),invincible:invincible.checked,infinite:infinite.checked}
        }
        save(start,play)
      },row)
      b.className='card';b.style.setProperty('--accent',f.color)
      b.disabled=!selectable
      const pic=element('span','',b)
      const [x,y,w]=f.crop
      pic.style.backgroundImage='url('+f.image+')'
      pic.style.backgroundSize=360/w*100+'%'
      pic.style.backgroundPosition=x/(360-w)*100+'% '+y/(240-w)*100+'%'
      element('strong',f.name,b)
      if(selectable){
        element('small','专属 · '+f.trait,b)
        element('small',f.desc,b)
      }else{
        element('small','待发布',b).className='coming-soon'
        element('small','暂不可选择',b)
      }
    }
    element('p','J 普攻　U / I / O 主动技能　F 回牙 / 捆绑　K 大招')
    menuMusicButton()
    row.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
  }
  function home(){
    suspended=null
    if(!run||preview)return select()
    if(run.pending){
      reward()
      pumpReward()
      return
    }
    if(!run.done&&run.hex?.pending)return play()
    screen(run.done?'冒险完成':'继续冒险')
    summary()
    if(minis.length&&!run.done)element('p',Adventure.reviveText(run))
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
    menuMusicButton()
  }
  function pickUpgrade(title,note,done,hp,followCanvas=true){
    screen(title,followCanvas)
    summary(hp)
    element('p',note)
    const row=element('section','')
    for(const [id,label] of Object.entries(Adventure.upgrades)){
      button(label,()=>done(id),row)
    }
    row.firstChild.focus()
  }
  function reward(){
    if(single){
      screen('单关试玩完成',true)
      summary()
      button('重新选人',home).focus()
      return
    }
    if(run.hex){
      screen('通关成功 · 保留一个海克斯',true)
      summary()
      element('p','本关临时海克斯将在下一关重置；只能从当前持有的海克斯里选 1 张永久保留到整轮结束，被替换掉的海克斯已经丢弃。之前保留的能力不占本关 4 格。')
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
    pickUpgrade('通关成功 · 选择一项强化','强化持续本轮冒险，结算后回复 25 点生命',id=>{
      const next=Adventure.choose(run,id,list)
      save(next,next.done?home:play)
    })
  }
  function miniReward(){
    const action=suspended?(remainingHp?'继续当前挑战':'原地复活'):'重新挑战本关'
    const note='强化持续本轮冒险。选择后回满生命并'+action+'，本轮还剩 '+(run.revivesLeft-1)+' 次复活。'
    pickUpgrade('小游戏通关 · 选择一项强化',note,id=>{
      const next=Adventure.grant(run,id)
      if(!next)return
      save(next,()=>{
        if(!suspended)return play()
        miniChance=false
        miniBackground=null
        frame=suspended
        suspended=null
        clearScreen(frame)
        frame.hidden=false
        frame.contentWindow.postMessage({type:'revive',run},'*')
        frame.contentWindow.focus()
        pumpReward()
      })
    },remainingHp,false)
  }
  // The iframe spans the viewport under each reward dialog. Seal both hit
  // testing and focus before waiting for a compositor frame to land.
  function sealGame(sealed){
    if(sealed)music.pause();else if(sceneAudioState!=='pause')music.resume()
    if(!frame)return
    frame.inert=sealed
    frame.style.pointerEvents=sealed?'none':''
  }
  const sealedPaint=()=>new Promise(done=>{
    const from=performance.now()
    let finished=false
    const end=()=>{if(finished)return;finished=true;clearTimeout(cap);done()}
    const cap=setTimeout(end,160)
    requestAnimationFrame(function tick(){
      if(performance.now()-from>=34)return end()
      requestAnimationFrame(tick)
    })
  })
  let hexOpening=false
  function focusRewardFallback(){
    if(frame)return frame.focus({preventScroll:true})
    root.querySelector('button:not([disabled]),[tabindex]:not([tabindex="-1"])')?.focus({preventScroll:true})
  }
  function pumpReward(){
    if(loader||hexOpen||hexOpening)return
    if(frame&&run?.hex?.pending)return showHex()
    sealGame(false)
    focusRewardFallback()
  }
  const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
  const beat=ms=>new Promise(done=>setTimeout(done,calm()?0:ms))
  async function dismissOverlay(overlay){
    if(!overlay)return
    document.removeEventListener('keydown',overlay.onKey,true)
    overlay.layer.classList.add('hex-closing')
    await beat(230)
    overlay.layer.remove()
    if(hexOpen===overlay)hexOpen=null
    if(!hexOpen&&!hexOpening)sealGame(false)
  }
  const dismissHex=()=>dismissOverlay(hexOpen)
  function markChoice(overlay,id,label){
    if(!overlay)return
    const layer=overlay.layer
    layer.classList.add('hex-locking')
    const target=layer.querySelector('.hex-choice[data-hex-id="'+id+'"]')
    if(!target)return
    target.classList.add('hex-picked')
    const stamp=element('b',label,target)
    stamp.className='hex-stamp'
    stamp.setAttribute('aria-hidden','true')
  }
  function toast(tag,title,className){
    for(const old of document.querySelectorAll('.hex-toast-wrap'))old.remove()
    const wrap=element('div','',document.body)
    wrap.className='hex-toast-wrap'
    const node=element('div','',wrap)
    node.className='hex-toast '+className
    node.setAttribute('role','status')
    element('span',tag,node)
    element('strong',title,node)
    setTimeout(()=>wrap.remove(),calm()?1400:1750)
  }
  function announceHex(cardId,tag,bonds=[]){
    const card=Hex.card(cardId)
    const bondText=bonds.length?' + 羁绊海克斯「'+bonds.map(bond=>bond.name).join('、')+'」':''
    if(card)toast(tag,card.name+bondText,'t'+card.tier)
  }
  function ownerLabel(card){
    if(card.legacy)return '旧版兼容'
    return card.owner==='common'?'通用':(Adventure.roster[card.owner]?.name||'专属')
  }
  function sparkle(card,parent){
    if(card.tier!==2)return
    for(const [cls,glyph] of [['s1','✦'],['s2','✧']]){
      const spark=element('i',glyph,parent)
      spark.className='hex-spark '+cls
      spark.setAttribute('aria-hidden','true')
    }
  }
  function hexChoice(id,onPick,parent,showBonds=false){
    const card=Hex.card(id)
    const bonds=showBonds?Hex.bondHexPreview(run.hex,id,run.hero):[]
    const choice=button('',onPick,parent)
    choice.className='hex-choice t'+card.tier
    choice.dataset.hexId=id
    choice.setAttribute('aria-label',card.name+'：'+card.effect+
      bonds.map(bond=>'；羁绊「'+bond.name+'」：'+bond.effect).join(''))
    element('strong',card.name,choice)
    element('small',ownerLabel(card)+' · '+card.kind+' · '+card.effect,choice)
    if(bonds.length){
      const box=element('div','',choice)
      box.className='hex-bond-hints'
      for(const bond of bonds){
        const row=element('div','',box)
        row.className='hex-bond new'
        element('span','羁绊',row)
        element('b',bond.name,row)
        element('small',bond.effect,row)
      }
    }
    sparkle(card,choice)
    return choice
  }
  // 升级不弹窗：直接随机强化一项还没满级的技能，存档后把新等级发回关卡刷新属性。
  async function requestSkill(level){
    const owner=frame
    const next=run?Adventure.autoSkill(run,level):null
    if(!next){
      owner?.contentWindow?.postMessage({type:'skill-cancel'},'*')
      return
    }
    if(!await persist(next.run,true)){
      owner?.contentWindow?.postMessage({type:'skill-cancel'},'*')
      return
    }
    if(frame!==owner)return
    const names=next.ids.map(id=>Adventure.skillInfo(next.run,id)).filter(Boolean).map(info=>info.name+' Lv.'+info.level)
    if(names.length)toast('技能升级！',names.join(' · '),'skill-toast')
    owner.contentWindow?.postMessage({type:'skill-apply',skills:next.run.skillLevels,id:next.ids.at(-1)||null},'*')
    pumpReward()
  }
  function closeHex(){
    if(!hexOpen)return
    document.removeEventListener('keydown',hexOpen.onKey,true)
    hexOpen.layer.remove()
    hexOpen=null
    if(!hexOpening)sealGame(false)
  }
  async function showHex(){
    if(hexOpen||hexOpening||!run?.hex?.pending)return
    hexOpening=true
    const owner=frame,epoch=screenEpoch
    let again=false
    try{
      sealGame(true)
      await sealedPaint()
      if(hexOpen||frame!==owner||screenEpoch!==epoch)return
      if(!run?.hex?.pending){again=true;return}
      mountHex()
    }finally{
      hexOpening=false
      if(again&&!hexOpening){
        sealGame(false)
        pumpReward()
      }
    }
  }
  function mountHex(){
    hexBusy=false
    const pending=run.hex.pending
    const layer=element('div','',document.body)
    layer.className='hex-layer'
    // A double click on the dialog must not select text or zoom the page.
    layer.addEventListener('dblclick',event=>event.preventDefault())
    layer.setAttribute('role','dialog')
    layer.setAttribute('aria-modal','true')
    layer.setAttribute('aria-labelledby','hex-title')
    const panel=element('section','',layer)
    panel.className='hex-panel'
    const title=element('h1',pending.pick?'满 '+Hex.MAX_ACTIVE+' 格了，换哪一张？':'海克斯发球拆开了！',panel)
    title.id='hex-title'
    let onKey,focusTarget
    if(pending.pick){
      const fresh=Hex.card(pending.pick)
      element('p','新海克斯要占一格。从当前的 '+Hex.MAX_ACTIVE+' 张里选 1 张替换掉，被替换掉的这张直接丢弃，不会进入首领后的保留候选；之后仍可能重新抽到。',panel).className='hex-copy'
      const chip=element('p','',panel)
      chip.className='hex-new t'+fresh.tier
      element('span','新',chip)
      element('strong',fresh.name,chip)
      element('small',ownerLabel(fresh)+' · '+fresh.kind+' · '+fresh.effect,chip)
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
      const grid=element('div','',panel)
      grid.className='hex-grid'
      for(const id of pending.offer)hexChoice(id,()=>takeHex(id),grid,true)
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
  function hexStage(){
    // 单关预览的列表只有一项，按正式路线应用后两关的抽卡权重。
    if(list.length===1&&run?.stage==='next-stop')return 3
    if(list.length===1&&run?.stage==='gold-coast')return 4
    return Math.max(1,list.findIndex(item=>item.id===run?.stage)+1)
  }
  async function rerollHex(){
    if(!hexOpen||hexBusy||run?.hex?.pending?.pick||!run?.hex?.pending||run.hex.dice<=0)return
    const next=Adventure.rerollHex(run,hexStage(),undefined,HEX_BAN[run.stage])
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
      pumpReward()
    }finally{
      hexBusy=false
    }
  }
  async function takeHex(id){
    if(!hexOpen||hexBusy||run?.hex?.pending?.pick)return
    const beforeBonds=Hex.bondHexes(run.hex,run.hero)
    const next=Adventure.pickHex(run,id)
    if(!next)return
    const freshBonds=Hex.bondHexes(next.hex,next.hero)
      .filter(bond=>!beforeBonds.some(old=>old.id===bond.id))
    hexBusy=true
    try{
      markChoice(hexOpen,id,next.hex.pending?.pick?'到手！':'拿下！')
      const [saved]=await Promise.all([persist(next,true),beat(430)])
      if(!saved){
        closeHex()
        return
      }
      if(next.hex.pending?.pick){
        await dismissHex()
        pumpReward()
        return
      }
      await dismissHex()
      announceHex(id,'海克斯生效',freshBonds)
      if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-apply',hex:next.hex,cardId:id},'*')
      pumpReward()
    }finally{
      hexBusy=false
    }
  }
  async function replaceHex(removeId){
    if(!hexOpen||hexBusy||!run?.hex?.pending?.pick)return
    const cardId=run.hex.pending.pick
    const beforeBonds=Hex.bondHexes(run.hex,run.hero)
    const next=Adventure.replaceHex(run,removeId)
    if(!next)return
    const freshBonds=Hex.bondHexes(next.hex,next.hero)
      .filter(bond=>!beforeBonds.some(old=>old.id===bond.id))
    hexBusy=true
    try{
      markChoice(hexOpen,removeId,'换掉！')
      const [saved]=await Promise.all([persist(next,true),beat(430)])
      if(!saved){
        closeHex()
        return
      }
      await dismissHex()
      announceHex(cardId,'海克斯生效',freshBonds)
      if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-apply',hex:next.hex,cardId},'*')
      pumpReward()
    }finally{
      hexBusy=false
    }
  }
  async function discardPick(){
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
    }finally{
      hexBusy=false
    }
  }
  function cancelHex(){
    if(frame?.contentWindow)frame.contentWindow.postMessage({type:'hex-cancel'},'*')
    pumpReward()
  }
  async function requestHex(){
    closeHexGuide()
    if(hexOpen)return
    if(run?.hex?.pending)return showHex()
    const next=run?Adventure.offerHex(run,hexStage(),undefined,HEX_BAN[run.stage]):null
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
  function closeHexGuide(){
    root.querySelector('.hex-pickup-guide-wrap')?.remove()
  }
  async function firstHexDrop(owner){
    if(preview||practice||owner!==frame||!owner)return
    const next=Adventure.markHexGuide(run)
    if(!next)return
    // Keep the iframe and input focus; this is a transient hint, never a reward overlay.
    if(!await persist(next,true)||owner!==frame)return
    const wrap=element('div','',root)
    wrap.className='hex-pickup-guide-wrap'
    const tip=element('div','',wrap)
    tip.className='hex-pickup-guide'
    tip.setAttribute('role','status')
    element('span','首次掉落海克斯',tip)
    element('strong','靠近法球：清场后按普攻拾取，战斗中长按',tip)
    setTimeout(()=>wrap.remove(),6500)
  }
  function failure(title,followCanvas=true){
    screen(title,followCanvas)
    // A suspended battle keeps its cards until the player abandons it.
    function leave(next){
      const state=suspended?Adventure.retryHex(run):run
      if(state===run)return next()
      save(state,next)
    }
    button('重试本关',()=>leave(play)).focus()
    if(miniChance&&minis.length){
      element('p',Adventure.reviveText(run))
      if(run.revivesLeft>0)button('玩小游戏变强',chooseMini)
    }
    button(preview&&!single?'返回调试':'返回菜单',()=>leave(home))
  }
  function chooseMini(){
    if(minis.length===1)return playMini(minis[0])
    screen('选择小游戏')
    const first=button(minis[0].title,()=>playMini(minis[0]))
    for(const item of minis.slice(1))button(item.title,()=>playMini(item))
    button('返回',()=>failure('挑战失败',false))
    first.focus()
  }
  function playMini(item){
    screen(item.title)
    button('取消加载',()=>failure('挑战失败',false))
    const session=active={}
    function start(){
      if(session!==active)return
      if(!miniPages.has(item.id))return failure('小游戏加载失败',false)
      mini=true
      frame=document.createElement('iframe')
      frame.title=item.title
      frame.sandbox='allow-scripts'
      // Only cosmetic data goes into the sandbox, never the save or roster.
      const {name}=Adventure.roster[run.hero]
      const skin=JSON.stringify({name,sticker:stickers[run.hero],stage:run.stage,background:miniBackground}).replaceAll('<','\\u003c')
      frame.srcdoc=miniPages.get(item.id).replace('/* mini-skin */null',()=>skin)
      frame.onload=()=>{if(active===session)frame.contentWindow.focus()}
      clearScreen()
      root.prepend(frame)
    }
    if(miniPages.has(item.id))return start()
    const script=document.createElement('script')
    script.src='./'+item.file
    script.onload=script.onerror=()=>{script.remove();start()}
    document.head.append(script)
  }
  async function failRun(title){
    const next=Adventure.retryHex(run)
    if(next!==run&&!await persist(next,true))return
    failure(title)
  }
  // 关卡里的「从头开始」要由宿主清掉本关临时海克斯再重新入关。
  async function restartStage(){
    if(!run)return
    const next=Adventure.retryHex(run)
    if(next!==run&&!await persist(next,true))return
    play()
  }
  function play(){
    suspended=null
    remainingHp=0
    miniChance=false
    miniBackground=null
    const item=list.find(l=>l.id===run.stage)
    screen(item.title)
    music.track(null)
    const session=active={}
    const abort=typeof AbortController==='function'?new AbortController():null
    const ui=loader=createLoader(item.title,()=>{
      abort?.abort()
      if(active===session){active=null;frame=null}
      closeLoader()
      home()
    },()=>{
      if(active!==session||!frame)return
      if(hexOpen||hexOpening)return
      sealGame(false)
    },()=>{
      if(active!==session||!frame)return
      try{frame.contentWindow?.postMessage({type:'go'},'*')}catch{}
      music.track(sceneAudioState==='boss'?'boss':item.id)
      if(sceneAudioState==='pause')music.pause();else music.resume()
      pumpReward()
    })
    function start(){
      if(session!==active)return
      if(!pages.has(item.id))return failure('关卡加载失败')
      ui.settle()
      ui.set(62,'灯光音响就位…')
      const node=frame=document.createElement('iframe')
      node.title=item.title
      node.sandbox='allow-scripts'
      node.inert=true
      const init=JSON.stringify({run,debug,practice,canPlayMini:!practice&&minis.length>0,preview:preview&&!single,audioPrefs,phonePad:navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches}).replaceAll('<','\\u003c')
      node.srcdoc=pages.get(item.id).replace('/* runtime */',()=>{
        const shared='const Training=('+createSkillTraining.toString()+')();\n'+
          'const createMaigeiCardGroups='+createMaigeiCardGroups.toString()+';\n'+
          'const createCommonExpansionCards='+createCommonExpansionCards.toString()+';\n'+
          'const createCommonExpansion='+createCommonExpansion.toString()+';\n'+
          'const createColdExpansionCards='+createColdExpansionCards.toString()+';\n'+
          'const createColdExpansion='+createColdExpansion.toString()+';\n'+
          'const createUniversalACards='+createUniversalACards.toString()+';\n'+
          'const createUniversalA='+createUniversalA.toString()+';\n'+
          'const createUniversalBCards='+createUniversalBCards.toString()+';\n'+
          'const createUniversalB='+createUniversalB.toString()+';\n'+
          'const createUniversalCCards='+createUniversalCCards.toString()+';\n'+
          'const createUniversalC='+createUniversalC.toString()+';\n'+
          'const Hex=('+createHex.toString()+')();\n'+
          'const Adventure=('+createAdventure.toString()+')('+JSON.stringify(Adventure.roster)+',Hex,Training)'
        return shared+';\n'+runtime.replace('/* session */',()=>init)
      })
      node.onload=()=>{
        if(active!==session||frame!==node)return
        // Levels without async assets never report progress; finish for them.
        setTimeout(()=>{
          if(active===session&&frame===node&&loader===ui&&!session.loading&&!session.ready)ui.finish()
        },180)
      }
      root.replaceChildren(node)
    }
    if(pages.has(item.id))return start()
    const url='./'+item.file
    function fallback(){
      if(session!==active)return
      ui.crawl('关卡素材进场中…')
      const script=document.createElement('script')
      script.src=url
      script.onload=()=>{
        script.remove()
        if(session!==active)return
        ui.settle();ui.set(58,'灯光音响就位…');start()
      }
      script.onerror=()=>{
        script.remove()
        if(session===active)failure('关卡加载失败')
      }
      document.head.append(script)
    }
    if(!window.fetch||!abort)return fallback()
    ui.crawl('关卡素材进场中…')
    ;(async()=>{
      let code=null
      try{
        const res=await fetch(url,{signal:abort.signal})
        if(!res.ok)throw Error('关卡加载失败')
        const total=Number(res.headers.get('content-length'))||0
        if(res.body?.getReader){
          const reader=res.body.getReader(),chunks=[]
          let loaded=0
          for(;;){
            const {done,value}=await reader.read()
            if(done)break
            chunks.push(value);loaded+=value.length
            if(total){
              const ratio=Math.min(1,loaded/total)
              ui.set(4+44*ratio,'关卡素材进场 '+Math.round(ratio*100)+'%')
            }
          }
          code=await new Blob(chunks).text()
        }else code=await res.text()
      }catch{
        if(abort.signal.aborted||session!==active)return
        return fallback()
      }
      if(session!==active)return
      ui.settle();ui.set(58,'灯光音响就位…')
      try{
        const inline=document.createElement('script')
        inline.textContent=code
        document.head.append(inline);inline.remove()
      }catch{
        if(session===active)failure('关卡加载失败')
        return
      }
      if(session===active)start()
    })()
  }
  addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return
    const msg=e.data
    if(msg?.type==='music-gesture'&&!mini){music.unlock();return}
    if(msg?.type==='music-toggle'&&!mini)return musicSetting(msg.enabled===true)
    if(msg?.type==='sfx-setting'&&!mini){audioPrefs.sfx=msg.enabled===true;saveAudio();return}
    if(msg?.type==='music-state'&&!mini){
      if(!['pause','boss','stage'].includes(msg.state))return
      sceneAudioState=msg.state
      if(loader)return
      if(frame?.inert||msg.state==='pause')music.pause()
      else if(msg.state==='boss'||msg.state==='stage'){music.track(msg.state==='boss'?'boss':run?.stage);music.resume()}
      return
    }
    if(mini){
      if(msg?.type==='win')return miniReward()
      if(msg?.type==='lose'||msg?.type==='exit'||msg?.type==='error')return failure('挑战失败',false)
      return
    }
    if((msg?.type==='mini'||msg?.type==='lose'&&msg.resume)&&!practice&&minis.length&&run.revivesLeft>0){
      // The street uses a hashed local atlas online. Offline scenes carry inline images.
      const src=msg.background
      miniBackground=typeof src==='string'&&(/^\.\/sky\.[a-f0-9]{10}\.webp$/.test(src)||
        /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+=*$/.test(src))?src:null
      remainingHp=Number.isSafeInteger(msg.remainingHp)&&msg.remainingHp>0?msg.remainingHp:0
      if(msg.resume===true){
        suspended=frame
        suspended.hidden=true
      }
      miniChance=true
      return msg.type==='lose'?failure('挑战失败'):chooseMini()
    }
    if(msg?.type==='progress'){
      if(!active)return
      active.loading=true
      if(loader){
        const value=Number(msg.value)
        const ratio=Number.isFinite(value)?Math.min(1,Math.max(0,value)):0
        const rounded=Math.round(ratio*100)
        loader.set(62+ratio*36,'关卡布景就位 '+rounded+'%')
      }
      return
    }
    if(msg?.type==='ready'){
      if(active)active.ready=true
      if(loader)loader.finish()
      return
    }
    if(msg?.type==='exit')return home()
    // 脚本或资源出错不是玩家失败，不能顺手把本关临时海克斯清掉。
    if(msg?.type==='error')return failure('关卡运行出错')
    if(msg?.type==='lose'){miniChance=!practice;return failRun('挑战失败')}
    if(msg?.type==='restart')return restartStage()
    if(msg?.type==='hex-drop'){
      const owner=frame
      return serializeReward(()=>firstHexDrop(owner))
    }
    if(msg?.type==='hex-open')return serializeReward(requestHex)
    if(msg?.type==='skill-open')return serializeReward(()=>requestSkill(msg.level))
    if(msg?.type==='hex-pickup')return pickupHex(msg)
    if(msg?.type==='hex-stacks'&&run?.hex){
      run={...run,hex:{...run.hex,stacks:Hex.normalizeStacks(msg.stacks)}}
      // Coalesce rapid stack changes (one per hit) into a single save.
      if(!stackTimer)stackTimer=setTimeout(()=>{
        stackTimer=0
        if(run?.hex)persist(run,true)
      },200)
      return
    }
    if(msg?.type!=='win'||practice)return
    const next=Adventure.clear(run,msg,list.find(l=>l.id===run.stage).maxKills)
    if(!next)return failure('关卡结算数据无效')
    // A killing blow can also level the hero up. Reward screens detach the
    // frame, so reopen any skill choice owed from this level above the reward.
    save(next,()=>{reward();pumpReward()})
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
