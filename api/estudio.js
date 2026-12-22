"use strict";
const admin=require("firebase-admin");
const {randomUUID,createHash}=require("node:crypto");
const DB=process.env.FIREBASE_DATABASE_URL,SA=process.env.FIREBASE_SERVICE_ACCOUNT_JSON,ORIGIN="https://tecnovara.vercel.app";
function db(){if(!DB||!SA)throw Error("Firebase no configurado");let c;try{c=JSON.parse(SA)}catch{throw Error("Credenciales Firebase inválidas")}const a=admin.apps.length?admin.app():admin.initializeApp({credential:admin.credential.cert(c),databaseURL:DB});return admin.database(a)}
function send(res,s,v){res.status(s).setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");return res.send(JSON.stringify(v))}
function validUser(v){return typeof v==="string"&&/^[a-z0-9_]{3,20}$/.test(v)}
function hash(v){return typeof v==="string"&&v.length>=32&&v.length<=128?createHash("sha256").update(v).digest("hex"):""}
function owns(p,k){const h=hash(k);return Boolean(h&&p&&p.ownerHash&&h===p.ownerHash)}
function safePath(v){return typeof v==="string"&&v.length<=300&&v.startsWith("/")&&!v.startsWith("//")&&!/[\u0000-\u001f]/.test(v)&&!v.includes("\\")}
async function profile(database,u,key){const s=await database.ref("perfiles_publicos/"+u).get();if(!s.exists()||!owns(s.val(),key))throw Object.assign(Error("No se pudo verificar tu perfil."),{status:403});if(s.val().moderation&&s.val().moderation.banned===true)throw Object.assign(Error("Este perfil está suspendido y no puede participar en salas de estudio."),{status:403});return s.val()}
async function member(database,id,u){const s=await database.ref("estudios/"+id).get();if(!s.exists())throw Object.assign(Error("La sala no existe."),{status:404});const room=s.val(),m=room.members&&room.members[u];if(!m||m.status!=="accepted"||room.status!=="active")throw Object.assign(Error("No tienes acceso a esta sala."),{status:403});return room}
async function friends(database,a,b){const s=await database.ref("amistades/"+a+"/"+b).get();return s.exists()&&s.val().status==="accepted"}
async function rate(database,u){const ref=database.ref("estudios_control/"+u),now=Date.now();const t=await ref.transaction(v=>{if(!v||now-v.start>=60000)return{start:now,count:1};return{start:v.start,count:Math.min(31,(Number(v.count)||0)+1)}});return Number(t.snapshot.val()?.count||0)>30}
module.exports=async function(req,res){
 const origin=req.headers.origin;if(origin&&origin!==ORIGIN)return send(res,403,{error:"Origen no autorizado."});if(origin===ORIGIN){res.setHeader("Access-Control-Allow-Origin",ORIGIN);res.setHeader("Vary","Origin")}
 if(req.method==="OPTIONS"){res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Content-Type");return res.status(204).end()}
 if(req.method!=="GET"&&req.method!=="POST")return send(res,405,{error:"Método no permitido."});
 try{
  const database=db(),root=database.ref("estudios");
  if(req.method==="GET"){
   const u=String(req.query.username||"").toLowerCase(),key=req.query.ownerKey,action=String(req.query.action||"");if(!validUser(u))return send(res,400,{error:"Usuario no válido."});await profile(database,u,key);
   if(action==="list"){const s=await root.get(),rooms=Object.values(s.val()||{}).filter(x=>x&&x.status==="active"&&x.members&&x.members[u]).map(x=>({id:x.id,title:x.title,host:x.host,courseUrl:x.courseUrl||"",status:x.members[u].status,createdAt:x.createdAt,memberCount:Object.values(x.members).filter(m=>m.status==="accepted").length})).slice(0,50);return send(res,200,{rooms})}
   const id=String(req.query.id||"");if(!/^[0-9a-f-]{36}$/i.test(id))return send(res,400,{error:"Sala no válida."});const room=await member(database,id,u);
   if(action==="room")return send(res,200,{room:{id:room.id,title:room.title,host:room.host,courseUrl:room.courseUrl||"",courseStatus:room.courseStatus||"active",completedBy:room.completedBy||{},status:room.status,members:Object.entries(room.members||{}).map(([username,m])=>({username,status:m.status,joinedAt:m.joinedAt||""})),updatedAt:room.updatedAt}});
   if(action==="messages"){const s=await database.ref("estudios_mensajes/"+id).limitToLast(80).get();return send(res,200,{messages:Object.entries(s.val()||{}).map(([messageId,m])=>({id:messageId,username:m.username,text:m.text,createdAt:m.createdAt}))})}
   return send(res,400,{error:"Acción no válida."});
  }
  const b=req.body&&typeof req.body==="object"&&!Array.isArray(req.body)?req.body:{},u=String(b.username||"").toLowerCase();if(!validUser(u))return send(res,400,{error:"Usuario no válido."});await profile(database,u,b.ownerKey);
  const action=b.action;
  if(action==="create"){
   const title=typeof b.title==="string"?b.title.trim().slice(0,70):"";if(title.length<3)return send(res,400,{error:"El nombre de la sala debe tener al menos 3 caracteres."});
   const courseUrl=safePath(b.courseUrl)?b.courseUrl:"";const invitees=Array.isArray(b.invitees)?[...new Set(b.invitees.map(x=>String(x).toLowerCase()).filter(x=>validUser(x)&&x!==u))].slice(0,8):[];
   for(const target of invitees){const [exists,back]=await Promise.all([database.ref("perfiles_publicos/"+target).get(),friends(database,u,target)]);if(!exists.exists()||!back)return send(res,403,{error:"Solo puedes invitar a amigos aceptados. Revisa: @"+target})}
   const id=randomUUID(),now=new Date().toISOString(),members={[u]:{status:"accepted",joinedAt:now}};invitees.forEach(x=>members[x]={status:"pending",invitedAt:now});
   await root.child(id).set({id,title,host:u,courseUrl,courseStatus:"active",completedBy:{},status:"active",members,createdAt:now,updatedAt:now});return send(res,201,{ok:true,id});
  }
  const id=String(b.id||"");if(!/^[0-9a-f-]{36}$/i.test(id))return send(res,400,{error:"Sala no válida."});const ref=root.child(id),snap=await ref.get();if(!snap.exists())return send(res,404,{error:"La sala no existe."});let room=snap.val();
  if(action==="accept"){const invite=room.members&&room.members[u];if(!invite||invite.status!=="pending")return send(res,403,{error:"No tienes una invitación pendiente."});if(!await friends(database,u,room.host))return send(res,403,{error:"La amistad ya no está disponible."});await ref.child("members/"+u).set({status:"accepted",joinedAt:new Date().toISOString()});return send(res,200,{ok:true})}
  await member(database,id,u);
  if(action==="message"){const text=typeof b.text==="string"?b.text.trim().slice(0,600):"";if(text.length<1)return send(res,400,{error:"El mensaje está vacío."});if(await rate(database,u))return send(res,429,{error:"Has enviado muchos mensajes. Espera un minuto."});const message={username:u,text,createdAt:new Date().toISOString()};const msgRef=database.ref("estudios_mensajes/"+id).push();await msgRef.set(message);await ref.update({updatedAt:message.createdAt});return send(res,201,{ok:true,message:{id:msgRef.key,...message}})}
  if(action==="sync"){if(room.host!==u)return send(res,403,{error:"Solo quien creó la sala puede cambiar el curso compartido."});if(!safePath(b.courseUrl))return send(res,400,{error:"La dirección del curso no es válida."});await ref.update({courseUrl:b.courseUrl,courseStatus:"active",completedBy:{},updatedAt:new Date().toISOString()});return send(res,200,{ok:true})}
  if(action==="complete"){
   const now=new Date().toISOString();await ref.child("completedBy/"+u).set(now);
   const latest=await ref.get(),current=latest.val(),accepted=Object.entries(current.members||{}).filter(([,m])=>m.status==="accepted").map(([name])=>name);
   const allDone=accepted.length>0&&accepted.every(name=>Boolean(current.completedBy&&current.completedBy[name]));
   if(allDone)await ref.update({courseStatus:"completed",courseCompletedAt:now,updatedAt:now});
   return send(res,200,{ok:true,allDone});
  }
  if(action==="leave"){if(room.host===u){await ref.update({status:"closed",closedAt:new Date().toISOString()});return send(res,200,{ok:true,closed:true})}await ref.child("members/"+u).remove();return send(res,200,{ok:true})}
  if(action==="invite"){if(room.host!==u)return send(res,403,{error:"Solo quien creó la sala puede invitar."});const target=String(b.to||"").toLowerCase();if(!validUser(target)||target===u)return send(res,400,{error:"Usuario no válido."});const [exists,ok]=await Promise.all([database.ref("perfiles_publicos/"+target).get(),friends(database,u,target)]);if(!exists.exists()||!ok)return send(res,403,{error:"Solo puedes invitar a amigos aceptados."});if(room.members&&room.members[target])return send(res,409,{error:"Ese usuario ya está en la sala o tiene una invitación."});await ref.child("members/"+target).set({status:"pending",invitedAt:new Date().toISOString()});return send(res,200,{ok:true})}
  return send(res,400,{error:"Acción no válida."});
 }catch(e){console.error("[TECNOVARA estudio]",e.message);return send(res,e.status||500,{error:e.status?e.message:"No se pudo procesar la solicitud."})}
};
