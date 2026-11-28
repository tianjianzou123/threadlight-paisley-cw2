import {test} from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {randomBytes} from 'node:crypto';
test('End-to-end API: permissions, validation, allocation, concurrency, privacy and deletion',async()=>{
 const port=4323,password=randomBytes(24).toString('hex');const proc=spawn(process.execPath,['local.mjs'],{env:{...process.env,PORT:String(port),ADMIN_PASSWORD:password,DB_PATH:'.local/test-'+Date.now()+'.sqlite'},stdio:'ignore'});
 const base=`http://127.0.0.1:${port}/api/`;let cookie='';
 async function req(path,data,admin=false,extra={}){const r=await fetch(base+path,{...(data?{method:'POST',body:JSON.stringify(data)}:{}),headers:{...(data?{'content-type':'application/json'}:{}),...(admin?{cookie}:{}),...extra}});return {r,data:await r.json()}}
 try{for(let i=0;i<80;i++){try{if((await fetch(base+'health')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 const checks=[];const ok=(label,actual,expected)=>{assert.equal(actual,expected,label);checks.push(label)};
 ok('Health and database ready',(await req('health')).data.database,true);
 ok('Admin endpoint denies anonymous access',(await req('admin/applications')).r.status,401);
 ok('Malformed application rejected',(await req('applications',{business:'A'})).r.status,400);
 ok('Cross-origin mutation rejected',(await req('applications',{},false,{Origin:'https://evil.invalid'})).r.status,403);
 ok('Wrong password rejected',(await req('admin/login',{password:'wrong'})).r.status,401);
 const login=await req('admin/login',{password});ok('Valid login',login.r.status,200);cookie=login.r.headers.get('set-cookie').split(';')[0];ok('HttpOnly cookie',login.r.headers.get('set-cookie').includes('HttpOnly'),true);
 const values={business:'Test Lanterns',contact:'Example Person',email:'tester@example.invalid',category:'Craft',description:'Handmade lanterns for a fictional Christmas market.',privacy:true,local_maker:true,reusable:true};
 const first=await req('applications',values);ok('Application stored',first.r.status,201);const key=first.data.token;ok('Random key returned',key.length>=64,true);
 const lookup=await req('application/lookup',{token:key});ok('Key lookup reads stored contact',lookup.data.email,values.email);
 const all=await req('admin/applications',null,true);const a=all.data.find(x=>x.id===first.data.id);ok('New application pending',a.status,'pending');
 const decision=await req('admin/decision',{id:a.id,revision:a.revision,status:'approved',stall_id:'A03'},true);ok('Approve with available stall',decision.r.status,200);
 ok('Stale revision rejected',(await req('admin/decision',{id:a.id,revision:0,status:'rejected'},true)).r.status,409);
 const second=await req('applications',{...values,business:'Another Lantern'});ok('Occupied stall rejected',(await req('admin/decision',{id:second.data.id,revision:0,status:'approved',stall_id:'A03'},true)).r.status,409);
 const publicRows=(await req('traders')).data;const publicA=publicRows.find(x=>x.id===a.id);ok('Approved maker publicly visible',!!publicA,true);ok('No public contact leakage','email' in publicA,false);ok('No public key hash leakage','token_hash' in publicA,false);
 ok('Decision audit recorded',(await req('admin/audit',null,true)).data.some(x=>x.application_id===a.id),true);
 ok('Invalid access key rejected',(await req('application/lookup',{token:'x'.repeat(64)})).r.status,404);
 ok('Owner deletes application',(await req('application/delete',{token:key})).data.deleted,true);
 ok('Deleted key cannot read record',(await req('application/lookup',{token:key})).r.status,404);
 ok('Deletion frees stall',(await req('stalls')).data.find(s=>s.id==='A03').business,null);
 ok('Associated audit removed',(await req('admin/audit',null,true)).data.some(x=>x.application_id===a.id),false);
 await req('admin/logout',{},true);ok('Logout invalidates session',(await req('admin/applications',null,true)).r.status,401);
 console.log(JSON.stringify({date:new Date().toISOString(),passed:checks.length,checks},null,2));
 }finally{proc.kill()}
});
