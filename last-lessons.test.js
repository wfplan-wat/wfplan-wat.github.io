import test from 'node:test';
import assert from 'node:assert/strict';
import data from './data.json' with {type:'json'};
import {selectedLessons} from './last-lessons.js';
import {assessmentKind,assessmentNorms} from './assessments.js';
import {buildSchedule,defaultSettings} from './notification-logic.js';
const group={semester:'winter-2026',company:23,platoon:4};

test('Last course-specific pool and track visits agree with the October timetable',()=>{
  const fourth=selectedLessons(data,group);
  const track=fourth.filter(e=>e.estimatedTrials?.some(t=>t.id==='track'));
  assert.deepEqual(track.map(e=>[e.date,e.code]),[['2026-12-04','C-2/35']]);
  assert.deepEqual(assessmentNorms(track[0],'female').rows.map(r=>r.name),['BTS','BTZ']);
  assert.equal(fourth.some(e=>e.location==='P' && e.estimatedTrials),false);
  assert.equal(fourth.some(e=>e.estimatedTrials?.some(t=>t.id==='run')),false);
  assert.equal(assessmentKind(fourth.find(e=>e.date==='2026-12-07')),'run');
  const first=selectedLessons(data,{...group,company:1,platoon:1});
  assert.deepEqual(first.filter(e=>e.estimatedTrials?.some(t=>t.id==='swim')).map(e=>[e.date,e.code]),[['2026-12-08','P-5/2']]);
  const settings=defaultSettings();settings.enabled=true;settings.assessment.enabled=true;
  assert.ok(buildSchedule(data,group,settings,0).some(j=>j.payload.body.startsWith('Przewidywane zaliczenie: BTS lub BTZ')));
});

test('Shared lessons, subgroups, block order and dedicated test precedence',()=>{
  const lesson={...group,year:'I',lesson:'5/2',topic:'5',location:'P',date:'2027-01-08',block:'1–2',subgroup:'',cell:'A1'};
  const events=[{...lesson,subgroup:'A',block:'3–4',cell:'C1'},lesson,
    {...lesson,subgroup:'B',date:'2026-12-10',cell:'B1'}];
  const dataset={...data,events};
  const hits=selection=>selectedLessons(dataset,selection).filter(e=>e.estimatedTrials);
  assert.deepEqual(hits(group).map(e=>[e.cell,e.estimatedTrials[0].groups]),[['A1',['B']],['C1',['A']]]);
  assert.deepEqual(hits({...group,subgroup:'A'}).map(e=>e.cell),['C1']);
  assert.deepEqual(hits({...group,subgroup:'B'}).map(e=>e.cell),['A1']);
  dataset.lessons={...data.lessons,'5/2':{title:'Sprawdzian pływania na 50 m'}};
  assert.deepEqual(hits(group),[]);
});
