(function(){
"use strict";
var KEY="tecnovara-tecnotin-preferences";
var platforms=[
 {id:"canva",name:"Canva",image:"/assets/Canva.png"},
 {id:"gmail",name:"Gmail",image:"/assets/Gmail.webp"},
 {id:"google-forms",name:"Google Forms"},
 {id:"google-docs",name:"Google Docs"},
 {id:"google-meet",name:"Google Meet"},
 {id:"classroom",name:"Google Classroom"},
 {id:"google-drive",name:"Google Drive"}
];
var courses=[
 {platform:"canva",title:"Curso de Canva (Parte 1): Crea tus diseños",description:"Aprende a crear diseños para distintos proyectos.",url:"/cursodecanva/"},
 {platform:"canva",title:"Curso de Canva (Parte 2): Comparte tus proyectos",description:"Aprende a colaborar y compartir tus diseños.",url:"/cursodecanva/parte2/"},
 {platform:"gmail",title:"Curso de Gmail: Cómo enviar un correo",description:"Aprende a enviar correos electrónicos paso a paso.",url:"/cursodegmail/"},
 {platform:"gmail",title:"Curso de Gmail: Cómo ingresar con tu correo",description:"Aprende a acceder a tu cuenta de Gmail.",url:"/cursodegmail/parte2/"},
 {platform:"gmail",title:"Curso de Gmail: Cómo crear una firma",description:"Personaliza el cierre de tus correos.",url:"/cursodegmail/parte3/"},
 {platform:"google-forms",title:"Curso de Google Forms: Cómo hacer un formulario",description:"Crea formularios y compártelos.",url:"/cursodegoogleforms/"},
 {platform:"google-docs",title:"Curso de Google Docs",description:"Crea, edita y descarga documentos.",url:"/cursodegoogledocs/"},
 {platform:"google-docs",title:"Google Docs: Cómo imprimir un documento",description:"Aprende a preparar e imprimir documentos.",url:"/cursodegoogledocs/seccion2/parte2/"},
 {platform:"google-meet",title:"Curso de Google Meet: Cómo crear una reunión",description:"Organiza reuniones en línea e invita a otras personas.",url:"/cursodegooglemeet/"},
 {platform:"classroom",title:"Curso de Google Classroom: Cómo crear una clase",description:"Crea una clase e invita a tus alumnos.",url:"/cursodeclassroom/"},
 {platform:"google-drive",title:"Curso de Google Drive: Cómo crear una carpeta",description:"Organiza tus archivos en carpetas.",url:"/cursodegoogledrive/seccion2/parte1/"}
];
function read(){try{var v=JSON.parse(localStorage.getItem(KEY)||"null");return v&&v.completed===true?v:null;}catch(e){return null;}}
function save(value){try{localStorage.setItem(KEY,JSON.stringify(value));return true;}catch(e){return false;}}
function addFavorites(){
 var main=document.querySelector("main");
 if(!main||!location.pathname.replace(/\/$/,"").endsWith("/cursos"))return;
 var old=document.getElementById("tecnotin-favorites");if(old)old.remove();
 var pref=read();if(!pref)return;
 var selected=courses.filter(function(c){return pref.platforms.indexOf(c.platform)!==-1;});
 if(!selected.length)return;
 var section=document.createElement("section");section.id="tecnotin-favorites";section.className="tecnotin-favorites";
 var heading=document.createElement("h2");heading.textContent="Cursos preferidos";
 var intro=document.createElement("p");intro.textContent="Hola, "+pref.name+". Estos cursos coinciden con las plataformas que elegiste.";
 var grid=document.createElement("div");grid.className="tecnotin-favorite-grid";
 selected.forEach(function(c){
  var a=document.createElement("a");a.className="tecnotin-favorite-card";a.href=c.url;
  var strong=document.createElement("strong");strong.textContent=c.title;
  var span=document.createElement("span");span.textContent=c.description;
  a.appendChild(strong);a.appendChild(span);grid.appendChild(a);
 });
 section.appendChild(heading);section.appendChild(intro);section.appendChild(grid);
 var lead=main.querySelector(".lead");if(lead&&lead.nextSibling)main.insertBefore(section,lead.nextSibling);else main.insertBefore(section,main.firstChild);
}
function showWelcome(){
 if(read())return;
 var overlay=document.createElement("div");overlay.className="tecnotin-overlay";
 overlay.innerHTML='<section class="tecnotin-dialog" role="dialog" aria-modal="true" aria-labelledby="tecnotin-title"><div class="tecnotin-head"><div><p class="tecnotin-eyebrow">Asistente de TECNOVARA</p><h2 id="tecnotin-title">BOT TECNOTÍN</h2></div></div><div class="tecnotin-chat-layout"><img class="tecnotin-avatar" src="/assets/Tecnotin.png" alt="Tecnotín"><div class="tecnotin-chat-column"><div class="tecnotin-chat-message" id="tecnotin-message" aria-live="polite"></div><div id="tecnotin-content"></div></div></div><p class="tecnotin-error" id="tecnotin-error" role="status" aria-live="polite"></p><div class="tecnotin-actions" id="tecnotin-actions"></div></section>';
 document.body.appendChild(overlay);
 var message=overlay.querySelector("#tecnotin-message"),content=overlay.querySelector("#tecnotin-content"),actions=overlay.querySelector("#tecnotin-actions"),error=overlay.querySelector("#tecnotin-error"),step=-1,chosen=[],name="",skill="",ageInput="";
 function button(label,handler,secondary){var b=document.createElement("button");b.type="button";b.className="tecnotin-btn"+(secondary?" secondary":"");b.textContent=label;b.addEventListener("click",handler);return b;}
 function completedCourse(state,count){
  if(!state||typeof state!=="object"||!Array.isArray(state.done)||!state.quiz||!state.quiz.fin||state.quiz.fin.pass!==true)return false;
  for(var i=0;i<count;i++)if(state.done.indexOf(i)===-1)return false;
  return true;
 }
 var backupCourses=[
  ["tecnovara-canva",9],["tecnovara-canva2",5],["tecnovara-classroom",5],
  ["tecnovara-gmail",6],["tecnovara-gmail2",5],["tecnovara-gmail3",5],
  ["tecnovara-docs",5],["tecnovara-docs2",5],["tecnovara-drive",4],
  ["tecnovara-forms",7],["tecnovara-meet",4]
 ];
 function validateBackup(value){
  if(!value||value.app!=="TECNOVARA"||value.backupVersion!==1||!value.data||typeof value.data!=="object")throw Error("El archivo no es una copia compatible de TECNOVARA.");
  var d=value.data,p=d.preferences;
  if(p!==null&&(!p||typeof p!=="object"||!Array.isArray(p.platforms)||p.platforms.length===0||
    !p.platforms.every(function(x){return ["canva","gmail","google-forms","google-docs","google-meet","classroom","google-drive"].indexOf(x)!==-1;})||
    typeof p.name!=="string"||p.name.length<1||p.name.length>24||
    ["archivos","plataforma","otro"].indexOf(p.skills)===-1))throw Error("Las preferencias del archivo no son válidas.");
  if(typeof d.displayName!=="string"||d.displayName.length>60||!d.completedCourses||typeof d.completedCourses!=="object"||Array.isArray(d.completedCourses))throw Error("La estructura de la copia no es válida.");
  var restored={};
  Object.keys(d.completedCourses).forEach(function(key){
   var def=backupCourses.find(function(c){return c[0]===key;});
   if(!def||!completedCourse(d.completedCourses[key],def[1]))throw Error("El archivo contiene un registro de curso no válido.");
   restored[key]=d.completedCourses[key];
  });
  return {preferences:p,displayName:d.displayName,completedCourses:restored};
 }
 function showImportPicker(){
  content.innerHTML="";actions.innerHTML="";
  message.textContent="Selecciona tu copia de seguridad JSON para recuperar tus preferencias y cursos completados.";
  var picker=document.createElement("input");picker.type="file";picker.accept=".json,application/json";picker.className="tecnotin-field";picker.setAttribute("aria-label","Archivo de copia de seguridad JSON");content.appendChild(picker);
  actions.appendChild(button("Atrás",function(){step=-1;render();},true));
  picker.addEventListener("change",async function(){
   var file=picker.files&&picker.files[0];if(!file)return;
   try{
    if(file.size>1048576)throw Error("El archivo supera el tamaño máximo permitido de 1 MB.");
    var restored=validateBackup(JSON.parse(await file.text()));
    var courseCount=Object.keys(restored.completedCourses).length;
    if(!window.confirm("Se encontró una copia de TECNOVARA con "+(restored.preferences?"preferencias personales":"sin preferencias de Tecnotín")+" y "+courseCount+" curso(s) completado(s). ¿Quieres cargarla en este navegador?"))return;
    if(restored.preferences){
     if(!save({version:1,completed:true,platforms:restored.preferences.platforms,name:restored.preferences.name,skill:restored.preferences.skills,updatedAt:new Date().toISOString()}))throw Error("No pudimos guardar las preferencias en este navegador.");
    }
    backupCourses.forEach(function(c){
     if(Object.prototype.hasOwnProperty.call(restored.completedCourses,c[0]))localStorage.setItem(c[0],JSON.stringify(restored.completedCourses[c[0]]));
     else localStorage.removeItem(c[0]);
    });
    if(restored.displayName)localStorage.setItem("tecnovara-nombre",restored.displayName);
    if(restored.preferences){message.textContent="¡Bienvenido de vuelta! Tus datos se han recuperado.";overlay.remove();addFavorites();}
    else{message.textContent="Recuperamos tus cursos. Completemos tus preferencias.";step=0;render();}
   }catch(e){error.textContent=e.message||"No se pudo cargar la copia."; }
  });
 }
 function render(){
  error.textContent="";actions.innerHTML="";
  if(step===-1){
   message.textContent="¡Hola! Te habla Tecnotín. ¿Ya eres usuario de TECNOVARA?";
   content.innerHTML="";
   actions.appendChild(button("Sí, ya soy usuario",function(){showImportPicker();}));
   actions.appendChild(button("No, soy nuevo",function(){step=0;render();},true));
  }else if(step===0){
   message.textContent="¡Bienvenido a Tecnovara! Te habla Tecnotín. Antes de comenzar, ¿cuántos años tienes? Si tienes 60 años o más, te llevaré a nuestra sección para adultos mayores. No guardaremos tu edad.";content.innerHTML="";
   var ageField=document.createElement("input");ageField.className="tecnotin-field";ageField.type="number";ageField.min="1";ageField.max="120";ageField.step="1";ageField.inputMode="numeric";ageField.placeholder="Escribe tu edad";ageField.value=ageInput;ageField.setAttribute("aria-label","Edad");content.appendChild(ageField);
   actions.appendChild(button("Continuar",function(){var age=Number(ageField.value);ageInput=ageField.value.trim();if(!ageInput||!Number.isInteger(age)||age<1||age>120){error.textContent="Escribe una edad válida para continuar.";return;}if(age>=60){window.location.href="/adultosmayores/";return;}step=1;render();}));
   actions.appendChild(button("Prefiero no indicarlo",function(){ageInput="";step=1;render();},true));
  }else if(step===1){
   message.textContent="¿Qué plataformas te gustan? Puedes elegir todas las que quieras.";content.innerHTML="";
   var list=document.createElement("div");list.className="tecnotin-options";
   platforms.forEach(function(p){var label=document.createElement("label");label.className="tecnotin-option";var input=document.createElement("input");input.type="checkbox";input.value=p.id;input.checked=chosen.indexOf(p.id)!==-1;input.addEventListener("change",function(){if(input.checked){if(chosen.indexOf(p.id)===-1)chosen.push(p.id);}else chosen=chosen.filter(function(x){return x!==p.id;});});label.appendChild(input);if(p.image){var image=document.createElement("img");image.className="tecnotin-platform-image";image.src=p.image;image.alt="";image.loading="eager";label.appendChild(image);}var title=document.createElement("span");title.className="tecnotin-platform-name";title.textContent=p.name;label.appendChild(title);list.appendChild(label);});
   content.appendChild(list);
   actions.appendChild(button("Atrás",function(){step=0;render();},true));
   actions.appendChild(button("Continuar",function(){if(!chosen.length){error.textContent="Selecciona al menos una plataforma para continuar.";return;}step=2;render();}));
  }else if(step===2){
   message.textContent="¿Cómo te gusta que te llamen? Escribe tu nombre corto.";content.innerHTML="";
   var input=document.createElement("input");input.className="tecnotin-field";input.type="text";input.maxLength=24;input.autocomplete="given-name";input.placeholder="Ejemplo: Cristóbal";input.value=name;input.setAttribute("aria-label","Nombre corto");content.appendChild(input);
   actions.appendChild(button("Atrás",function(){name=input.value.trim();step=1;render();},true));
   actions.appendChild(button("Continuar",function(){name=input.value.trim();if(name.length<1){error.textContent="Escribe el nombre que quieres que use Tecnotín.";return;}step=3;render();}));
   input.focus();
  }else if(step===3){
   message.textContent="¡Un gusto, "+name+"! Pues muy buenos gustos tienes. ¿Te destacas en algo principal?";content.innerHTML="";
   var opts=[["archivos","Edición de archivos y nivel intermedio"],["plataforma","Uso correcto de plataforma"],["otro","Otro"]];
   var list=document.createElement("div");list.className="tecnotin-radio-list";
   opts.forEach(function(o){var label=document.createElement("label");var input=document.createElement("input");input.type="radio";input.name="tecnotin-skill";input.value=o[0];input.checked=skill===o[0];input.addEventListener("change",function(){skill=o[0];});label.appendChild(input);label.appendChild(document.createTextNode(o[1]));list.appendChild(label);});
   content.appendChild(list);
   actions.appendChild(button("Atrás",function(){step=2;render();},true));
   actions.appendChild(button("Continuar",function(){if(!skill){error.textContent="Elige una opción para continuar.";return;}step=4;render();}));
  }else{
   message.textContent="¡Vamos a aprender! Tecnotín ya conoce tus preferencias. Encontrarás tus cursos preferidos en la sección de cursos.";content.innerHTML="";
   actions.appendChild(button("¡Empezar!",function(){
    var data={version:1,completed:true,platforms:chosen.slice(),name:name,skill:skill,updatedAt:new Date().toISOString()};
    if(!save(data)){error.textContent="No pudimos guardar tus preferencias. Revisa que el navegador permita guardar datos.";return;}
    overlay.remove();addFavorites();
   }));
  }
 }
 function escapeText(value){return value.replace(/[&<>"]/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch];});}
 render();
}
function showDailyStreak() {
 if (!read()) return;
 var KEY = "tecnovara-racha", state;
 try { state = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return; }
 if (!state || !state.lastCompletedDate) return;
 function todayInChile() {
  var parts = new Intl.DateTimeFormat("en-CA", {timeZone:"America/Santiago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  var d={};parts.forEach(function(p){d[p.type]=p.value;});return d.year+"-"+d.month+"-"+d.day;
 }
 var today=todayInChile(), diff=Math.round((Date.parse(today+"T00:00:00Z")-Date.parse(state.lastCompletedDate+"T00:00:00Z"))/86400000);
 if(diff<=0)return;
 if(state.lastReminderDate===today)return;
 var missed=diff>1;
 if(missed){state.currentStreak=0;state.lastReminderDate=today;state.streakBrokenDate=today;}
 else{state.lastReminderDate=today;}
 try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}
 showStreakBadge();
 var overlay=document.createElement("div");overlay.className="tecnotin-overlay";
 overlay.innerHTML='<section class="tecnotin-dialog tecnotin-streak-dialog" role="dialog" aria-modal="true" aria-labelledby="tecnotin-streak-title"><div class="tecnotin-chat-layout"><img class="tecnotin-avatar" src="/assets/Tecnotin.png" alt="Tecnotín"><div class="tecnotin-chat-column"><p class="tecnotin-eyebrow">Tu progreso en TECNOVARA</p><h2 id="tecnotin-streak-title">Tu racha de aprendizaje</h2><div class="tecnotin-chat-message" id="tecnotin-streak-message" aria-live="polite"></div><div class="tecnotin-streak-count" id="tecnotin-streak-count"></div></div></div><div class="tecnotin-actions" id="tecnotin-streak-actions"></div></section>';
 document.body.appendChild(overlay);
 var message=overlay.querySelector("#tecnotin-streak-message"),count=overlay.querySelector("#tecnotin-streak-count"),actions=overlay.querySelector("#tecnotin-streak-actions");
 var audioPath=missed?"/assets/AvisoRacha.mp3":(Number(state.currentStreak)===6?"/assets/Racha2.mp3":"/assets/Racha1.mp3");
 message.textContent=missed?"Ayer no completaste ningún curso y tu racha anterior terminó. ¡No pasa nada! Puedes comenzar una nueva hoy.":(Number(state.currentStreak)===6?"¡Estás a un día de completar tu semana perfecta! Recuerda hacer tu semana perfecta.":"No te olvides de tu racha. Completa un curso hoy para mantenerla.");
 count.textContent=missed?"Racha actual: 0 días":"Racha anterior: "+state.currentStreak+" día(s) · Meta: 7 días";
 var voice=document.createElement("button");voice.type="button";voice.className="tecnotin-voice-button";voice.textContent="▶ Escuchar a Tecnotín";count.insertAdjacentElement("afterend",voice);
 var audio=new Audio(audioPath);audio.preload="auto";voice.addEventListener("click",function(){audio.currentTime=0;audio.play().then(function(){voice.textContent="🔊 Tecnotín está hablando…";}).catch(function(){voice.textContent="No se pudo reproducir. Pulsa para reintentar.";});});
 try{audio.play().then(function(){voice.textContent="🔊 Tecnotín está hablando…";}).catch(function(){voice.hidden=false;});}catch(e){voice.hidden=false;}
 function makeButton(label,fn,secondary){var b=document.createElement("button");b.type="button";b.className="tecnotin-btn"+(secondary?" secondary":"");b.textContent=label;b.addEventListener("click",fn);actions.appendChild(b);}
 makeButton("Ver cursos",function(){window.location.href="/cursos/";});
 makeButton("Hacer quiz corto",function(){window.location.href="/aprendizaje/quiz/";},true);
 makeButton("Ahora no",function(){overlay.remove();},true);
}
function showStreakBadge(){
 var old=document.getElementById("tecnotin-streak-badge");if(old)old.remove();
 var state;try{state=JSON.parse(localStorage.getItem("tecnovara-racha")||"null")||{};}catch(e){state={};}
 var count=Number(state.currentStreak)||0;
 var a=document.createElement("a");a.id="tecnotin-streak-badge";a.href="/aprendizaje/";a.setAttribute("aria-label","Tu racha: "+count+" días. Abrir panel de aprendizaje.");
 a.innerHTML='<span class="tecnotin-fire" aria-hidden="true">🔥</span><span class="tecnotin-fire-count">'+count+'</span>';
 document.body.appendChild(a);
}
window.addEventListener("tecnovara:progress-updated",showStreakBadge);
document.addEventListener("DOMContentLoaded",function(){addFavorites();showWelcome();showStreakBadge();showDailyStreak();});
})();