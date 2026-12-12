import { createRequire } from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const fs=require('node:fs');fs.mkdirSync('.test-artifacts',{recursive:true});
const base=process.env.PULSE_TEST_URL || 'http://127.0.0.1:4173';
const browser=await chromium.launch({channel:process.env.PULSE_BROWSER_CHANNEL || 'msedge',headless:true});
const cases=[
 {id:'signal',type:'statement',text:'A small daily habit can change your week.',all:{total:8,Disagree:25,Neutral:25,Agree:50},verified:null},
 {id:'choice',type:'choice',text:'What makes a good weekend?',options:['Rest','Adventure'],all:{total:10,options:[{label:'Rest',count:7,pct:70},{label:'Adventure',count:3,pct:30}],winner:'Rest'},verified:{total:5,options:[{label:'Rest',count:2,pct:40},{label:'Adventure',count:3,pct:60}],winner:'Adventure'}},
 {id:'rank',type:'ranked',text:'Rank what matters to you.',options:['Health','Time','Purpose'],all:{total:8,options:[{label:'Health',avgRank:1.5,score:75},{label:'Purpose',avgRank:2,score:50},{label:'Time',avgRank:2.5,score:25}]},verified:null},
 {id:'locked',type:'choice',text:'A scheduled reveal.',options:['Yes','No'],reveal_mode:'threshold',reveal_threshold:10,visible:false,total:3},
 {id:'empty',type:'statement',text:'Be the first to respond.',all:{total:0,Disagree:0,Neutral:0,Agree:0},verified:null},
 {id:'error',type:'statement',text:'Temporary failure.'}
];
try{
const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/rest/v1/**',async route=>{
 const req=route.request(),url=new URL(req.url());
 if(url.pathname.includes('/rpc/pulse_question_results')){
  const id=req.postDataJSON().question_id_input,q=cases.find(q=>q.id===id);
  return route.fulfill({status:id==='error'?503:200,contentType:'application/json',body:JSON.stringify(id==='error'?{message:'Test failure'}:{visible:q.visible!==false,total:q.total??q.all.total,all:q.visible===false?null:q.all,verified:q.verified??null})});
 }
 if(url.pathname.endsWith('/questions')){const id=url.searchParams.get('id')?.replace('eq.','');const rows=cases.map(q=>({...q,category:'Lifestyle',archived:false,reveal_mode:q.reveal_mode||'instant',brief:{plain_english:'A little background for your response.'}}));return route.fulfill({contentType:'application/json',body:JSON.stringify(id?rows.find(q=>q.id===id):rows)});}
 if(url.pathname.endsWith('/votes'))throw new Error('Guest results attempted raw-vote read');
 return route.continue();
});
for(const q of cases){await p.goto(base+'/results/'+q.id);await p.getByRole('heading',{name:q.id==='error'?"We couldn't load these results.":q.text,exact:true}).waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'results overflow '+q.id);const text=await p.locator('body').innerText();assert.ok(!text.includes('??'));
 if(q.id==='choice'){assert.ok(text.includes('30 percentage points'));await p.screenshot({path:'.test-artifacts/release-results-mobile.png'})}
 if(q.id==='locked'){assert.ok(text.includes('7 more to go'));assert.equal(await p.locator('.release-bar').count(),0)}
 if(q.id==='empty')assert.ok(text.includes('No responses yet'));
 if(q.id==='error')await p.getByRole('button',{name:'Try again'}).click();
}
assert.deepEqual(errors,[]);console.log('PASS: all three aggregate result formats, reviewed comparison, 390px layout, locked reveal, empty sample, API failure/retry, and no raw-vote access.');
}finally{await browser.close()}
