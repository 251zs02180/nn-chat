import { env } from "cloudflare:workers";
import { digest, hashPassword, randomToken, verifyPassword } from "../../../lib/password";
type Session={id:string;username:string;displayName:string;csrf:string;tokenHash:string};
const cookieName="nn_session";
function reply(data:unknown,status=200,cookie?:string){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...(cookie?{"Set-Cookie":cookie}:{})}});}
function db(){if(!env.DB)throw new Error("Database binding missing");return env.DB;}
function sessionCookie(request:Request,value:string,age:number){return `${cookieName}=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${age}${new URL(request.url).protocol==="https:"?"; Secure":""}`;}
async function currentSession(request:Request):Promise<Session|null>{
 const token=request.headers.get("cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(cookieName+"="))?.slice(cookieName.length+1);
 if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 return db().prepare("SELECT u.id,u.username,u.display_name AS displayName,s.csrf,s.token_hash AS tokenHash FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?").bind(await digest(token),Date.now()).first<Session>();
}
async function limited(key:string,max:number,window:number){
 const now=Date.now();
 const row=await db().prepare("INSERT INTO rate_limits (key,hits,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<? THEN 1 ELSE hits+1 END,expires_at=CASE WHEN expires_at<? THEN excluded.expires_at ELSE expires_at END RETURNING hits").bind(key,now+window,now,now).first<{hits:number}>();
 return !row||row.hits>max;
}
export async function GET(request:Request){
 try{
  const s=await currentSession(request);
  const rows=await db().prepare("SELECT p.id,p.user_id AS userId,p.content,p.created_at AS createdAt,u.display_name AS displayName,u.username FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC,p.id DESC LIMIT 200").all();
  return reply({user:s?{id:s.id,username:s.username,displayName:s.displayName}:null,csrf:s?.csrf??null,posts:rows.results.reverse()});
 }catch(e){console.error("chat.read",e);return reply({error:"読み込めませんでした。少し待って再度お試しください。"},503);}
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return reply({error:"この操作は許可されていません。"},403);
 if(!request.headers.get("content-type")?.startsWith("application/json"))return reply({error:"送信形式が正しくありません。"},415);
 if(Number(request.headers.get("content-length")||0)>16000)return reply({error:"送信内容が長すぎます。"},413);
 try{
  const raw=await request.text();if(raw.length>16000)return reply({error:"送信内容が長すぎます。"},413);
  let body:Record<string,unknown>;try{body=JSON.parse(raw);}catch{return reply({error:"入力内容を確認してください。"},400);}
  if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"入力内容を確認してください。"},400);
  if(body.action==="register"||body.action==="login"){
   const username=typeof body.username==="string"?body.username.trim().toLowerCase():"";
   const password=typeof body.password==="string"?body.password:"";
   if(!/^[a-z0-9_]{3,24}$/.test(username)||password.length<10||password.length>128)return reply({error:"IDは半角英数字・_の3〜24文字、パスワードは10〜128文字にしてください。"},400);
   const ip=await digest(request.headers.get("cf-connecting-ip")||"local");
   if(await limited("auth:"+ip,30,900000)||await limited("account:"+username,15,900000))return reply({error:"試行回数が多いため、15分ほど待ってからお試しください。"},429);
   let userId:string;
   if(body.action==="register"){
    const name=typeof body.displayName==="string"?body.displayName.trim():"";if(!name||name.length>24)return reply({error:"表示名は1〜24文字で入力してください。"},400);
    userId=crypto.randomUUID();
    const inserted=await db().prepare("INSERT INTO users (id,username,display_name,password_hash,created_at) VALUES (?,?,?,?,?) ON CONFLICT(username) DO NOTHING").bind(userId,username,name,await hashPassword(password),Date.now()).run();
    if(!inserted.meta.changes)return reply({error:"このIDは使用されています。別のIDを入力してください。"},409);
   }else{
    const user=await db().prepare("SELECT id,password_hash FROM users WHERE username=?").bind(username).first<{id:string;password_hash:string}>();
    const valid=await verifyPassword(password,user?.password_hash??"pbkdf2-sha256$100000$dummy$"+"0".repeat(64));
    if(!user||!valid)return reply({error:"IDまたはパスワードが正しくありません。"},401);userId=user.id;
   }
   const token=randomToken();const previous=await currentSession(request);
   await db().batch([
    db().prepare("DELETE FROM sessions WHERE expires_at<? OR token_hash=?").bind(Date.now(),previous?.tokenHash??""),
    db().prepare("DELETE FROM rate_limits WHERE expires_at<?").bind(Date.now()),
    db().prepare("INSERT INTO sessions (token_hash,user_id,csrf,expires_at) VALUES (?,?,?,?)").bind(await digest(token),userId,randomToken(),Date.now()+604800000)
   ]);
   return reply({ok:true},200,sessionCookie(request,token,604800));
  }
  const s=await currentSession(request);if(!s)return reply({error:"ログインしてください。"},401);
  if(request.headers.get("x-csrf-token")!==s.csrf)return reply({error:"ページを再読み込みしてからお試しください。"},403);
  if(body.action==="logout"){await db().prepare("DELETE FROM sessions WHERE token_hash=?").bind(s.tokenHash).run();return reply({ok:true},200,sessionCookie(request,"",0));}
  if(body.action==="post"){
   const content=typeof body.content==="string"?body.content.trim():"";
   if(!content||content.length>1000)return reply({error:"メッセージは1〜1000文字で入力してください。"},400);
   if(await limited("post:"+s.id,10,60000))return reply({error:"送信が続いています。1分ほど待ってください。"},429);
   await db().prepare("INSERT INTO posts (id,user_id,content,created_at) VALUES (?,?,?,?)").bind(crypto.randomUUID(),s.id,content,Date.now()).run();return reply({ok:true},201);
  }
  if(body.action==="delete"&&typeof body.id==="string"){
   const result=await db().prepare("DELETE FROM posts WHERE id=? AND user_id=?").bind(body.id,s.id).run();
   return result.meta.changes?reply({ok:true}):reply({error:"この投稿は削除できません。"},403);
  }
  return reply({error:"操作が見つかりません。"},400);
 }catch(e){console.error("chat.write",e);return reply({error:"操作を完了できませんでした。もう一度お試しください。"},503);}
}
