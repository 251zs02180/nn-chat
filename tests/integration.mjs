import assert from "node:assert/strict";
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:5173";
if(!["127.0.0.1","localhost"].includes(new URL(base).hostname))throw new Error("Tests create disposable data; localhost only.");
const stamp=Date.now().toString(36);
const password=crypto.randomUUID()+"!";
async function send(body,cookie="",csrf="",origin=base){
 const r=await fetch(base+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json",Origin:origin,...(cookie?{Cookie:cookie}:{}),...(csrf?{"X-CSRF-Token":csrf}:{})},body:JSON.stringify(body)});
 const text=await r.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}
 return {status:r.status,data,cookie:r.headers.get("set-cookie")?.split(";")[0],setCookie:r.headers.get("set-cookie")};
}
async function read(cookie=""){const r=await fetch(base+"/api/chat",{headers:cookie?{Cookie:cookie}:{}});assert.equal(r.status,200);return r.json();}
const guest=await read();assert.equal(guest.user,null);
assert.equal((await send({action:"post",content:"guest"})).status,401);
assert.equal((await send({action:"register",username:"short",password:"abc",displayName:"短い"})).status,400);
const a=await send({action:"register",username:"test_a_"+stamp,password,displayName:"検証A"});
assert.equal(a.status,200);assert.match(a.setCookie,/HttpOnly/);assert.match(a.setCookie,/SameSite=Lax/);
const sa=await read(a.cookie);assert.equal(sa.user.displayName,"検証A");assert.ok(sa.csrf);
assert.equal((await send({action:"register",username:"test_a_"+stamp,password,displayName:"重複"})).status,409);
assert.equal((await send({action:"login",username:"test_a_"+stamp,password:password+"wrong"})).status,401);
assert.equal((await send({action:"post",content:"no token"},a.cookie)).status,403);
assert.equal((await send({action:"post",content:"cross origin"},a.cookie,sa.csrf,"https://example.invalid")).status,403);
assert.equal((await send({action:"post",content:" "},a.cookie,sa.csrf)).status,400);
assert.equal((await send({action:"post",content:"a".repeat(1001)},a.cookie,sa.csrf)).status,400);
const content='<script>alert("xss")</script>\n改行を保存';
assert.equal((await send({action:"post",content},a.cookie,sa.csrf)).status,201);
const saved=(await read()).posts.find(p=>p.userId===sa.user.id&&p.content===content);assert.ok(saved);
const b=await send({action:"register",username:"test_b_"+stamp,password,displayName:"検証B"});assert.equal(b.status,200);
const sb=await read(b.cookie);
assert.equal((await send({action:"delete",id:saved.id},b.cookie,sb.csrf)).status,403);
assert.ok((await read()).posts.find(p=>p.id===saved.id));
assert.equal((await send({action:"delete",id:saved.id},a.cookie,sa.csrf)).status,200);
assert.ok(!(await read()).posts.find(p=>p.id===saved.id));
assert.equal((await send({action:"logout"},a.cookie,sa.csrf)).status,200);
assert.equal((await read(a.cookie)).user,null);
const login=await send({action:"login",username:"test_a_"+stamp,password});assert.equal(login.status,200);
assert.equal((await read(login.cookie)).user.id,sa.user.id);
console.log("PASS: registration, duplicate IDs, password validation, login/logout, persistence, CSRF, origin checks, post limits, author-only deletion.");
