import {filterEvents,isMakeupEvent,isReplacedEvent} from './logic.js';

// Each trial is required by these cohorts in winter 2026/27. Locations alone
// do not identify exercises on multipurpose sites.
const trials = [
  {id:'swim', years:['I','III'], topics:/^5\//, sites:['P']},
  {id:'track', years:['IV'], topics:/^(2\/(34|35|36|37|38)|3\/(10|13|16|17|22|23))$/, sites:['C','B','B1','B2','B3'], preferred:'C'},
  {id:'combat', years:['II','III','IV'], topics:/^4\//, sites:['J','B','B1','B2','B3','A','U']},
  {id:'run', years:['I','II','III','IV'], topics:/^2\/(1|17|19|21|25|26|31)$/, sites:['T','A']},
  {id:'floor', years:['II'], topics:/^3\/(7|12|14)$/, sites:['G','B','B1','B3','M','H']},
  {id:'vault', years:['II'], topics:/^3\/(9|12)$/, sites:['G','B','B1','B3','M','H']},
  {id:'bar', years:['II','III','IV'], topics:/^3\/(6|11|14)$/, sites:['G','B','B1','B3','Ż','M','H']},
];

export function selectedLessons(data,selection) {
  const events=filterEvents(data.events,selection);
  if(selection.semester!=='winter-2026') return events;
  const groups=selection.subgroup ? [selection.subgroup] : [...new Set(events.map(e=>e.subgroup).filter(Boolean))];
  if(!groups.length) groups.push('');
  const assignments=new Map();
  for(const subgroup of groups){
    const stream=events.filter(e=>!e.subgroup || e.subgroup===subgroup);
    for(const trial of trials){
      const candidates=stream.filter(e=>trial.years.includes(e.year) && trial.topics.test(e.lesson)
        && trial.sites.includes(e.location) && data.lessons[e.lesson] && !isReplacedEvent(e) && !isMakeupEvent(e));
      if(!candidates.length) continue;
      // If the programme explicitly names a test, it takes precedence over practice.
      if(candidates.some(e=>/\b(sprawdzian|egzamin|zaliczenie)\b/i.test(data.lessons[e.lesson].title))) continue;
      const last=(trial.preferred && candidates.findLast(e=>e.location===trial.preferred)) || candidates.at(-1);
      if(!assignments.has(last)) assignments.set(last,new Map());
      const byTrial=assignments.get(last);
      if(!byTrial.has(trial.id)) byTrial.set(trial.id,[]);
      byTrial.get(trial.id).push(subgroup);
    }
  }
  return events.map(e=>{
    const hits=assignments.get(e);
    if(!hits) return e;
    return {...e,estimatedTrials:[...hits].map(([id,forGroups])=>({
      id,groups:forGroups.length===groups.length ? [] : forGroups
    }))};
  });
}
