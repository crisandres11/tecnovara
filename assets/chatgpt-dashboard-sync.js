(function () {
"use strict";
var current=document.currentScript,justCompleted=current&&current.getAttribute("data-course")||"";
var PROFILE_KEY="tecnovara-perfil",OWNER_KEY="tecnovara-profile-owner",HISTORY_KEY="tecnovara-dashboard-history";
var CATALOG={
"canva":{storage:"tecnovara-canva",total:10},"canva-parte-2":{storage:"tecnovara-canva2",total:6},
"gmail":{storage:"tecnovara-gmail",total:7},"gmail-parte-2":{storage:"tecnovara-gmail2",total:6},
"gmail-parte-3":{storage:"tecnovara-gmail3",total:6},"google-forms":{storage:"tecnovara-forms",total:8},
"google-docs":{storage:"tecnovara-docs",total:6},"google-docs-parte-2":{storage:"tecnovara-docs2",total:6},
"google-docs-parte-3":{storage:"tecnovara-docs3",total:6},"google-meet":{storage:"tecnovara-meet",total:5},
"classroom":{storage:"tecnovara-classroom",total:6},"google-drive":{storage:"tecnovara-drive",total:6},
"chatgpt-resumir-documento":{storage:"tecnovara-chatgpt-resumen",total:6}};
var ALIASES={"tecnovara-canva":"canva","tecnovara-canva2":"canva-parte-2","tecnovara-gmail":"gmail","tecnovara-gmail2":"gmail-parte-2","tecnovara-gmail3":"gmail-parte-3","gmail - parte 3":"gmail-parte-3","tecnovara-forms":"google-forms","tecnovara-docs":"google-docs","tecnovara-docs2":"google-docs-parte-2","tecnovara-docs3":"google-docs-parte-3","tecnovara-meet":"google-meet","tecnovara-classroom":"classroom","tecnovara-drive":"google-drive","tecnovara-chatgpt-resumen":"chatgpt-resumir-documento"};
function read(k,d){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v&&typeof v==="object"?v:d}catch(_){return d}}
function date(){var p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()),o={};p.forEach(function(x){o[x.type]=x.value});return o.year+"-"+o.month+"-"+o.day}
function id(v){v=String(v||"").trim().toLowerCase();return ALIASES[v]||v}
function stats(completed){var x=read("tecnovara-aprendizaje",{}),s=read("tecnovara-racha",{});return{xp:Math.max(0,Number(x.totalXP)||0),completed:completed,perfectWeeks:Math.max(0,Number(s.perfectWeeks)||0),streak:Math.max(0,Number(s.currentStreak)||0)}}
function build(){var xp=read("tecnovara-aprendizaje",{}),ids=Array.isArray(xp.completedCourses)?xp.completedCourses.map(id):[],history=read(HISTORY_KEY,{}),today=date();
if(justCompleted&&CATALOG[justCompleted]){history[justCompleted]=today;try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history))}catch(_){}}
Object.keys(history).forEach(function(k){if(CATALOG[k]&&ids.indexOf(k)<0)ids.push(k)});
ids=ids.filter(function(k,i,a){return CATALOG[k]&&a.indexOf(k)===i});
var progress=[];Object.keys(CATALOG).forEach(function(k){if(ids.indexOf(k)>=0)return;var s=read(CATALOG[k].storage,null);if(!s||!Array.isArray(s.done)||!s.done.length)return;var n=Math.min(CATALOG[k].total,s.done.length);if(n>0&&n<CATALOG[k].total)progress.push({id:k,lessonsDone:n,totalLessons:CATALOG[k].total})});
var dates={};Object.keys(history).forEach(function(k){if(CATALOG[k]&&/^\\d{4}-\\d{2}-\\d{2}$/.test(history[k]))dates[k]=history[k]});
var streak=read("tecnovara-racha",{});return{completedCourses:ids,completionDates:dates,inProgressCourses:progress,lastLearningDate:streak.lastCompletedDate||Object.keys(dates).map(function(k){return dates[k]}).sort().pop()||""}}
async function sync(){var p=read(PROFILE_KEY,null),key="";try{key=localStorage.getItem(OWNER_KEY)||""}catch(_){}if(!p||!p.username||!p.name||key.length<32)return{skipped:true};var data=build(),m=stats(data.completedCourses.length);
var a=await fetch("/api/perfiles",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"register",username:p.username,name:p.name,ownerKey:key,stats:m}),cache:"no-store"});if(!a.ok)throw Error("No se pudieron sincronizar las estadísticas del perfil.");
var r=await fetch("/api/chatgpt-dashboard",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.assign({action:"sync",username:p.username,ownerKey:key},data)),cache:"no-store"});var result=await r.json().catch(function(){return{}});if(!r.ok)throw Error(result.error||"No se pudo sincronizar el progreso.");return result}
window.TecnovaraDashboardSync=sync;sync().catch(function(e){if(window.console&&console.info)console.info("[TECNOVARA Dashboard] Sincronización pendiente:",e.message)});
})();