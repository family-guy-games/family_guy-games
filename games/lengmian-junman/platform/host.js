;(()=>{
  const {list,preview,single,runtime}=/* config */
  const pages=new Map()
  window.registerLevel=(id,page)=>pages.set(id,page)
  const root=document.querySelector('main')
  const param=new URL(location.href).searchParams.get('practice')
  const practice=!preview&&/^(boss|[1-6])$/.test(param)?param:null
  const key='junman.v1:'+location.pathname
  let run,active,frame,debug,storage=true,snapshot=null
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
  async function save(state,proceed){
    run=state
    if(preview||practice||!storage)return proceed()
    // Detach the old frame/buttons before waiting for another tab's write.
    screen('正在保存…')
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
        return
      }
    }catch{storage=false}
    proceed()
  }
  function element(tag,text,parent=root){
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  function screen(title){
    closeLoader()
    frame=active=null
    root.replaceChildren()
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
    '街灯正在努力倒立 · OFF THE WALL',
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
    stage.textContent='街区开场中…'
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
  function summary(){
    const s=Adventure.stats(run)
    element('p',Adventure.roster[run.hero].name+' · Lv.'+s.level+' · 生命 '+run.hp+'/'+s.maxHp+' · 经验 '+run.xp)
  }
  function select(){
    screen(preview?(single?'单关试玩 · ':'单关调试 · ')+list[0].title:'冷面俊男历险记')
    if(!preview)element('p','选一位冒险者，连闯 '+list.length+' 关 · 每关通关后强化一次 · 途中不能换人')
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
    if(run.pending)return reward()
    screen(run.done?'冒险完成':'继续冒险')
    summary()
    if(run.boons.length)element('p',run.boons.map(id=>Adventure.upgrades[id].split(' · ')[0]).join(' / '))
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
  function failure(title){
    screen(title)
    button('重试本关',play).focus()
    button(preview&&!single?'返回调试':'返回菜单',home)
  }
  function play(){
    const item=list.find(l=>l.id===run.stage)
    screen(item.title)
    const session=active={}
    const abort=typeof AbortController==='function'?new AbortController():null
    const ui=loader=createLoader(item.title,()=>{
      abort?.abort()
      if(active===session){active=null;frame=null}
      closeLoader()
      home()
    },()=>{
      if(active!==session||!frame)return
      frame.inert=false
      frame.focus({preventScroll:true})
    },()=>{
      if(active!==session||!frame)return
      try{frame.contentWindow?.postMessage({type:'go'},'*')}catch{}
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
      const init=JSON.stringify({run,debug,practice,preview:preview&&!single}).replaceAll('<','\\u003c')
      node.srcdoc=pages.get(item.id).replace('/* runtime */',()=>{
        const shared='const Adventure=('+createAdventure.toString()+')('+JSON.stringify(Adventure.roster)+')'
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
      ui.crawl('街区素材进场中…')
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
    ui.crawl('街区素材进场中…')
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
              ui.set(4+44*ratio,'街区素材进场 '+Math.round(ratio*100)+'%')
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
    if(msg?.type==='progress'){
      if(!active)return
      active.loading=true
      if(loader){
        const value=Number(msg.value)
        const ratio=Number.isFinite(value)?Math.min(1,Math.max(0,value)):0
        const rounded=Math.round(ratio*100)
        loader.set(62+ratio*36,'街区布景就位 '+rounded+'%')
      }
      return
    }
    if(msg?.type==='ready'){
      if(active)active.ready=true
      if(loader)loader.finish()
      return
    }
    if(msg?.type==='exit')return home()
    if(msg?.type==='error')return failure('关卡运行出错')
    if(msg?.type==='lose')return failure('挑战失败')
    if(msg?.type!=='win'||practice)return
    const next=Adventure.clear(run,msg,list.find(l=>l.id===run.stage).maxKills)
    if(!next)return failure('关卡结算数据无效')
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
