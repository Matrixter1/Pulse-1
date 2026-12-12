import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const base=process.env.PULSE_TEST_URL || 'http://127.0.0.1:4173';
const fs=require('node:fs');fs.mkdirSync('.test-artifacts',{recursive:true});
const b=await chromium.launch({channel:process.env.PULSE_BROWSER_CHANNEL || 'msedge',headless:true});
try {
 const p=await b.newPage({viewport:{width:1440,height:1000}});const errors=[];let rawReads=0;
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/rest/v1/votes'))rawReads++});
 const questions=Array.from({length:18},(_,index)=>({id:'test-'+index,text:['Which daily ritual helps you most?','How much do you value quiet time?','Rank the things that restore your energy.'][index%3],type:['choice','statement','ranked'][index%3],options:index%3===1?[]:['Rest','Movement','Time outside','Good company'],category:'Lifestyle',featured:index===2,archived:false,created_at:'2026-09-25T00:00:00Z',reveal_mode:'instant'}));
 await p.route('**/rest/v1/questions*',async route=>{const url=new URL(route.request().url());const id=url.searchParams.get('id')?.replace('eq.','');const data=id?questions.find(q=>q.id===id):url.searchParams.has('featured')?questions.find(q=>q.featured):questions;await route.fulfill({contentType:'application/json',body:JSON.stringify(data)})});
 await p.route('**/auth/v1/**',r=>r.request().method()==='GET'?r.continue():r.abort());
 await p.goto(base);await p.locator('.release-featured h2').waitFor();
 await p.screenshot({path:'.test-artifacts/release-home-desktop.png'});
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});await p.goto(base);await p.locator('.release-featured h2').waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'homepage overflow '+width);
  const cta=await p.locator('.release-intro .release-primary').boundingBox();assert.ok(cta.y+cta.height<844,'entry visible');
  if(width===390)await p.screenshot({path:'.test-artifacts/release-home-mobile.png'});
 }
 await p.setViewportSize({width:390,height:844});await p.goto(base+'/feed');await p.locator('.focus-feed-question').first().waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'feed overflow');
 await p.screenshot({path:'.test-artifacts/release-feed-mobile.png'});
 assert.equal(await p.locator('.focus-feed-question').count(),6);
 await p.getByRole('button',{name:/Show more questions/}).click();assert.equal(await p.locator('.focus-feed-question').count(),12);
 await p.getByRole('textbox',{name:'Search signals'}).fill('zzzz-no-match');await p.getByText('No live questions match this lane yet.').waitFor();
 await p.getByRole('textbox',{name:'Search signals'}).fill('');
 await p.getByRole('button',{name:'Decide',exact:true}).click();await p.locator('.focus-answer-card').first().waitFor();
 const chosen=await p.locator('.focus-answer-label').first().innerText();await p.locator('.focus-answer-card').first().click();
 await p.locator('.question-option-card[aria-pressed=true]').waitFor();assert.ok((await p.locator('.question-option-card[aria-pressed=true]').innerText()).includes(chosen));
 await p.getByRole('button',{name:/Sign in to vote/}).click();await p.getByText('Welcome back',{exact:true}).waitFor();
 const dialog=p.getByRole('dialog');await dialog.waitFor();
 await p.getByLabel('Email',{exact:true}).fill('keyboard@example.test');
 await p.getByRole('button',{name:'Close sign in'}).focus();await p.keyboard.press('Shift+Tab');
 assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)),'focus stays inside dialog');
 await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 assert.ok(await p.getByRole('button',{name:/Sign in to vote/}).evaluate(el=>el===document.activeElement),'focus returns to vote button');
 await p.reload();await p.locator('.question-option-card[aria-pressed=true]').waitFor();
 await p.goto(base+'/feed?type=ranked');await p.getByRole('button',{name:'Rank the options',exact:true}).last().waitFor();await p.locator('.focus-feed-cta').first().click();
 await p.getByRole('button',{name:/Move .* down/}).first().waitFor();const before=await p.locator('[data-rank-index="0"]').innerText();await p.getByRole('button',{name:/Move .* down/}).first().click();assert.notEqual(await p.locator('[data-rank-index="0"]').innerText(),before);
 await p.screenshot({path:'.test-artifacts/release-rank-mobile.png'});
 await p.goto(base+'/verify');assert.equal(await p.locator('input').count(),0);await p.getByText('New verification is currently unavailable.',{exact:false}).waitFor();
 assert.equal(rawReads,0,'guest navigation must not request individual votes');assert.deepEqual(errors,[]);
 console.log('PASS: 320/390 mobile layouts, above-fold entry, pagination, search, format filtering, answer drafts across navigation/auth/reload, rank controls, paused verification, and zero guest raw-vote requests.');
} finally {await b.close()}
