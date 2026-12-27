export async function enter(page,url){
  await page.goto(url)
  await page.waitForSelector('iframe',{timeout:8000})
  const level=page.frames()[1]
  await level.waitForFunction(()=>typeof assets!=='undefined',null,{polling:50,timeout:6000})
  await level.evaluate(()=>Promise.all(assets))
  await page.locator('.loading').waitFor({state:'detached',timeout:8000})
  await level.waitForFunction(()=>{try{return playable}catch{return true}},null,{polling:50,timeout:4000})
  return level
}
