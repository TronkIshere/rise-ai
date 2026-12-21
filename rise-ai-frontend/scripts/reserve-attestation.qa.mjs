/* global document */
/**
 * U9 A.1: actual React and Chromium, real off-chain Backend plus explicitly
 * intercepted public transparency fixtures. No live Fuji, wallet or write calls.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const origin = process.env.RISE_STAGING_BASE_URL || 'http://127.0.0.1:5174';
if (origin !== 'http://127.0.0.1:5174') throw new Error('U9 QA: isolated staging only');
const dir = resolve('visual-qa/staging-react-real-api');
await mkdir(dir, {recursive:true});
const report = {commit:process.env.GITHUB_SHA||'local',realMode:'REAL_BACKEND_OFFCHAIN',
  fixtureMode:'INTERCEPTED_TRANSPARENCY_FIXTURES_NOT_LIVE_FUJI',checks:[],screenshots:[],pass:false};
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const errors = [];
const expect = (name, value, detail=null) => {
  const pass=Boolean(value);
  report.checks.push({name,pass,detail});
  console.log((pass?'PASS ':'FAIL ')+name);
  if(!pass)throw new Error(name+': '+JSON.stringify(detail));
};
const newContext = width => browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
const track = page => page.on('pageerror',error=>errors.push(String(error)));
const card = page => page.getByRole('region',{name:'Chứng thực số dư',exact:true});
const warning = 'Xác nhận dự trữ đã quá 7 ngày';
const gapNote = 'Số dư ngân hàng tại kỳ chứng thực thấp hơn số ký quỹ: cần xem xét.';
const ready = {onChain:true,available:true,attested:true,stale:false,period:12,
  attestedAt:'2026-12-16T02:00:00Z',bankBalance:50000000,heldAtAttestation:50000000,
  gap:0,currentHeld:56000000};
const cases = {
  fresh:{data:ready,rows:true},
  stale:{data:{...ready,stale:true,attestedAt:'2026-12-08T02:00:00Z'},rows:true,stale:true},
  freshGap:{data:{...ready,bankBalance:45000000,gap:5000000},rows:true,gap:true},
  staleGap:{data:{...ready,stale:true,attestedAt:'2026-12-08T02:00:00Z',bankBalance:45000000,gap:5000000},rows:true,stale:true,gap:true},
  absent:{data:{onChain:true,available:true,attested:false,stale:null,currentHeld:56000000},text:'Chưa có chứng thực số dư từ Guardian.'},
  unavailable:{data:{...ready,available:false,stale:true},text:'Chưa thể lấy dữ liệu chứng thực.'},
  offchain:{data:{...ready,onChain:false,stale:true},text:'Hệ thống hiện sử dụng ký quỹ mô phỏng (off-chain).'},
  unknown:{data:{...ready,stale:undefined},rows:true,text:'Chưa thể xác định độ mới của chứng thực'},
  noDate:{data:{...ready,attestedAt:null,stale:true},rows:true,text:'Không xác định được thời điểm xác nhận dự trữ'},
};
const chain = {onChain:true,available:true,network:'FUJI',chainId:43113,
  escrowContract:'0x'+'1'.repeat(40),tokenContract:'0x'+'2'.repeat(40),
  anchorContract:'0x'+'3'.repeat(40),paused:false,contractVersion:'4'};
async function fixture(context, getReserve) {
  await context.route('**/api/v1/transparency/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data;
    if (path.endsWith('/chain')) data=chain;
    else if (path.endsWith('/anchors')) data={onChain:true,anchors:[]};
    else if (path.endsWith('/activity')) data={onChain:true,available:true,items:[],unrecordedCount:0};
    else if (path.endsWith('/reserves')) {
      const response=await getReserve();
      if(response.error) {
        await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:503,message:'QA fixture error',data:null})});
        return;
      }
      data=response.data;
    }
    if(data===undefined) {await route.continue();return;}
    await route.fulfill({status:200,contentType:'application/json',headers:{'Cache-Control':'no-store'},body:JSON.stringify({code:200,message:'OK',data})});
  });
}
async function assertGeometry(page,name,width) {
  await page.evaluate(()=>document.fonts.ready);
  const viewport=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth}));
  expect(name+' no horizontal overflow',viewport.scrollWidth<=width,viewport);
  expect(name+' U4 headings retained',await page.getByRole('heading',{name:'Trạng thái ký quỹ',exact:true}).isVisible()&&
    await page.getByRole('heading',{name:'Dấu ghi lịch sử',exact:true}).isVisible()&&
    await page.getByRole('heading',{name:'Hiểu đúng các trạng thái',exact:true}).isVisible()&&
    await page.getByRole('heading',{name:'Lịch sử giao dịch',exact:true}).isVisible());
}
async function screenshot(page,name,source,fullPage=true) {
  if(source==='FIXTURE') await page.evaluate(()=>{
    const label=document.createElement('div');
    label.textContent='QA FIXTURE FUJI · DỮ LIỆU MÔ PHỎNG · KHÔNG PHẢI GIAO DỊCH THẬT';
    label.style.cssText='position:fixed;bottom:8px;right:8px;max-width:90vw;z-index:99999;background:#5d230a;color:#fff;padding:6px 10px;font:700 11px Arial;border-radius:6px;pointer-events:none';
    document.body.appendChild(label);
  });
  const file=name+'.png';
  await page.screenshot({path:resolve(dir,file),fullPage,animations:'disabled'});
  report.screenshots.push({file,source});
}
async function assertCase(page,name,scenario,width=1440) {
  const region=card(page);
  if(scenario.rows) await region.getByText('Ngày xác nhận',{exact:true}).waitFor();
  if(scenario.text) await region.getByText(scenario.text,{exact:true}).waitFor();
  if(scenario.stale) await region.getByText(warning,{exact:true}).waitFor();
  expect(name+' freshness warning matches server',await region.getByText(warning,{exact:true}).count()===(scenario.stale?1:0));
  expect(name+' positive gap independent',await region.getByText(gapNote,{exact:true}).count()===(scenario.gap?1:0));
  expect(name+' historical rows gated',await region.locator('.chain-public-row').count()===(scenario.rows?4:0));
  if(scenario.rows) {
    expect(name+' simulated VND value',await region.getByText(/VND mô phỏng/).count()===3);
    expect(name+' no current-held replacement',await region.getByText('56.000.000 VND mô phỏng',{exact:true}).count()===0);
  }
  if(name.includes('noDate')) expect(name+' missing date explicit',await region.getByText('Chưa có dữ liệu',{exact:true}).count()===1);
  if(scenario.stale)expect(name+' warning icon/text visible',await region.locator('.transparency-art-reserve-notice').isVisible());
  await assertGeometry(page,name,width);
}
try {
  const realContext=await newContext(1440);
  const real=await realContext.newPage(); track(real);
  const reserveRequests=[];
  real.on('request',request=>{if(new URL(request.url()).pathname==='/api/v1/transparency/reserves')reserveRequests.push(request.url());});
  await real.goto(origin+'/transparency',{waitUntil:'domcontentloaded'});
  await real.getByText('Chưa thể công bố dữ liệu Fuji',{exact:true}).waitFor();
  await card(real).getByText('Chưa có chứng thực số dư',{exact:true}).waitFor();
  expect('REAL off-chain no reserves request or warning',reserveRequests.length===0&&await card(real).locator('.chain-public-row,.transparency-art-reserve-notice').count()===0);
  await assertGeometry(real,'REAL off-chain',1440);
  await screenshot(real,'u9-real-offchain-1440','REAL_BACKEND_OFFCHAIN');
  await realContext.close();

  for(const [name,scenario] of Object.entries(cases)) {
    const context=await newContext(1440);
    await fixture(context,()=>scenario);
    const page=await context.newPage();track(page);
    await page.goto(origin+'/transparency',{waitUntil:'domcontentloaded'});
    await assertCase(page,'FIXTURE '+name,scenario);
    if(['fresh','stale','staleGap','unavailable','unknown','noDate'].includes(name))await screenshot(page,'u9-fixture-'+name+'-1440','FIXTURE');
    await context.close();
  }

  const loadContext=await newContext(1440);
  let release;const gate=new Promise(resolveGate=>{release=resolveGate;});
  await fixture(loadContext,async()=>{await gate;return cases.stale;});
  const pending=await loadContext.newPage();track(pending);
  await pending.goto(origin+'/transparency',{waitUntil:'domcontentloaded'});
  await card(pending).getByText('Đang tải chứng thực số dư…',{exact:true}).waitFor();
  expect('FIXTURE loading hides attested numbers and warning',await card(pending).locator('.chain-public-row,.transparency-art-reserve-notice').count()===0);
  release();
  await assertCase(pending,'FIXTURE loading to stale',cases.stale);
  await loadContext.close();

  const errorContext=await newContext(1440);
  let fail=true;await fixture(errorContext,()=>fail?{error:true}:cases.stale);
  const errorPage=await errorContext.newPage();track(errorPage);
  await errorPage.goto(origin+'/transparency',{waitUntil:'domcontentloaded'});
  const retry=card(errorPage).getByRole('button',{name:'Thử lại',exact:true});
  await retry.waitFor({timeout:45000});
  expect('FIXTURE error hides amounts and warning',await card(errorPage).locator('.chain-public-row,.transparency-art-reserve-notice').count()===0);
  await retry.focus();
  expect('FIXTURE retry keyboard focus',await retry.evaluate(node=>node===document.activeElement));
  fail=false;await retry.press('Enter');
  await assertCase(errorPage,'FIXTURE error retry',cases.stale);
  await errorContext.close();

  for (const width of [1024,390,375]) {
    const context=await newContext(width);await fixture(context,()=>cases.staleGap);
    const page=await context.newPage();track(page);
    await page.goto(origin+'/transparency',{waitUntil:'domcontentloaded'});
    await assertCase(page,'FIXTURE staleGap '+width,cases.staleGap,width);
    await screenshot(page,'u9-fixture-staleGap-'+width,'FIXTURE');
    await context.close();
  }
  expect('No uncaught page errors',errors.length===0,errors);
  report.pass=true;
} catch(error) {
  report.failure=String(error);console.error('U9 QA failed',error);
} finally {
  await writeFile(resolve(dir,'u9-reserve-attestation-results.json'),JSON.stringify(report,null,2));
  await browser.close();
}
console.log('U9 RESERVE ATTESTATION QA '+(report.pass?'PASS':'FAIL'));
if(!report.pass)process.exitCode=1;
