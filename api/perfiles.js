"use strict";
const admin=require("firebase-admin");
const {createHash}=require("node:crypto");
const DB=process.env.FIREBASE_DATABASE_URL, SA=process.env.FIREBASE_SERVICE_ACCOUNT_JSON, ORIGIN="https://tecnovara.vercel.app";
function db(){if(!DB||!SA)throw Error("Firebase no configurado");let c;try{c=JSON.parse(SA)}catch{throw Error("Credenciales Firebase inválidas")}const a=admin.apps.length?admin.app():admin.initializeApp({credential:admin.credential.cert(c),databaseURL:DB});return admin.database(a)}
function send(res,s,v){res.status(s).setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");return res.send(JSON.stringify(v))}
function username(v){return typeof v==="string"&&/^[a-z0-9_]{3,20}$/.test(v)}
function ownerHash(v){return typeof v==="string"&&v.length>=32&&v.length<=128?createHash("sha256").update(v).digest("hex"):""}
function owns(p,k){const h=ownerHash(k);return Boolean(h&&p&&p.ownerHash&&h===p.ownerHash)}
module.exports=async function(req,res){
 const o=req.headers.origin;if(o&&o!==ORIGIN)return send(res,403,{error:"Origen no autorizado."});
 if(o===ORIGIN){res.setHeader("Access-Control-Allow-Origin",ORIGIN);res.setHeader("Vary","Origin")}
 if(req.method==="OPTIONS"){res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Content-Type");return res.status(204).end()}
 if(req.method!=="GET"&&req.method!=="POST")return send(res,405,{error:"Método no permitido."});
 try{
  const root=db().ref("perfiles_publicos");
  if(req.method==="GET"){
   const action=String(req.query.action||"");
   if(action==="directory"){const s=await root.orderByKey().limitToFirst(100).get();return send(res,200,{users:Object.values(s.val()||{}).filter(p=>!(p&&p.moderation&&p.moderation.banned===true)).map(publicProfile)})}
   if(action==="search"){const q=String(req.query.q||"").toLowerCase().replace(/^@/,"").slice(0,20);if(q.length<3)return send(res,200,{users:[]});const s=await root.orderByKey().startAt(q).endAt(q+"\uf8ff").limitToFirst(25).get();return send(res,200,{users:Object.values(s.val()||{}).filter(p=>!(p&&p.moderation&&p.moderation.banned===true)).map(publicProfile)})}
   if(action==="profile"){const u=String(req.query.username||"").toLowerCase();if(!username(u))return send(res,400,{error:"Usuario no válido."});const s=await root.child(u).get();return s.exists()&&!(s.val().moderation&&s.val().moderation.banned===true)?send(res,200,{profile:publicProfile(s.val())}):send(res,404,{error:"No encontramos ese perfil."})}
   if(action==="friends"){const u=String(req.query.username||"").toLowerCase();if(!username(u))return send(res,400,{error:"Usuario no válido."});const own=await root.child(u).get();if(!own.exists()||!owns(own.val(),req.query.ownerKey))return send(res,403,{error:"No se pudo verificar la propiedad del perfil."});const s=await db().ref("amistades/"+u).get();return send(res,200,{friends:Object.values(s.val()||{}).filter(x=>x&&x.status==="accepted").map(x=>x.username),incoming:Object.values(s.val()||{}).filter(x=>x&&x.status==="pending"&&x.direction==="incoming").map(x=>x.username)})}
   return send(res,400,{error:"Acción no válida."});
  }
  const b=req.body&&typeof req.body==="object"?req.body:{},action=b.action,from=String(b.username||"").toLowerCase();
  if(action==="register"){
   if(!username(from)||typeof b.name!=="string"||b.name.trim().length<2||b.name.trim().length>40)return send(res,400,{error:"Perfil no válido."});
   const key=ownerHash(b.ownerKey);if(!key)return send(res,400,{error:"Clave de perfil no válida."});const stats=b.stats&&typeof b.stats==="object"?b.stats:{},profile={username:from,name:b.name.trim(),xp:Math.max(0,Math.min(10000000,Number(stats.xp)||0)),completed:Math.max(0,Math.min(10000,Number(stats.completed)||0)),perfectWeeks:Math.max(0,Math.min(10000,Number(stats.perfectWeeks)||0)),streak:Math.max(0,Math.min(10000,Number(stats.streak)||0)),updatedAt:new Date().toISOString()};
   const ref=root.child(from),old=await ref.get();if(old.exists()&&old.val().moderation&&old.val().moderation.banned===true)return send(res,403,{error:"Este perfil está suspendido. Si crees que es un error, contacta a TECNOVARA."});if(old.exists()&&!owns(old.val(),b.ownerKey))return send(res,409,{error:"Ese nombre de usuario ya está ocupado."});
   const verified=old.exists()&&old.val().verified===true;profile.verified=verified;profile.ownerHash=key;await ref.set(profile);return send(res,200,{ok:true,profile:publicProfile(profile)});
  }
  if(action==="request"||action==="respond"){
   const to=String(b.to||"").toLowerCase();if(!username(from)||!username(to)||from===to)return send(res,400,{error:"Solicitud no válida."});
   const [a,z]=await Promise.all([root.child(from).get(),root.child(to).get()]);if(!a.exists()||!z.exists())return send(res,404,{error:"Uno de los perfiles no existe."});if((a.val().moderation&&a.val().moderation.banned)||(z.val().moderation&&z.val().moderation.banned))return send(res,403,{error:"No se puede realizar esta acción porque uno de los perfiles está suspendido."});if(!owns(a.val(),b.ownerKey))return send(res,403,{error:"No se pudo verificar la propiedad del perfil."});
   const ref=db().ref("amistades");
   if(action==="request"){const existing=await ref.child(to+"/"+from).get();if(existing.exists())return send(res,409,{error:"Ya existe una solicitud o amistad."});await ref.child(to+"/"+from).set({username:from,status:"pending",direction:"incoming",createdAt:new Date().toISOString()});await ref.child(from+"/"+to).set({username:to,status:"pending",direction:"outgoing",createdAt:new Date().toISOString()});return send(res,200,{ok:true})}
   const accept=b.accept===true;const incoming=await ref.child(from+"/"+to).get();if(!incoming.exists()||incoming.val().status!=="pending"||incoming.val().direction!=="incoming")return send(res,404,{error:"No hay solicitud pendiente."});
   if(accept){const stamp=new Date().toISOString();await ref.child(from+"/"+to).set({username:to,status:"accepted",since:stamp});await ref.child(to+"/"+from).set({username:from,status:"accepted",since:stamp})}else{await ref.child(from+"/"+to).remove();await ref.child(to+"/"+from).remove()}return send(res,200,{ok:true});
  }
  return send(res,400,{error:"Acción no válida."});
 }catch(e){console.error("[TECNOVARA perfiles]",e.message);return send(res,500,{error:"No se pudo procesar la solicitud."})}
};
function publicProfile(p){return {username:p.username,name:p.name,verified:p.verified===true,xp:Number(p.xp)||0,completed:Number(p.completed)||0,perfectWeeks:Number(p.perfectWeeks)||0,streak:Number(p.streak)||0,updatedAt:p.updatedAt||""}}
