import {selectedLessons} from './last-lessons.js?v=20261208-last-lessons';
import {assessmentKind, assessmentTitle, assessmentNorms} from './assessments.js?v=20261208-exam-list';
import {monthCells,shiftMonth} from './calendar.js?v=20261201-day-times';
import {setupNotifications} from './notifications.js?v=20261208-last-lessons';
import {blockStart,blockLabel} from './blocks.js?v=20261201-day-times';
const notifications=setupNotifications();
import {locationButton,setupLocationMap} from './location-map.js';
const closeLocationMap=setupLocationMap();
import {iso,addDays,monday,ics,isMethodicalEvent,isMakeupEvent,isReplacedEvent,methodicalEventLabel,makeupTitle,replacementTitle,nextMethodicalEvent,methodicalWarning} from './logic.js?v=20261201-day-times';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateObj=s=>new Date(s+'T12:00:00');
const format=(s,opts)=>dateObj(s).toLocaleDateString('pl-PL',opts);
const warsawDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'});
let today = warsawDate.format(new Date());
let data,selection,day=today,calendarView='week';
try{if(localStorage.getItem('wfplan.calendarView')==='month')calendarView='month';}catch{}
try{selection=JSON.parse(localStorage.getItem('wfplan.selection'))||{};}catch{selection={};}
const showAssessments = $('show-assessments');
try { showAssessments.checked = localStorage.getItem('wfplan.showAssessments') === 'true'; } catch {}
function syncAssessmentVisibility() {
 const visible = showAssessments.checked;
 $('assessment-sidebar').hidden = !visible;
 $('norm-settings').hidden = !visible;
 $('assessment-push-settings').hidden = !visible;
 $('assessment-push-settings').disabled = !visible;
}
syncAssessmentVisibility();
showAssessments.onchange = () => {
 try { localStorage.setItem('wfplan.showAssessments',String(showAssessments.checked)); } catch {}
 syncAssessmentVisibility();
 if (data) render();
};
const visibleAssessment = event => showAssessments.checked && assessmentKind(event);
let normProfile = 'male';
try { if (localStorage.getItem('wfplan.normProfile') === 'female') normProfile = 'female'; } catch {}
const url=new URL(location.href);
if(['week','month'].includes(url.searchParams.get('view')))calendarView=url.searchParams.get('view');
for(const k of ['semester','company','platoon','subgroup'])if(url.searchParams.has(k))selection[k]=url.searchParams.get(k);
if(/^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date')||'')&&!isNaN(dateObj(url.searchParams.get('date'))))day=url.searchParams.get('date');
function options(id,items,value){$(id).innerHTML=items.map(x=>`<option value="${esc(x.value)}">${esc(x.label)}</option>`).join('');$(id).value=items.some(x=>String(x.value)===String(value))?value:items[0]?.value||'';return $(id).value;}
function unique(list){return [...new Set(list)].sort((a,b)=>Number(a)-Number(b));}
function choose(resetDate=false){
 selection.semester=$('semester').value;
 const events=data.events.filter(e=>e.semester===selection.semester);
 selection.company=options('company',unique(events.map(e=>e.company)).map(n=>({value:n,label:n+'. kompania'})),selection.company||23);
 selection.platoon=options('platoon',unique(events.filter(e=>e.company==selection.company).map(e=>e.platoon)).map(n=>({value:n,label:n+'. pluton'})),selection.platoon||4);
 const subgroups=[...new Set(events.filter(e=>e.company==selection.company&&e.platoon==selection.platoon).map(e=>e.subgroup).filter(Boolean))].sort();
 selection.subgroup=options('subgroup',[{value:'',label:'Wszystkie podgrupy'},...subgroups.map(n=>({value:n,label:n}))],selection.subgroup);
 $('subgroup-wrap').hidden=!subgroups.length;
 $('company').disabled=$('platoon').disabled=!events.length;
 if(resetDate){const sem=data.semesters.find(x=>x.id===selection.semester);day=today>=sem.start&&today<=sem.end?today:sem.start;}
 render();
}
function selected(){return selectedLessons(data,selection);}
function title(e){if(visibleAssessment(e) && !e.estimatedTrials)return assessmentTitle(e);if(isMakeupEvent(e))return makeupTitle;if(isReplacedEvent(e))return replacementTitle;return data.lessons[e.lesson]?.title||(e.lesson?'Opis niedostępny w programie 2024':e.code);}
function place(e){return data.locations[e.location]?.name||'Miejsce nieokreślone';}
function methodicalBadge(e){return isMethodicalEvent(e)?`<p class="methodical-badge${isMakeupEvent(e)?' makeup-badge':isReplacedEvent(e)?' replaced-badge':''}">${esc(methodicalEventLabel(e))}</p>`:'';}
function eventHeading(e){return `${isMakeupEvent(e)||isReplacedEvent(e)?`<p class="original-topic${isReplacedEvent(e)?' blue-original':''}"><s>${esc(data.lessons[e.lesson]?.title)}</s></p>`:''}<h3${isMakeupEvent(e)||isReplacedEvent(e)?` class="replacement-topic${isReplacedEvent(e)?' blue-replacement':''}"`:''}>${esc(title(e))}</h3>`;}
function assessmentBadge(event) {
 if (visibleAssessment(event)==='estimated') return '<p class="assessment-badge">Z · Przewidywane zaliczenie</p>';
 return visibleAssessment(event) ? '<p class="assessment-badge">Z · Zaliczenie</p>' : '';
}
function normsTable(event, groupLessons) {
 const {rows, note, pointsUrl, source} = assessmentNorms(event, normProfile, groupLessons);
 const caption = assessmentKind(event) === 'run' ? 'Normy biegu' : event.estimatedTrials ? 'Normy próby' : 'Próby bez osobnego terminu';
 const profileLabel = normProfile === 'female' ? 'kobieta' : 'żołnierz';
 const body = rows.map(({name, grades, unit, subgroups}) => `<tr>
   <th scope="row">${esc(name)}${subgroups ? `<br><small>Podgrupa: ${esc(subgroups.join(', '))}</small>` : ''}</th>
   ${grades.map(score => `<td>${esc(score)}</td>`).join('')}
   <td>${esc(unit)}</td></tr>`).join('');
 if (!rows.length) return '<p class="assessment-norms">Wszystkie próby mają już osobne terminy w planie.</p>';
 return `<div class="assessment-norms">
   ${assessmentKind(event) === 'semester' ? '<p>Plan nie wskazuje, które próby odbędą się tego dnia.</p>' : ''}
   <div class="norm-table-scroll" tabindex="0" role="region" aria-label="Tabela norm">
    <table><caption>${caption} · ${profileLabel}</caption>
     <thead><tr><th scope="col">Próba</th><th scope="col">5</th><th scope="col">4</th><th scope="col">3</th><th scope="col" aria-label="Jednostka lub sposób oceny"></th></tr></thead>
     <tbody>${body}</tbody></table>
   </div>
   ${note ? `<p>${esc(note)}</p>` : ''}
   ${pointsUrl ? `<a href="${esc(pointsUrl)}">Tabele wyników i punktów MON ↗</a>` : ''}
   <small>Rygory WF WAT · ${esc(source)}</small></div>`;
}
function dayAssessment(event, groupLessons) {
 if (!visibleAssessment(event)) return '';
 return `<section class="day-assessment assessment-card"><p class="eyebrow">${event.estimatedTrials?'PRZEWIDYWANE ZALICZENIE':'ZALICZENIE'}</p>
   <h3>${esc(assessmentTitle(event))}</h3>${normsTable(event, groupLessons)}</section>`;
}
function countdown(date, from) {
 const days = (Date.parse(date) - Date.parse(from)) / 86400000;
 return days===0 ? 'Dzisiaj' : days===1 ? 'Za 1 dzień' : `Za ${days} dni`;
}
function card(e){const lesson=data.lessons[e.lesson],loc=data.locations[e.location];return `<article class="event${isMakeupEvent(e)?' makeup-event':isReplacedEvent(e)?' replaced-event':''}"><div class="event-top"><span class="code">${esc(e.code)}</span><span class="category">${esc(data.topics[e.topic]||'Wpis w rozkładzie')}</span><span class="block">Blok ${esc(blockLabel(e))}</span></div>${methodicalBadge(e)}${assessmentBadge(e)}${eventHeading(e)}<div class="event-facts">${locationButton(e.location,place(e))}<span>◷ ${esc(e.instructor||'Brak prowadzącego')}</span>${e.subgroup?`<span>Podgrupa ${esc(e.subgroup)}</span>`:''}</div><details><summary>Temat i szczegóły zajęć</summary><div class="details-body"><dl><dt>Rodzaj zajęć</dt><dd>${esc(isMethodicalEvent(e)?'instruktorsko-metodyczne':lesson?.type||'Brak danych')}</dd><dt>Czas programowy</dt><dd>${lesson?.hours?`${lesson.hours} godz. dydaktyczne łącznie dla punktu programu`:'Brak danych'}</dd><dt>Godzina rozpoczęcia</dt><dd>${esc(blockStart(e)||'Nie podano')} (czas Warszawy)</dd><dt>Prowadzący</dt><dd>${esc(e.instructor||'Brak danych')} (oznaczenie w rozkładzie)</dd><dt>Grupa / rok studiów</dt><dd>${esc(e.group)} / ${esc(e.year)}</dd><dt>Obiekt</dt><dd>${loc?(loc.outdoor?'Zewnętrzny':'Wewnętrzny'):'Brak danych'}</dd></dl>${!lesson&&e.lesson?'<p class="notice">Ten kod występuje w rozkładzie, ale nie ma go w dostarczonym programie. Potwierdź temat u prowadzącego.</p>':''}<p class="source">Źródło: rozkład WF, arkusz „${esc(e.sheet)}”, komórka ${esc(e.cell)}.${lesson?` Program WF 2024, strona ${lesson.page}, temat ${esc(e.topic)}, zajęcia ${esc(e.lesson.split('/')[1])}.`:''} Miejsce: wytyczne zimowe 2026/27.</p></div></details></article>`;}
function render(){
 today = warsawDate.format(new Date());
 notifications.updateSelection(selection,data);
 closeLocationMap();
 const sem=data.semesters.find(x=>x.id===selection.semester),all=selected(),onDay=all.filter(e=>e.date===day),start=monday(day),isMonth=calendarView==='month';
 try{localStorage.setItem('wfplan.selection',JSON.stringify(selection));localStorage.setItem('wfplan.calendarView',calendarView);}catch{}
 const u=new URL(location.href);for(const [k,v] of Object.entries({...selection,date:day,view:calendarView}))u.searchParams.set(k,v);history.replaceState(null,'',u);
 $('warning').hidden=!sem.warning;$('warning').textContent=sem.warning;
 $('group-label').textContent=selection.company?`${selection.platoon}. PLUTON / ${selection.company}. KOMPANIA`:'PLAN NIEUDOSTĘPNIONY';
 $('month-label').textContent=format(day,{month:'long',year:'numeric'});
 $('day-label').textContent=format(day,{weekday:'long',day:'numeric',month:'long'});
 $('date').value=day;
 $('day-count').textContent=onDay.length?`${onDay.length} ${onDay.length===1?'wpis':'wpisy'}`:'Brak wpisów';
 const cells=isMonth?monthCells(day):Array.from({length:7},(_,i)=>addDays(start,i));
 const weekdays=['pon','wt','śr','czw','pt','sob','niedz'];
 $('week').className='week'+(isMonth?' month-view':'');
 $('week').setAttribute('aria-label',isMonth?'Dni miesiąca, '+format(day,{month:'long',year:'numeric'}):'Dni tygodnia');
 for(const view of ['week','month'])$('view-'+view).setAttribute('aria-pressed',String(calendarView===view));
 $('prev').setAttribute('aria-label',isMonth?'Poprzedni miesiąc':'Poprzedni tydzień');
 $('next').setAttribute('aria-label',isMonth?'Następny miesiąc':'Następny tydzień');
 $('week').innerHTML=(isMonth?weekdays.map(d=>`<span class="month-weekday" aria-hidden="true">${d}</span>`).join(''):'')+cells.map(d=>{if(!d)return '<span class="month-empty" aria-hidden="true"></span>';const dayEvents=all.filter(e=>e.date===d),count=dayEvents.length,dayMethodical=dayEvents.find(isMethodicalEvent);const hasAssessment=dayEvents.some(visibleAssessment);const zLabel=dayEvents.some(e=>visibleAssessment(e)==='estimated')?'Przewidywane zaliczenie':'Zaliczenie';const marker=(dayMethodical?`<span class="week-im${isMakeupEvent(dayMethodical)?' week-im-makeup':isReplacedEvent(dayMethodical)?' week-im-replaced':''}" title="${esc(methodicalEventLabel(dayMethodical))}" aria-hidden="true">IM</span>`:hasAssessment?'':'<i class="dot"></i>'.repeat(Math.min(count,3)))+(hasAssessment?`<span class="week-z" title="${zLabel}" aria-hidden="true">Z</span>`:'');return `<button class="${d===day?'active':''} ${d===today?'today':''}" data-day="${d}" aria-label="${esc(format(d,{weekday:'long',day:'numeric',month:'long'}))}, ${count} wpisów${hasAssessment?', '+zLabel:''}${dayMethodical?', '+esc(methodicalEventLabel(dayMethodical)):''}" aria-pressed="${d===day}">${isMonth?'':`<span>${format(d,{weekday:'short'}).replace('.','')}</span>`}<span class="number">${dateObj(d).getDate()}</span><span class="dots">${marker}</span></button>`;}).join('');
 $('week').querySelectorAll('button').forEach(b=>b.onclick=()=>{day=b.dataset.day;render();});
 const later=all.find(e=>e.date>day);
 $('events').innerHTML=onDay.length?onDay.map(event => card(event) + dayAssessment(event, all)).join(''):`<div class="empty"><div class="empty-icon">↗</div><h3>${selection.semester==='summer-2027'?'Czekamy na nowy rozkład':'Na ten dzień nie ma wpisów'}</h3>${selection.semester==='summer-2027'?'Przesłany arkusz letni dotyczy poprzedniego roku.':day<sem.start||day>sem.end?'Ta data znajduje się poza zakresem wybranego semestru.':'Wybierz inny dzień lub przejdź do kolejnych zajęć.'}${later?'<br><button id="next-event">Przejdź do kolejnych zajęć →</button>':''}</div>`;
 if($('next-event'))$('next-event').onclick=()=>{day=later.date;render();};
 const upcoming=all.find(e=>e.date>=today);
 $('upcoming').innerHTML=upcoming?`<p class="next-date">${esc(format(upcoming.date,{weekday:'long',day:'numeric',month:'long'}))} · blok ${esc(blockLabel(upcoming))}</p>${methodicalBadge(upcoming)}${assessmentBadge(upcoming)}${eventHeading(upcoming)}<div class="location">${locationButton(upcoming.location,place(upcoming))}</div><button id="goto-upcoming">Zobacz w planie <span>→</span></button>`:'<h3>Brak kolejnych zajęć</h3><p class="location">W wybranym semestrze nie ma przyszłych wpisów dla tej grupy.</p>';
 if($('goto-upcoming'))$('goto-upcoming').onclick=()=>{day=upcoming.date;render();};
 const methodical=nextMethodicalEvent(all,today),methodicalAlert=methodicalWarning(methodical,today);
 $('methodical-next-card').className='next-card methodical-next-card'+(methodicalAlert?' methodical-'+methodicalAlert.level+'-state':'');
 const methodicalAlertText=methodicalAlert?(methodicalAlert.days===0?'Dzisiaj':methodicalAlert.days===1?'Już jutro':methodicalAlert.days===2?'Już za 2 dni':`Niedługo — za ${methodicalAlert.days} dni`):'';
 $('upcoming-methodical').innerHTML=methodical?`${methodicalAlert?`<p class="methodical-warning"><span aria-hidden="true">⚠</span> ${esc(methodicalAlertText)}</p>`:''}<p class="next-date">${esc(format(methodical.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))} · blok ${esc(blockLabel(methodical))}</p><p class="methodical-next-code">${esc(methodical.code)}</p>${isMakeupEvent(methodical)?methodicalBadge(methodical):''}${eventHeading(methodical)}<div class="location">${locationButton(methodical.location,place(methodical))}</div><button id="goto-methodical" aria-label="Zobacz zajęcia instruktorsko-metodyczne w planie">Zobacz w planie <span>→</span></button>`:'<h3>Brak kolejnych zajęć</h3><p class="location">W wybranym semestrze nie ma kolejnych oznaczonych zajęć instruktorsko-metodycznych dla tej grupy.</p>';
 if($('goto-methodical'))$('goto-methodical').onclick=()=>{day=methodical.date;render();};
 const nextAssessment = all.find(event => event.date >= today && visibleAssessment(event));
 $('next-assessment').innerHTML = nextAssessment ? `<p class="assessment-countdown">${countdown(nextAssessment.date,today)}</p><p class="next-date">${esc(format(nextAssessment.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}))} · blok ${esc(blockLabel(nextAssessment))}</p><p class="assessment-badge">Z · ${nextAssessment.estimatedTrials?'Termin przewidywany · ':''}${esc(nextAssessment.code)}</p><h3>${esc(assessmentTitle(nextAssessment))}</h3><div class="location">${locationButton(nextAssessment.location,place(nextAssessment))}</div>${normsTable(nextAssessment, all)}<button id="goto-assessment">Zobacz w planie <span>→</span></button>` : '<p>Brak kolejnych oznaczonych zaliczeń dla tej grupy.</p>';
 if (nextAssessment) $('goto-assessment').onclick = () => { day=nextAssessment.date; render(); };

 const outdoors=onDay.some(e=>data.locations[e.location]?.outdoor);
 $('tip-title').textContent=onDay.length?(outdoors?'Zajęcia w terenie':'Zabierz obuwie zmienne'):'Przygotuj się do WF-u';
 $('tip-text').textContent=onDay.length?(outdoors?'Na obiekty zewnętrzne przyjdź już w jednolitym stroju sportowym, dobranym do pogody. Podczas zajęć bez smartfona i słuchawek.':'W miarę możliwości przyjdź przebrany, z obuwiem zmiennym w plecaku. Do budynku SWF wchodzisz z nauczycielem.'):'Wybierz dzień z zajęciami, aby sprawdzić wskazówki dotyczące stroju.';
 $('export').disabled=!all.length;
}
const normSettings = $('norm-settings');
function syncNormButtons() {
 for (const button of normSettings.querySelectorAll('button[data-profile]')) {
  button.setAttribute('aria-pressed',String(button.dataset.profile === normProfile));
 }
}
syncNormButtons();
normSettings.onclick = event => {
 const button = event.target.closest('button[data-profile]');
 if (!button || button.dataset.profile === normProfile) return;
 normProfile = button.dataset.profile;
 try { localStorage.setItem('wfplan.normProfile',normProfile); } catch {}
 syncNormButtons();
 if (data) render();
};
document.addEventListener('visibilitychange', () => {
 if (!document.hidden && data && today !== warsawDate.format(new Date())) render();
});
$('semester').onchange=()=>choose(true);
for(const key of ['company','platoon','subgroup'])$(key).onchange=()=>{selection[key]=$(key).value;choose();};
for(const view of ['week','month'])$('view-'+view).onclick=()=>{calendarView=view;render();};
$('prev').onclick=()=>{day=calendarView==='month'?shiftMonth(day,-1):addDays(day,-7);render();};$('next').onclick=()=>{day=calendarView==='month'?shiftMonth(day,1):addDays(day,7);render();};$('today').onclick=()=>{day=today;render();};$('date').onchange=()=>{if($('date').value){day=$('date').value;render();}};
$('help').onclick=()=>$('info').showModal();$('close-info').onclick=()=>$('info').close();
$('export').onclick=()=>{const blob=new Blob([ics(selected(),data)],{type:'text/calendar;charset=utf-8'});const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=`WF-${selection.company}kp-${selection.platoon}pl-${selection.semester}.ics`;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);};
try{const response=await fetch('data.json');if(!response.ok)throw Error('Brak pliku danych');data=await response.json();selection.semester=options('semester',data.semesters.map(s=>({value:s.id,label:s.label})),selection.semester||'winter-2026');$('source-list').innerHTML=Object.values(data.sourceFiles).map(n=>`<p>${esc(n)}</p>`).join('');choose();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});}catch(error){$('events').innerHTML='<div class="empty"><h3>Nie udało się wczytać planu</h3>Sprawdź połączenie i odśwież stronę.</div>';console.error(error);}
