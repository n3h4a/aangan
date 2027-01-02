// Run only inside the isolated PostgreSQL service network in the checks workflow.
// No host, password, URL or database is accepted from the caller.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import os from "node:os";
import postgres from "postgres";

const config = {host:"127.0.0.1",port:5432,user:"postgres",database:"coordination_bench",max:1,connect_timeout:5};
const db=postgres(config);
const clients=[];
const home="10000000-0000-4000-8000-000000000001";
const start=performance.now();
const report=(name,value)=>console.log("BENCH",name,JSON.stringify(value));
function stats(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 const percentile=q=>Number(sorted[Math.ceil(q*sorted.length)-1].toFixed(2));
 return {n:values.length,p50_ms:percentile(.5),p95_ms:percentile(.95),max_ms:percentile(1)};
}
async function reader(id){
 const sql=postgres(config);
 clients.push(sql);
 await sql`select set_config('request.jwt.claim.sub',${id},false)`;
 await sql`set role authenticated`;
 await sql`set statement_timeout='15s'`;
 return sql;
}
async function snapshots(client,stage){
 const times=[];
 let bytes;
 for(let n=-10;n<100;n++){
  const t=performance.now();
  const [{data}]=await client`select public.aangan_snapshot(${home},false) as data`;
  if(n>=0)times.push(performance.now()-t);
  assert.ok(Array.isArray(data.checkIns)&&Array.isArray(data.tasks));
  if(stage==="history")assert.equal(data.checkIns.length,100);
  bytes=Buffer.byteLength(JSON.stringify(data));
 }
 report(stage,{...stats(times),snapshot_bytes:bytes});
}
async function task(owner=null){
 const [{id}]=await db`insert into aangan.tasks(household_id,title,scheduled_at,owner_id)
  values(${home},'Fictional errand',now()+interval '15 minutes',${owner}) returning id`;
 return id;
}
try{
 const [{ver}]=await db`select version() ver`;
 report("machine",{ver,node:process.version,cpu:os.cpus()[0]?.model,cores:os.availableParallelism(),ram_MiB:Math.round(os.totalmem()/1048576)});
 const [a,b,ma]=await Promise.all(["Anaya","Kabir","Ma"].map(async name=>(await db`select id,user_id from aangan.memberships where household_id=${home} and display_name=${name}`)[0]));
 const first=await reader(a.user_id),second=await reader(b.user_id);
 await snapshots(first,"seed");
 await db`insert into aangan.check_ins(household_id,actor_id,kind,note,created_at)
 select ${home},${ma.id},'note','Fictional journey '||n,now()-n*interval '1 hour' from generate_series(1,10000) n`;
 await db`analyze aangan.check_ins`;
 await snapshots(first,"history");
 const plan=await db`explain (analyze,buffers) select id,actor_id,note,created_at from aangan.check_ins
  where household_id=${home} order by created_at desc,id desc limit 100`;
 for(const row of plan)console.log("HISTORY PLAN",row["QUERY PLAN"]);
 const accept=[];
 for(let n=0;n<50;n++){
  const id=await task(a.id);
  const [{data}]=await first`select public.aangan_change_task(${home},${id},1,'offer',${randomUUID()},${b.id}) as data`;
  const key=randomUUID(),t=performance.now();
  const [{result}]=await second`select public.aangan_change_task(${home},${id},2,'accept',${key},null,${data.transferId}) as result`;
  accept.push(performance.now()-t);
  assert.equal(result.owner,b.id);
  assert.equal(result.version,3);
 }
 report("accept",stats(accept));
 const people=await db`with made as (insert into auth.users(email) select 'bench'||n||'@aangan.test' from generate_series(1,50) n returning id,email)
 insert into aangan.memberships(household_id,user_id,display_name,role)
 select ${home},id,split_part(email,'@',1),'helper' from made returning user_id,id`;
 const workers=await Promise.all(people.map(async p=>({...p,sql:await reader(p.user_id),key:randomUUID()})));
 const id=await task();
 const claim=w=>w.sql`select public.aangan_change_task(${home},${id},1,'claim',${w.key}) as data`;
 const monitor=postgres(config);
 clients.push(monitor);
 let pending;
 // Hold the target until all 50 independent connections are actually waiting.
 await db.begin(async gate=>{
  await gate`select id from aangan.tasks where id=${id} for update`;
  pending=Promise.allSettled(workers.map(w=>claim(w)));
  const deadline=performance.now()+8000;
  // Observe in fresh autocommit snapshots outside the locking transaction.
  for(;;){
   const [{n}]=await monitor`select count(*)::int as n from pg_stat_activity where datname=current_database() and state='active' and wait_event_type='Lock' and query ilike '%aangan_change_task%'`;
   if(n===50)break;
   assert.ok(performance.now()<deadline,"Only "+n+" concurrent waiters");
   await new Promise(r=>setTimeout(r,15));
  }
 });
 const results=await pending;
 const winner=results.findIndex(r=>r.status==="fulfilled");
 assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
 assert.equal(results.filter(r=>r.status==="rejected"&&r.reason.code==="PT412").length,49);
 const replay=await claim(workers[winner]);
 assert.deepEqual(replay[0].data,results[winner].value[0].data);
 const [row]=await db`select owner_id,version,(select count(*)::int from aangan.write_receipts where household_id=${home} and response_body->>'id'=${id}) receipts from aangan.tasks where id=${id}`;
 assert.equal(row.owner_id,workers[winner].id);
 assert.equal(row.version,2);
 assert.equal(row.receipts,1);
 const [size]=await db`select pg_database_size(current_database())::text as bytes`;
 report("race",{waiting:50,successes:1,stale:49,version:row.version,receipts:row.receipts,duplicate_writes:0,database_bytes:Number(size.bytes),total_ms:Math.round(performance.now()-start)});
}finally{
 await Promise.all([db,...clients].map(sql=>sql.end({timeout:3})));
}
