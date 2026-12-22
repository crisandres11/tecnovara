(()=>{
"use strict";
const tokenInput=document.getElementById("token"),connect=document.getElementById("connect"),login=document.getElementById("login"),dashboard=document.getElementById("dashboard"),list=document.getElementById("list"),count=document.getElementById("count"),empty=document.getElementById("empty"),status=document.getElementById("status"),refresh=document.getElementById("refresh"),logoutButton=document.getElementById("logout");
let adminToken="";
function setStatus(message,error){status.textContent=message||"";status.classList.toggle("error",Boolean(error));}
async function api(options={}){const response=await fetch("/api/reportes-admin",{...options,cache:"no-store",headers:{"Accept":"application/json","Authorization":"Bearer "+adminToken,...(options.headers||{})}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"No se pudo completar la solicitud.");return data;}
function date(value){if(!value||!Number.isFinite(Date.parse(value)))return"Fecha no disponible";return new Date(value).toLocaleString("es-CL",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});}
const stateNames={pendiente:"Pendiente",revision:"En revisión",resuelto:"Resuelto"};
function card(item){
 const article=document.createElement("article");article.className="card";
 const meta=document.createElement("div");meta.className="meta";
 const type=document.createElement("span");type.className="type";type.textContent=item.tipo==="usuario"?"Reporte de usuario":item.tipo==="reporte"?"Reporte de problema":"Recomendación";
 const sent=document.createElement("time");sent.textContent=date(item.fecha_envio);
 const state=document.createElement("span");state.className="state "+item.estado;state.textContent=stateNames[item.estado]||"Pendiente";meta.append(type,sent,state);
 const subject=document.createElement("h3");subject.className="subject";subject.textContent=item.asunto;
 const description=document.createElement("p");description.className="description";description.textContent=item.descripcion;
 article.append(meta,subject);\n if(item.tipo==="usuario"&&item.usuario_reportado){const target=document.createElement("p");target.className="related";target.textContent="Usuario reportado: @"+item.usuario_reportado;article.append(target);}\n article.append(description);
 if(item.respuesta){const reply=document.createElement("div");reply.className="admin-reply-preview";const label=document.createElement("strong");label.textContent="Respuesta visible para la persona:";const text=document.createElement("p");text.textContent=item.respuesta;reply.append(label,text);article.append(reply);}
 if(item.pagina){const related=document.createElement("p");related.className="related";related.textContent="Página o curso: "+item.pagina;article.append(related);}
 const replyBox=document.createElement("div");replyBox.className="reply-editor";const replyLabel=document.createElement("label");replyLabel.textContent="Respuesta para quien envió el mensaje";const reply=document.createElement("textarea");reply.maxLength=1200;reply.rows=3;reply.value=item.respuesta||"";replyLabel.appendChild(reply);const saveReply=document.createElement("button");saveReply.type="button";saveReply.textContent="Guardar respuesta";saveReply.addEventListener("click",()=>updateReply(item.id,reply.value,saveReply));replyBox.append(replyLabel,saveReply);article.append(replyBox);
 const actions=document.createElement("div");actions.className="card-actions";
 [["pendiente","Volver a pendiente"],["revision","En revisión"],["resuelto","Marcar resuelto"]].forEach(([value,label])=>{const button=document.createElement("button");button.type="button";button.textContent=label;button.disabled=item.estado===value; if(value==="resuelto")button.classList.add("done");button.addEventListener("click",()=>update(item.id,value,button));actions.append(button);});
 article.append(actions);return article;
}
function render(items){list.replaceChildren(...items.map(card));count.textContent=items.length+(items.length===1?" mensaje":" mensajes");empty.hidden=items.length!==0;}
async function load(){refresh.disabled=true;setStatus("Cargando mensajes…");try{const data=await api();const items=Array.isArray(data.reportes)?data.reportes:[];render(items);setStatus("");}catch(error){setStatus(error.message,true);if(/no autorizado/i.test(error.message))logout();}finally{refresh.disabled=false;}}
async function update(id,estado,button){const cardElement=button.closest(".card");cardElement.querySelectorAll("button").forEach(item=>item.disabled=true);setStatus("Actualizando estado…");try{await api({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,estado})});setStatus("Estado actualizado.");await load();}catch(error){setStatus(error.message,true);cardElement.querySelectorAll("button").forEach(item=>item.disabled=false);}}
async function updateReply(id,respuesta,button){button.disabled=true;setStatus("Guardando respuesta…");try{await api({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,respuesta})});setStatus("Respuesta guardada. La persona podrá verla en su panel de aprendizaje.");await load();}catch(error){setStatus(error.message,true);}finally{button.disabled=false;}}
function logout(){adminToken="";tokenInput.value="";dashboard.hidden=true;login.hidden=false;list.replaceChildren();count.textContent="";setStatus("");}
async function enter(){const candidate=tokenInput.value.trim();if(!candidate){setStatus("Introduce la clave de administración.",true);return;}adminToken=candidate;connect.disabled=true;try{const data=await api();login.hidden=true;dashboard.hidden=false;render(Array.isArray(data.reportes)?data.reportes:[]);setStatus("");}catch(error){adminToken="";setStatus(error.message,true);}finally{connect.disabled=false;}}
connect.addEventListener("click",enter);tokenInput.addEventListener("keydown",event=>{if(event.key==="Enter")enter();});refresh.addEventListener("click",load);logoutButton.addEventListener("click",logout);
})();
