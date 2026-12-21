(function () {
 "use strict";
 var script=document.currentScript,course=script&&script.getAttribute("data-course");
 var success=document.getElementById("ok");
 if(!course||!success||success.classList.contains("hide"))return;
 var STREAK_KEY="tecnovara-racha",XP_KEY="tecnovara-aprendizaje";
 function dateInChile(){
  var parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Santiago",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()),d={};
  parts.forEach(function(p){d[p.type]=p.value;});return d.year+"-"+d.month+"-"+d.day;
 }
 function dayDiff(a,b){return Math.round((Date.parse(b+"T00:00:00Z")-Date.parse(a+"T00:00:00Z"))/86400000);}
 function weekKey(date){
  var d=new Date(date+"T00:00:00Z"),day=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-day);
  return d.toISOString().slice(0,10);
 }
 function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)||"null")||fallback;}catch(e){return fallback;}}
 var today=dateInChile(),streak=read(STREAK_KEY,{version:1,currentStreak:0,bestStreak:0,lastCompletedDate:null,perfectWeeks:0});
 if(streak.lastCompletedDate!==today){
  streak.currentStreak=streak.lastCompletedDate&&dayDiff(streak.lastCompletedDate,today)===1?(Number(streak.currentStreak)||0)+1:1;
  streak.bestStreak=Math.max(Number(streak.bestStreak)||0,streak.currentStreak);
  streak.perfectWeeks=Math.max(Number(streak.perfectWeeks)||0,Math.floor(streak.currentStreak/7));
  streak.lastCompletedDate=today;streak.lastCourse=course;streak.updatedAt=new Date().toISOString();
  try{localStorage.setItem(STREAK_KEY,JSON.stringify(streak));}catch(e){}\n window.dispatchEvent(new Event("tecnovara:progress-updated"));
 }
 var xp=read(XP_KEY,{version:1,totalXP:0,completedCourses:[],weeklyXP:{}});
 if(!Array.isArray(xp.completedCourses))xp.completedCourses=[];
 if(!xp.weeklyXP||typeof xp.weeklyXP!=="object")xp.weeklyXP={};
 if(xp.completedCourses.indexOf(course)===-1){
  xp.completedCourses.push(course);xp.totalXP=(Number(xp.totalXP)||0)+10;
  var wk=weekKey(today);xp.weeklyXP[wk]=(Number(xp.weeklyXP[wk])||0)+10;
  xp.lastEarned={course:course,date:today,xp:10};xp.updatedAt=new Date().toISOString();
  try{localStorage.setItem(XP_KEY,JSON.stringify(xp));}catch(e){}
 }
 var id,token;try{id=localStorage.getItem("tecnovara-push-id");token=localStorage.getItem("tecnovara-push-token");}catch(e){}
 if(id&&token)fetch("/api/notificaciones",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"activity",id:id,token:token}),keepalive:true,cache:"no-store"}).catch(function(){});
})();