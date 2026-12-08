import {selectedLessons} from './last-lessons.js';
import {isMethodicalEvent,isMakeupEvent,isReplacedEvent,makeupTitle,replacementTitle} from './logic.js';

import {blockStart} from './blocks.js';
import {assessmentKind,assessmentTitle} from './assessments.js';
export {BLOCK_STARTS,blockStart} from './blocks.js';
export const PLACE_LABELS={T:'TEREN',B:'BALON',B1:'BALON',B2:'BALON',B3:'BALON',H:'SWF',M:'SWF',U:'SWF',S:'SWF',G:'SWF',J:'SWF','Ż':'DRĄŻKI',P:'BASEN',L:'LTP',O:'OSF',N:'PIŁKA',K:'KOSZYKÓWKA',C:'BTS/BTZ',D:'ARCHIMEDES',A:'STADION',X:'AW4',F:'SIATKÓWKA',E:'SIŁOWNIA AW3'};
export const reminderKinds=['wf','methodical','assessment'];
const preset=(enabled,minutes)=>({enabled,reminders:minutes.map(minutes=>({minutes,enabled:true})),dayTimes:[]});
export const defaultSettings=()=>({
 enabled:false,
 wf:preset(true,[1440,60]),
 methodical:preset(true,[10080,2880,1440,60]),
 assessment:preset(false,[10080,2880,1440,60])
});
export function validateSettings(input,previous){
 if(!input||typeof input.enabled!=='boolean')throw Error('Nieprawidłowe ustawienia powiadomień.');
 const out={enabled:input.enabled};
 for(const kind of reminderKinds){
  // Preserve saved exam preferences on older clients; existing WF subscribers
  // keep their previous times for exams when first migrating.
  const group=kind==='assessment'&&!Object.hasOwn(input,kind)
   ? previous?.assessment ?? (input.enabled ? out.wf : defaultSettings().assessment)
   : input[kind];
  if(!group||typeof group.enabled!=='boolean'||!Array.isArray(group.reminders))throw Error('Nieprawidłowe ustawienia przypomnień.');
  // Older clients omit dayTimes. Preserve saved clock reminders on their updates.
  const dayTimes=Object.hasOwn(group,'dayTimes')?group.dayTimes:previous?.[kind]?.dayTimes||[];
  if(!Array.isArray(dayTimes)||group.reminders.length+dayTimes.length>12)throw Error('Możesz ustawić łącznie do 12 przypomnień dla każdego rodzaju zajęć.');
  const used=new Set();out[kind]={enabled:group.enabled,reminders:group.reminders.map(r=>{
   if(!Number.isInteger(r.minutes)||r.minutes<1||r.minutes>43200||typeof r.enabled!=='boolean')throw Error('Wyprzedzenie musi wynosić od 1 minuty do 30 dni.');
   if(used.has(r.minutes))throw Error('To samo wyprzedzenie występuje dwa razy.');used.add(r.minutes);return {minutes:r.minutes,enabled:r.enabled};
  })};
  const usedTimes=new Set();out[kind].dayTimes=dayTimes.map(r=>{
   if(!r||typeof r.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||typeof r.enabled!=='boolean')throw Error('Podaj godzinę w formacie HH:MM, od 00:00 do 23:59.');
   if(usedTimes.has(r.time))throw Error('Ta sama godzina występuje dwa razy.');usedTimes.add(r.time);return {time:r.time,enabled:r.enabled};
  });
 }return out;
}
const warsaw=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const dateOffsets=new Map();
function offsetAt(instant){const p=Object.fromEntries(warsaw.formatToParts(instant).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-instant;}
// Repeated times use the first occurrence; a spring clock gap shifts forward.
export function atWarsawTime(date,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))return null;
 const civil=Date.parse(date+'T'+time+':00Z');if(!Number.isFinite(civil)||new Date(civil).toISOString().slice(0,10)!==date)return null;
 if(!dateOffsets.has(date)){
  const midnight=Date.parse(date+'T00:00:00Z');dateOffsets.set(date,[...new Set([offsetAt(midnight),offsetAt(midnight+43200000)])]);
  if(dateOffsets.size>366)dateOffsets.delete(dateOffsets.keys().next().value);
 }
 const offsets=dateOffsets.get(date);if(offsets.length===1)return civil-offsets[0];
 const candidates=offsets.map(offset=>civil-offset),valid=candidates.filter(t=>t+offsetAt(t)===civil);
 return valid.length?Math.min(...valid):candidates.filter(t=>t+offsetAt(t)>civil).sort((a,b)=>(a+offsetAt(a))-(b+offsetAt(b)))[0]??null;
}
export const eventStart=e=>atWarsawTime(e.date,blockStart(e));
function dayEnd(date){const next=new Date(Date.parse(date+'T12:00:00Z')+86400000).toISOString().slice(0,10);return atWarsawTime(next,'00:00');}
export function eventKind(e,data){return !isReplacedEvent(e)&&(isMethodicalEvent(e)||data.lessons[e.lesson]?.type==='instruktorsko-metodyczne')?'methodical':'wf';}
export function actualTitle(e,data){return isMakeupEvent(e)?makeupTitle:isReplacedEvent(e)?replacementTitle:data.lessons[e.lesson]?.title||e.code;}
export function notificationPlace(e,data){
 const place=PLACE_LABELS[e.location]||data.locations[e.location]?.name||'MIEJSCE NIEPODANE';
 const uniform=String(e.topic)==='4'||/walk[aię]\s+wręcz/i.test(actualTitle(e,data));
 return place+(e.location==='P'?'':uniform?' (MUNDUR)':data.locations[e.location]?.outdoor===false?' (CZYSTE OBUWIE)':'');
}
const plural=(n,one,few,many)=>n===1?one:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?few:many;
export function leadText(minutes){
 if(minutes===60)return 'za godzinę';if(minutes===1440)return 'za dzień';
 if(minutes%1440===0)return `za ${minutes/1440} dni`;
 if(minutes%60===0){const n=minutes/60;return `za ${n} ${plural(n,'godzinę','godziny','godzin')}`;}
 return `za ${minutes} ${plural(minutes,'minutę','minuty','minut')}`;
}
export function notificationPayload(e,data,reminder,origin='https://wfplan-wat.github.io'){
 const kind=assessmentKind(e)?'assessment':eventKind(e,data);
 return payloadForKind(e,data,reminder,kind,origin);
}
const labels={wf:'WF',methodical:'METODYKA',assessment:'ZALICZENIE'};
function payloadForKind(e,data,reminder,kind,origin='https://wfplan-wat.github.io'){
 const url=new URL('/',origin),start=blockStart(e),fixed=typeof reminder==='object';
 for(const key of ['semester','company','platoon','subgroup','date'])url.searchParams.set(key,e[key]??'');
 const timing=fixed?'dzisiaj'+(start?' o '+start:''):leadText(reminder),suffix=fixed?'at-'+reminder.time:reminder;
 const exam=assessmentKind(e);
 const description=exam=== 'run' ? assessmentTitle(e)+' · próba semestralna: bieg 3000 m w stroju sportowym.'
  : exam==='estimated' ? 'Przewidywane zaliczenie: '+assessmentTitle(e)+'. Termin według ostatnich zajęć grupy.'
  : exam ? assessmentTitle(e)+'. Plan nie wskazuje konkretnej próby.' : actualTitle(e,data);
 const label=kind==='assessment' && exam==='estimated' ? 'PRZEWIDYWANE ZALICZENIE' : labels[kind];
 return {title:`${label} ${timing} — ${notificationPlace(e,data)}`,body:`${description}\n${e.date.split('-').reverse().join('.')} · ${start||'godzina rozpoczęcia niepodana'} · ${e.platoon}. pluton / ${e.company}. kompania`,url:url.href,tag:`wf-${e.semester}-${e.sheet}-${e.cell}-${suffix}`};
}
export function buildSchedule(data,selection,settings,now=Date.now()){
 settings=validateSettings(settings);if(!settings.enabled)return [];
 const jobs=[],seen=new Set();
 for(const e of selectedLessons(data,selection)){
  const starts=eventStart(e),expires=dayEnd(e.date);if(expires<=now)continue;
  const base=eventKind(e,data),exam=assessmentKind(e);
  const kinds=exam ? (base==='methodical'?['assessment','methodical']:['assessment']) : [base];
  const identity=[e.semester,e.date,e.block,e.lesson,e.location];
  const add=(kind,due,key,deadline,reminder)=>{
   if(due===null||due<=now)return;
   const duplicate=[...identity,due].join('|');if(seen.has(duplicate))return;seen.add(duplicate);
   jobs.push({key:[...identity,key].join('|'),due,starts,expires:deadline,payload:payloadForKind(e,data,reminder,kind)});
  };
  // On a shared IM/Z lesson, keep both schedules and send one push at coincident times.
  for(const kind of kinds){
   const group=settings[kind];if(!group.enabled)continue;
   for(const r of group.reminders){
    if(r.enabled&&starts!==null&&starts>now)add(kind,starts-r.minutes*60000,r.minutes,starts,r.minutes);
   }
   for(const r of group.dayTimes)if(r.enabled)add(kind,atWarsawTime(e.date,r.time),'at|'+r.time,expires,{time:r.time});
  }
 }return jobs.sort((a,b)=>a.due-b.due);
}
