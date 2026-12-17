(function(){
"use strict";
var PREF="tecnovara-tecnotin-preferences", NAME="tecnovara-nombre", VERSION=1;
var COURSES=[
["tecnovara-canva","Canva: Parte 1",9],["tecnovara-canva2","Canva: Parte 2",5],
["tecnovara-classroom","Google Classroom",5],["tecnovara-gmail","Gmail: Parte 1",6],
["tecnovara-gmail2","Gmail: Parte 2",5],["tecnovara-gmail3","Gmail: Parte 3",5],
["tecnovara-docs","Google Docs: Parte 1",5],["tecnovara-docs2","Google Docs: Parte 2",5],
["tecnovara-drive","Google Drive",4],["tecnovara-forms","Google Forms",7],["tecnovara-meet","Google Meet",4]
];
var exportBtn=document.getElementById("backup-export"),importBtn=document.getElementById("backup-import-trigger");
var fileInput=document.getElementById("backup-file"),status=document.getElementById("backup-status");
if(!exportBtn||!importBtn||!fileInput||!status)return;
function message(text,error){status.textContent=text;status.classList.toggle("error",!!error);}
function read(key){var raw=localStorage.getItem(key);return raw===null?null:JSON.parse(raw);}
function complete(state,count){
 if(!state||typeof state!=="object"||!Array.isArray(state.done)||!state.quiz||!state.quiz.fin||state.quiz.fin.pass!==true)return false;
 for(var i=0;i<count;i++)if(state.done.indexOf(i)===-1)return false;
 return true;
}
function collect(){
 var pref=read(PREF);if(!pref||pref.completed!==true)pref=null;
 var completed={};
 COURSES.forEach(function(c){var state=read(c[0]);if(complete(state,c[2]))completed[c[0]]=state;});
 return {app:"TECNOVARA",backupVersion:VERSION,createdAt:new Date().toISOString(),data:{
 preferences:pref?{platforms:pref.platforms,name:pref.name,skills:pref.skill}:null,
 displayName:localStorage.getItem(NAME)||(pref&&pref.name)||"",completedCourses:completed
 }};
}
function validPref(p){
 return p===null||(p&&typeof p==="object"&&p.completed===true&&Array.isArray(p.platforms)&&
 p.platforms.every(function(x){return ["canva","gmail","google-forms","google-docs","google-meet","classroom","google-drive"].indexOf(x)!==-1;})&&
 typeof p.name==="string"&&p.name.length<=24&&["archivos","plataforma","otro"].indexOf(p.skill)!==-1);
}
function validate(v){
 if(!v||v.app!=="TECNOVARA"||v.backupVersion!==VERSION||!v.data||typeof v.data!=="object")throw Error("El archivo no es una copia compatible de TECNOVARA.");
 var d=v.data;
 if(!validPref(d.preferences)||typeof d.displayName!=="string"||d.displayName.length>60||
 !d.completedCourses||typeof d.completedCourses!=="object"||Array.isArray(d.completedCourses))throw Error("La estructura de la copia no es válida.");
 var courses={};
 Object.keys(d.completedCourses).forEach(function(key){
  var def=COURSES.find(function(c){return c[0]===key;});
  if(!def||!complete(d.completedCourses[key],def[2]))throw Error("La copia contiene un registro de curso no válido.");
  courses[key]=d.completedCourses[key];
 });
 return {preferences:d.preferences,displayName:d.displayName,completedCourses:courses};
}
exportBtn.addEventListener("click",function(){
 try{
  var backup=collect(),blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json;charset=utf-8"});
  var url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="tecnovara-backup-"+new Date().toISOString().slice(0,10)+".json";
  document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  message("Copia descargada. Incluye "+Object.keys(backup.data.completedCourses).length+" curso(s) completado(s).");
 }catch(e){message("No pudimos crear la copia. Comprueba el almacenamiento del navegador.",true);}
});
importBtn.addEventListener("click",function(){fileInput.click();});
fileInput.addEventListener("change",async function(){
 var file=fileInput.files&&fileInput.files[0];if(!file)return;
 try{
  if(file.size>1048576)throw Error("El archivo supera el tamaño máximo permitido de 1 MB.");
  var backup=validate(JSON.parse(await file.text())),keys=Object.keys(backup.completedCourses);
  var prefSummary=backup.preferences?backup.preferences.platforms.length+" plataforma(s), nombre y habilidades":"sin preferencias de Tecnotín";
  var prompt="Se importará esta copia de TECNOVARA:\n\n• "+prefSummary+"\n• "+keys.length+" curso(s) completado(s)\n\nEsto reemplazará las preferencias de Tecnotín y el progreso de cursos actual de este navegador. Las demás configuraciones no cambiarán. ¿Continuar?";
  if(!window.confirm(prompt))return;
  if(backup.preferences){
   localStorage.setItem(PREF,JSON.stringify({version:1,completed:true,platforms:backup.preferences.platforms,name:backup.preferences.name,skill:backup.preferences.skills,updatedAt:new Date().toISOString()}));
  }else localStorage.removeItem(PREF);
  if(backup.displayName)localStorage.setItem(NAME,backup.displayName);else localStorage.removeItem(NAME);
  COURSES.forEach(function(c){
   if(Object.prototype.hasOwnProperty.call(backup.completedCourses,c[0]))localStorage.setItem(c[0],JSON.stringify(backup.completedCourses[c[0]]));
   else localStorage.removeItem(c[0]);
  });
  message("¡Copia restaurada! Recarga la página para ver las preferencias y los cursos recuperados.");
 }catch(e){message(e.message||"No se pudo importar el archivo.",true);}
 finally{fileInput.value="";}
});
})();