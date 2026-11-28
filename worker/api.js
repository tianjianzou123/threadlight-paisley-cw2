import {stalls,traders} from './data.js';
const enc=new TextEncoder();
export async function digest(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(v))),b=>b.toString(16).padStart(2,'0')).join('')}
const token=()=>crypto.randomUUID()+crypto.randomUUID();
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});
class Problem extends Error{constructor(message,status=400){super(message);this.status=status}}
function requireValue(v,min,max,label){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw new Problem(`${label} must be ${min}–${max} characters.`);return v.trim()}
async function body(r){if(!r.headers.get('content-type')?.startsWith('application/json'))throw new Problem('Use application/json.',415);const text=await r.text();if(text.length>12000)throw new Problem('Request too large.',413);try{return JSON.parse(text)}catch{throw new Problem('Invalid JSON.')}}
async function limited(db,key,max){const now=Date.now(),window=now+600000;await db.prepare('INSERT INTO rate_limits(key,count,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN reset_at<? THEN 1 ELSE count+1 END, reset_at=CASE WHEN reset_at<? THEN ? ELSE reset_at END').bind(key,window,now,now,window).run();const v=await db.prepare('SELECT count FROM rate_limits WHERE key=?').bind(key).first();if(v.count>max)throw new Problem('Too many attempts. Try again in ten minutes.',429)}
export async function seed(db){const now=new Date().toISOString();const stmts=stalls.map(s=>db.prepare('INSERT OR IGNORE INTO stalls(id,zone) VALUES (?,?)').bind(...s));for(let i=0;i<traders.length;i++){const [business,category,description,local,reuse,stall]=traders[i];stmts.push(db.prepare("INSERT OR IGNORE INTO applications(id,token_hash,business,contact,email,category,description,local_maker,reusable,status,stall_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'approved',?,?,?)").bind('fixture-'+i,await digest('unusable-fixture-'+i),business,'Fictional example','demo@example.invalid',category,description,local,reuse,stall,now,now))}await db.batch(stmts)}
export async function api(request,env){const db=env.DB,url=new URL(request.url),p=url.pathname,method=request.method;
 try{
  if(!db)throw new Problem('Database unavailable.',503);
  if(!['GET','HEAD'].includes(method)){const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)throw new Problem('Cross-origin request refused.',403)}
  let admin=false;const cookie=request.headers.get('cookie')||'',sid=/(?:^|; )tl_session=([^;]+)/.exec(cookie)?.[1];
  if(sid){const s=await db.prepare('SELECT expires FROM sessions WHERE hash=?').bind(await digest(sid)).first();admin=!!s&&s.expires>Date.now()}
  const needAdmin=()=>{if(!admin)throw new Problem('Sign in as organiser to continue.',401)};
  if(p==='/api/health')return json({ok:true,service:'Threadlight',database:!!await db.prepare('SELECT 1 AS ready').first()});
  if(p==='/api/traders'&&method==='GET'){const data=await db.prepare("SELECT id,business,category,description,local_maker,reusable,stall_id FROM applications WHERE status='approved' ORDER BY business").all();return json(data.results)}
  if(p==='/api/stalls'&&method==='GET'){const a=await db.prepare("SELECT s.*,a.business,a.category FROM stalls s LEFT JOIN applications a ON a.stall_id=s.id AND a.status='approved' ORDER BY s.id").all();return json(a.results)}
  if(p==='/api/applications'&&method==='POST'){
   await limited(db,'apply:'+await digest(request.headers.get('CF-Connecting-IP')||'local'),15);const b=await body(request);
   const business=requireValue(b.business,2,80,'Business name'),contact=requireValue(b.contact,2,80,'Contact name'),email=requireValue(b.email,5,120,'Email').toLowerCase(),description=requireValue(b.description,20,600,'Product description');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Problem('Enter a valid email address.');if(!['Food','Craft','Gifts'].includes(b.category))throw new Problem('Select a category.');if(b.privacy!==true)throw new Problem('Acknowledge the privacy notice.');
   const id=crypto.randomUUID(),secret=token(),now=new Date().toISOString();await db.prepare('INSERT INTO applications(id,token_hash,business,contact,email,category,description,local_maker,reusable,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,await digest(secret),business,contact,email,b.category,description,b.local_maker===true?1:0,b.reusable===true?1:0,now,now).run();return json({id,token:secret,status:'pending'},201)
  }
  if(p==='/api/application/lookup'&&method==='POST'){const b=await body(request);await limited(db,'lookup:'+await digest(request.headers.get('CF-Connecting-IP')||'local'),60);const a=await db.prepare('SELECT id,business,contact,email,category,description,status,stall_id,created_at FROM applications WHERE token_hash=?').bind(await digest(requireValue(b.token,40,150,'Access key'))).first();if(!a)throw new Problem('Application not found. Check your access key.',404);return json(a)}
  if(p==='/api/application/delete'&&method==='POST'){const b=await body(request);const hash=await digest(requireValue(b.token,40,150,'Access key'));const a=await db.prepare('SELECT id FROM applications WHERE token_hash=?').bind(hash).first();if(!a)throw new Problem('Application not found.',404);await db.batch([db.prepare('DELETE FROM applications WHERE token_hash=?').bind(hash),db.prepare('DELETE FROM audit WHERE application_id=?').bind(a.id)]);return json({deleted:true})}
  if(p==='/api/admin/login'&&method==='POST'){await limited(db,'login:'+await digest(request.headers.get('CF-Connecting-IP')||'local'),8);const b=await body(request);if(!env.ADMIN_PASSWORD)throw new Problem('Organiser access has not been configured.',503);if(await digest(String(b.password))!==await digest(env.ADMIN_PASSWORD))throw new Problem('Invalid organiser credentials.',401);const secret=token();await db.prepare('INSERT INTO sessions(hash,expires) VALUES (?,?)').bind(await digest(secret),Date.now()+3600000).run();return json({ok:true},200,{'Set-Cookie':`tl_session=${secret}; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600${url.protocol==='https:'?'; Secure':''}`})}
  if(p==='/api/admin/logout'&&method==='POST'){if(sid)await db.prepare('DELETE FROM sessions WHERE hash=?').bind(await digest(sid)).run();return json({ok:true},200,{'Set-Cookie':'tl_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})}
  if(p.startsWith('/api/admin/'))needAdmin();
  if(p==='/api/admin/seed'&&method==='POST'){await seed(db);return json({ok:true})}
  if(p==='/api/admin/applications'&&method==='GET'){const a=await db.prepare('SELECT id,business,contact,email,category,description,local_maker,reusable,status,stall_id,revision,created_at FROM applications ORDER BY created_at DESC LIMIT 200').all();return json(a.results)}
  if(p==='/api/admin/audit'&&method==='GET')return json((await db.prepare('SELECT * FROM audit ORDER BY created_at DESC LIMIT 50').all()).results);
  if(p==='/api/admin/decision'&&method==='POST'){
   const b=await body(request);if(!['approved','rejected','pending'].includes(b.status)||!Number.isInteger(b.revision))throw new Problem('Invalid decision.');
   const stall=b.status==='approved'?requireValue(b.stall_id,3,3,'Stall'):null;
   const op=crypto.randomUUID(),now=new Date().toISOString();
   try{const result=await db.batch([
    db.prepare('UPDATE applications SET status=?,stall_id=?,revision=revision+1,updated_at=?,updated_by_request=? WHERE id=? AND revision=?').bind(b.status,stall,now,op,b.id,b.revision),
    db.prepare('INSERT INTO audit(id,application_id,action,created_at) SELECT ?,id,?,? FROM applications WHERE updated_by_request=?').bind(op,b.status+(stall?' / '+stall:''),now,op)
   ]);if(!result[0].meta.changes)throw new Problem('Another organiser changed this record. Refresh and retry.',409)}catch(e){if(e instanceof Problem)throw e;throw new Problem('Stall is occupied or invalid. Refresh and choose another.',409)}
   return json({ok:true})
  }
  throw new Problem('Not found.',404)
 }catch(e){return json({error:e instanceof Problem?e.message:'Unable to process this request. Please try again.'},e.status||500)}
}
