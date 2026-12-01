import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {atWarsawTime,eventStart,defaultSettings,validateSettings,buildSchedule,notificationPayload} from './notification-logic.js';
const data=JSON.parse(fs.readFileSync(new URL('./data.json',import.meta.url)));
const selection={semester:'winter-2026',company:23,platoon:4};
const lesson={...data.events.find(e=>e.company===23&&e.platoon===4&&e.lesson==='2/24'),date:'2026-12-10',block:'1–2',location:'H'};
const single={...data,events:[lesson]};
const settings=()=>{const s=defaultSettings();s.enabled=true;s.wf.reminders=[];s.methodical.reminders=[];return s;};

test('Old preferences migrate without losing leads; legacy updates preserve existing clock times',()=>{
 const old=defaultSettings();delete old.wf.dayTimes;delete old.methodical.dayTimes;
 const migrated=validateSettings(old);assert.deepEqual(migrated,defaultSettings());
 const previous=defaultSettings();previous.wf.dayTimes=[{time:'07:15',enabled:true}];previous.methodical.dayTimes=[{time:'06:30',enabled:false}];
 const merged=validateSettings(old,previous);assert.deepEqual(merged.wf.dayTimes,previous.wf.dayTimes);assert.deepEqual(merged.methodical.dayTimes,previous.methodical.dayTimes);
 old.wf.dayTimes=[];assert.deepEqual(validateSettings(old,previous).wf.dayTimes,[]);
});

test('Clock inputs validate strictly, enforce one entry per time and share the reminder limit',()=>{
 for(const time of ['', '7:00','24:00','12:60','07:00:30',null,['07:00']]){const s=settings();s.wf.dayTimes=[{time,enabled:true}];assert.throws(()=>validateSettings(s));}
 const s=settings();s.wf.dayTimes=[{time:'07:00',enabled:true},{time:'07:00',enabled:false}];assert.throws(()=>validateSettings(s),/dwa razy/);
 s.wf.dayTimes=[{time:'23:59',enabled:true}];s.wf.reminders=Array.from({length:12},(_,i)=>({minutes:i+1,enabled:true}));assert.throws(()=>validateSettings(s),/12/);
 s.wf.reminders.pop();assert.equal(validateSettings(s).wf.dayTimes[0].time,'23:59');
});

test('Warsaw wall-clock conversion handles winter, summer and both daylight-saving transitions once',()=>{
 assert.equal(new Date(atWarsawTime('2026-12-10','07:15')).toISOString(),'2026-12-10T06:15:00.000Z');
 assert.equal(new Date(atWarsawTime('2026-06-10','07:15')).toISOString(),'2026-06-10T05:15:00.000Z');
 assert.equal(new Date(atWarsawTime('2026-03-29','02:30')).toISOString(),'2026-03-29T01:30:00.000Z');
 assert.equal(new Date(atWarsawTime('2026-10-25','02:30')).toISOString(),'2026-10-25T00:30:00.000Z');
 assert.equal(atWarsawTime('2026-02-30','07:00'),null);assert.equal(atWarsawTime('2026-12-10','25:00'),null);
});

test('Both modes combine, deduplicate matching instants and retain existing relative job IDs/tags',()=>{
 const s=settings();s.wf.reminders=[{minutes:60,enabled:true}];s.wf.dayTimes=[{time:'07:00',enabled:true},{time:'06:30',enabled:true}];
 const jobs=buildSchedule(single,selection,s,Date.parse('2026-12-09T12:00:00Z'));
 assert.equal(jobs.length,2);assert.equal(jobs.filter(j=>j.due===Date.parse('2026-12-10T06:00:00Z')).length,1);
 const lead=jobs.find(j=>j.payload.title.includes('za godzinę'));assert.ok(lead.key.endsWith('|60'));assert.ok(lead.payload.tag.endsWith('-60'));
 const clock=jobs.find(j=>j.key.endsWith('|at|06:30'));assert.equal(clock.payload.title,'WF dzisiaj o 08:00 — SWF (CZYSTE OBUWIE)');assert.equal(clock.due,Date.parse('2026-12-10T05:30:00Z'));
});

test('A selected same-day time can follow class start, but is never replayed or sent on the next day',()=>{
 const s=settings();s.wf.dayTimes=[{time:'09:00',enabled:true}];
 const jobs=buildSchedule(single,selection,s,Date.parse('2026-12-10T07:30:00Z'));
 assert.equal(jobs.length,1);assert.equal(jobs[0].starts,eventStart(lesson));assert.ok(jobs[0].starts<jobs[0].due);assert.equal(jobs[0].due,Date.parse('2026-12-10T08:00:00Z'));assert.equal(jobs[0].expires,Date.parse('2026-12-10T23:00:00Z'));
 assert.equal(buildSchedule(single,selection,s,jobs[0].due).length,0);assert.equal(buildSchedule(single,selection,s,Date.parse('2026-12-11T00:00:00Z')).length,0);
});

test('Clock reminders obey all switches, group scope, actual methodical overrides and unknown class starts',()=>{
 const s=settings();s.wf.dayTimes=[{time:'07:00',enabled:true},{time:'08:00',enabled:false}];
 assert.equal(buildSchedule({...single,events:[lesson,lesson]},selection,s,0).length,1);
 s.wf.enabled=false;assert.equal(buildSchedule(single,selection,s,0).length,0);s.wf.enabled=true;
 assert.equal(buildSchedule(single,{...selection,platoon:1},s,0).length,0);
 const unknown={...lesson,block:'9–10'};const jobs=buildSchedule({...data,events:[unknown]},selection,s,0);assert.equal(jobs.length,1);assert.match(jobs[0].payload.body,/godzina rozpoczęcia niepodana/);assert.ok(!jobs[0].payload.body.includes('null'));
 const makeup=data.events.find(e=>e.company===23&&e.platoon===4&&e.date==='2026-11-30'&&e.lesson==='2/24');s.methodical.dayTimes=[{time:'07:00',enabled:true}];const methodical=buildSchedule({...data,events:[makeup]},selection,s,0);assert.equal(methodical.length,1);assert.ok(methodical[0].payload.title.startsWith('METODYKA dzisiaj o 13:30'));assert.match(methodical[0].payload.body,/Doskonalenie biegu na orientację/);
 s.enabled=false;assert.equal(buildSchedule(single,selection,s,0).length,0);
});

test('Clock reminder payloads preserve topic, attire, event deep links and the encrypted size limit',()=>{
 for(const e of data.events){const p=notificationPayload(e,data,{time:'07:00'});assert.ok(new TextEncoder().encode(JSON.stringify(p)).length<=3993);assert.equal(new URL(p.url).searchParams.get('date'),e.date);}
 const p=notificationPayload({...lesson,topic:'4',location:'B2'},data,{time:'07:00'});assert.match(p.title,/BALON \(MUNDUR\)/);
});
