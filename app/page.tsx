"use client";
import {useCallback,useEffect,useRef,useState} from "react";
type User={id:string;username:string;displayName:string};
type Post={id:string;userId:string;username:string;displayName:string;content:string;createdAt:number};
type Data={user:User|null;csrf:string|null;posts:Post[]};
function relative(t:number){const m=Math.max(0,Math.floor((Date.now()-t)/60000));return m<1?"たった今":m<60?m+"分前":m<1440?Math.floor(m/60)+"時間前":new Date(t).toLocaleDateString("ja-JP");}
export default function Home(){
 const [data,setData]=useState<Data>({user:null,csrf:null,posts:[]}),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[auth,setAuth]=useState<"login"|"register"|null>(null),[text,setText]=useState(""),[theme,setTheme]=useState("light"),[deleteId,setDeleteId]=useState<string|null>(null);
 const bottom=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),firstLoad=useRef(true);
 const refresh=useCallback(async()=>{
  const r=await fetch("/api/chat",{cache:"no-store"}),p=await r.json() as Data & {error?:string};if(!r.ok)throw new Error(p.error);
  setData(p);setLoading(false);if(firstLoad.current){firstLoad.current=false;if(p.posts.length)setTimeout(()=>bottom.current?.scrollIntoView(),80);}
 },[]);
 useEffect(()=>{
  refresh().catch(e=>{setError(e.message);setLoading(false);});
  const timer=setInterval(()=>refresh().catch(()=>setError("自動更新に失敗しました。「更新」を押してください。")),10000);
  const saved=localStorage.getItem("nn-theme"),selected=saved==="dark"||(!saved&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";
  setTheme(selected);document.documentElement.dataset.theme=selected;return()=>clearInterval(timer);
 },[refresh]);
 useEffect(()=>{if(auth)dialog.current?.showModal();else dialog.current?.close();},[auth]);
 async function act(payload:Record<string,unknown>){
  const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json",...(data.csrf?{"X-CSRF-Token":data.csrf}:{})},body:JSON.stringify(payload)}),p=await r.json() as {error?:string};
  if(!r.ok)throw new Error(p.error);return p;
 }
 async function perform(task:()=>Promise<void>){setBusy(true);setError("");try{await task();}catch(e){setError(e instanceof Error?e.message:"操作できませんでした。");}finally{setBusy(false);}}
 async function post(){if(busy||!text.trim())return;await perform(async()=>{await act({action:"post",content:text});setText("");await refresh();setNotice("投稿しました。");setTimeout(()=>bottom.current?.scrollIntoView({behavior:"smooth"}),80);});}
 function openAuth(mode:"login"|"register"){setError("");setAuth(mode);}
 function toggleTheme(){const next=theme==="light"?"dark":"light";setTheme(next);document.documentElement.dataset.theme=next;localStorage.setItem("nn-theme",next);}
 return <div className="app-shell">
  <aside className="sidebar">
   <a href="/" className="brand"><span className="brand-mark">nn<span>•</span></span><span>NNチャット<small>みんなの会話が、ここに。</small></span></a>
   <p className="nav-label">チャットルーム</p>
   <div className="room"><span className="hash">#</span><div>みんなの広場<small>気軽に話せる共有ルーム</small></div></div>
   <div className="side-note"><span className="spark">✦</span><h2>ひとことから、つながろう。</h2><p>今日の発見や、ちょっとした疑問。思いついたことを気軽にシェアしてください。</p><span className="note-tag">NN CHAT / CLASS PROJECT</span></div>
   <div className="side-bottom"><p>投稿はサーバーに保存されます。<br/>個人情報やパスワードは投稿しないでください。</p><button className="theme-button" onClick={toggleTheme}>{theme==="light"?"☾ ダークモード":"☀ ライトモード"}</button></div>
  </aside>
  <main className="main">
   <header className="topbar"><div><p className="eyebrow">COMMUNITY ROOM</p><h1><span>#</span> みんなの広場</h1></div><div className="header-actions"><button className="mobile-theme" onClick={toggleTheme} aria-label="表示テーマを切り替え">{theme==="light"?"☾":"☀"}</button>{data.user?<><span className="signed-in"><span className="mini-avatar">{data.user.displayName.slice(0,1)}</span>{data.user.displayName}</span><button className="button quiet" disabled={busy} onClick={()=>perform(async()=>{await act({action:"logout"});await refresh();setNotice("ログアウトしました。");})}>ログアウト</button></>:<><button className="button quiet" onClick={()=>openAuth("login")}>ログイン</button><button className="button primary" onClick={()=>openAuth("register")}>はじめる</button></>}</div></header>
   <section className="conversation" aria-label="メッセージ一覧">
    <div className="welcome"><span className="welcome-icon">#</span><p className="eyebrow">WELCOME TO NN CHAT</p><h2>話そう。残そう。つながろう。</h2><p>ここは、みんなで使える小さなチャットルーム。<br/>あいさつも、アイデアも。あなたのひとことで始まります。</p><div className="welcome-tags"><span>ログインして投稿</span><span>自分の投稿を削除</span><span>会話を保存</span></div></div>
    <div className="timeline-heading"><span>ルームの会話 <small>最新200件</small></span><button onClick={()=>{setError("");refresh().catch(e=>setError(e.message));}}>更新</button></div>
    {error&&!auth&&<p className="alert" role="alert">{error}</p>}
    {loading?<p className="empty">会話を読み込んでいます…</p>:!data.posts.length?<div className="empty"><span>✧</span><h3>最初のひとことをどうぞ。</h3><p>まだ投稿がありません。会話を始めましょう。</p></div>:data.posts.map(p=><article key={p.id} className={"message "+(p.userId===data.user?.id?"mine":"")}><span className={"avatar color-"+(p.username.charCodeAt(0)%4)}>{p.displayName.slice(0,1)}</span><div className="message-body"><div className="message-meta"><strong>{p.displayName}</strong>{p.userId===data.user?.id&&<span className="you-badge">あなた</span>}<time dateTime={new Date(p.createdAt).toISOString()} title={new Date(p.createdAt).toLocaleString("ja-JP")}>{relative(p.createdAt)}</time></div><p className="message-content">{p.content}</p>{p.userId===data.user?.id&&<div className="delete-area">{deleteId===p.id?<><span>この投稿を削除しますか？</span><button className="danger" disabled={busy} onClick={()=>perform(async()=>{await act({action:"delete",id:p.id});await refresh();setDeleteId(null);setNotice("投稿を削除しました。");})}>削除する</button><button disabled={busy} onClick={()=>setDeleteId(null)}>やめる</button></>:<button aria-label="自分の投稿を削除" onClick={()=>setDeleteId(p.id)}>削除</button>}</div>}</div></article>)}
    <div ref={bottom}/>
   </section>
   <footer className="composer-wrap">{data.user?<form className="composer" onSubmit={e=>{e.preventDefault();post();}}><label htmlFor="message" className="sr-only">メッセージ</label><textarea id="message" rows={2} maxLength={1000} placeholder="みんなの広場にメッセージを送る…" value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();post();}}}/><div className="composer-controls"><span><span className="shortcut">Ctrl / ⌘ + Enter</span> で送信 <span className="counter">{text.length} / 1000</span></span><button className="button primary" disabled={busy||!text.trim()}>{busy?"送信中…":"投稿する"}</button></div></form>:<div className="guest-composer"><span className="guest-icon">✎</span><div><strong>あなたも会話に参加しませんか？</strong><p>アカウントを作ると、メッセージを投稿できます。</p></div><button className="button primary" onClick={()=>openAuth("register")}>無料で登録する</button></div>}<div className="footer-meta"><span role="status" aria-live="polite">{notice||"会話は10秒ごとに自動更新されます"}</span><span>NN CHAT</span></div></footer>
  </main>
  <dialog ref={dialog} onCancel={()=>setAuth(null)} onClick={e=>{if(e.target===dialog.current)setAuth(null);}}><div className="auth-panel"><button className="close" aria-label="閉じる" onClick={()=>setAuth(null)}>×</button><span className="brand-mark">nn<span>•</span></span><p className="eyebrow">JOIN THE CONVERSATION</p><h2>{auth==="register"?"会話を、はじめよう。":"おかえりなさい。"}</h2><p className="auth-description">{auth==="register"?"登録して、みんなの広場に参加しましょう。":"ログインして、会話の続きを楽しみましょう。"}</p><form key={auth} onSubmit={e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));perform(async()=>{await act({action:auth,...values});await refresh();setAuth(null);setNotice("会話を始めましょう。");});}}>
   {auth==="register"&&<label>表示名<input name="displayName" required maxLength={24} placeholder="例：はる" autoComplete="nickname"/></label>}
   <label>ユーザーID<input name="username" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]{3,24}" placeholder="例：haru_01" autoComplete="username"/><small>半角英数字・_（3〜24文字）</small></label>
   <label>パスワード<input name="password" type="password" required minLength={10} maxLength={128} autoComplete={auth==="register"?"new-password":"current-password"}/><small>10文字以上。他のサービスと違うものをご使用ください。</small></label>
   {error&&<p className="alert" role="alert">{error}</p>}<button className="button primary full" disabled={busy}>{busy?"確認しています…":auth==="register"?"登録して参加する":"ログイン"}</button>
  </form><p className="auth-switch">{auth==="register"?"すでにアカウントをお持ちですか？":"はじめて利用しますか？"}<button disabled={busy} onClick={()=>openAuth(auth==="register"?"login":"register")}>{auth==="register"?"ログイン":"新規登録"}</button></p><p className="auth-note">授業の制作作品です。パスワードの再発行には対応していません。</p></div></dialog>
 </div>;
}
