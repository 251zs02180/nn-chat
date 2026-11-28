const encoder = new TextEncoder();
const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), x => x.toString(16).padStart(2,"0")).join("");
export function randomToken(){return hex(crypto.getRandomValues(new Uint8Array(32)));}
export async function digest(value:string){return hex(await crypto.subtle.digest("SHA-256",encoder.encode(value)));}
export async function hashPassword(password:string,salt=randomToken()){
 const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:encoder.encode(salt),iterations:100000},key,256);
 return `pbkdf2-sha256$100000$${salt}$${hex(bits)}`;
}
export async function verifyPassword(password:string,stored:string){
 const parts=stored.split("$");if(parts.length!==4||parts[0]!=="pbkdf2-sha256"||parts[1]!=="100000")return false;
 const actual=await hashPassword(password,parts[2]);let diff=actual.length^stored.length;
 for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^(stored.charCodeAt(i)||0);
 return diff===0;
}
