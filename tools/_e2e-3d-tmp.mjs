import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
const EDGE=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const out='开发日志/截图';
const browser=await puppeteer.launch({executablePath:EDGE,headless:'new',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--window-size=390,844']});
const page=await browser.newPage();
await page.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
const errs=[]; page.on('console',m=>{if(m.type()==='error') errs.push(m.text().slice(0,200)); if(m.text().startsWith('HLDBG')) console.log(m.text());}); page.on('pageerror',e=>errs.push('PAGEERR '+String(e).slice(0,200)));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
await page.goto((process.env.BASE||"http://localhost:5173")+"/#/anatomy3d",{waitUntil:'networkidle2',timeout:60000});
await page.waitForFunction(()=>document.body.innerText.includes('70 个可点选结构'),{timeout:30000});
await sleep(3000);
await page.screenshot({path:`${out}/S6.3-1-初始视角.png`});
// 打开结构列表
await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('结构列表'));b&&b.click()});
await sleep(400);
const title=await page.evaluate(()=>document.querySelector('[role="dialog"] h2')?.textContent);
const input=await page.$('input[aria-label="搜索结构"]');
await input.type('下颌骨');
await sleep(400);
await page.screenshot({path:`${out}/S6.3-2-搜索定位.png`});
// 点击结果项（定位+高亮）
await page.evaluate(()=>{const b=[...document.querySelectorAll('[role="dialog"] li button')][0]; b&&b.click()});
await sleep(1200);
await page.screenshot({path:`${out}/S6.3-3-选中高亮与定位.png`});
const card=await page.evaluate(()=>document.querySelector('h2')?.textContent);
// 关闭选中，隐藏牙齿层
await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='取消');b&&b.click()});
await sleep(300);
await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('恒牙'));b&&b.click()});
await sleep(800);
await page.screenshot({path:`${out}/S6.3-4-隐藏牙齿层.png`});
// 复位
await page.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('复位'));b&&b.click()});
await sleep(800);
await page.screenshot({path:`${out}/S6.3-5-复位与全显示.png`});
console.log(JSON.stringify({title, card, errs:errs.slice(0,5)}));
await browser.close();
