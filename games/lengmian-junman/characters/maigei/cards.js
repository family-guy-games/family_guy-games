// 调试试装与正式随机池共用同一份卡牌目录。
const swordCards=createMaigeiCardGroups()
const rarities=['普通','黄金','棱彩']

// The deck belongs to one attempt. Only preview sessions can open it.
function createBladeDeck(canOpen,resetInputs,getSkills){
  const selectedCards=new Set()
  const has=id=>selectedCards.has(id)||(typeof Hex!=='undefined'&&Hex.has('maigei-'+id))
  const cardGroups=Object.keys(swordCards)
  let book=false,groupIndex=0,gradeIndex=0
  function bookCards(){
    return swordCards[cardGroups[groupIndex]].slice(gradeIndex*5,gradeIndex*5+5)
  }
  function toggleBook(){
    if(!canOpen())return
    resetInputs()
    book=!book
    if(!book)getSkills().chargedSword=has('edgeStart')
  }
  function equip(index){
    const id=bookCards()[index][0]
    if(selectedCards.has(id))selectedCards.delete(id)
    else if(selectedCards.size<2)selectedCards.add(id)
  }
  function bookKey(code){
    if(['KeyH','Escape','Enter'].includes(code))toggleBook()
    if(code==='Backspace')selectedCards.clear()
    if(code==='ArrowLeft')groupIndex=(groupIndex+6)%7
    if(code==='ArrowRight')groupIndex=(groupIndex+1)%7
    if(code==='ArrowUp')gradeIndex=(gradeIndex+2)%3
    if(code==='ArrowDown')gradeIndex=(gradeIndex+1)%3
    if(/^Digit[1-5]$/.test(code))equip(Number(code.at(-1))-1)
  }
  function bookClick(x,y){
    if(y>586&&y<675){
      if(x>960)toggleBook()
      else if(x>752)selectedCards.clear()
    }else if(y>108&&y<177&&x>=49&&x<1232){
      groupIndex=Math.min(6,Math.floor((x-49)/169))
    }else if(y>183&&y<244&&x>49&&x<590){
      gradeIndex=Math.min(2,Math.floor((x-49)/180))
    }else if(y>254&&y<565&&x>=49&&x<1234)equip(Math.floor((x-49)/237))
  }
  return {
    selectedCards,has,bookKey,bookClick,toggleBook,bookCards,groups:cardGroups,
    get book(){return book},get groupIndex(){return groupIndex},get gradeIndex(){return gradeIndex}
  }
}
