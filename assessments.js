// Winter 2026/27. WAT grading tables updated 6 October 2026.
const semesters = {I: [1, 'I'], II: [3, 'III'], III: [5, 'V'], IV: [7, 'VII'], V: [9, 'IX']};

export function assessmentKind(event) {
  if (event.semester !== 'winter-2026' || !Object.hasOwn(semesters, event.year)) return null;
  if (event.lesson === '18/' + semesters[event.year][0]) return 'semester';
  if (event.year === 'IV' && event.lesson === '2/31') return 'run';
  if (event.estimatedTrials?.length) return 'estimated';
  return null;
}

export function assessmentTitle(event) {
  if (assessmentKind(event)==='estimated') {
    const names={swim:event.year==='I'?'Pływanie 50 m':'Pływanie przez 6 min',track:'BTS lub BTZ',
      combat:'Walka w bliskim kontakcie',run:'Bieg 3000 m',floor:'Ćwiczenia wolne',vault:'Skok przez skrzynię',bar:'Drążek'};
    return event.estimatedTrials.map(({id,groups})=>names[id]+(groups.length?' ('+groups.join(', ')+')':'')).join(' · ');
  }
  return assessmentKind(event) === 'run' ? 'Sprawdzian wytrzymałości biegowej'
    : 'Sprawdzian · semestr ' + semesters[event.year][1];
}

// The three values in grades correspond to grades 5, 4, and 3.
const row = (name, unit, grades, trial) => ({name, grades, unit, trial});
const minReps = 'min. powt.';
const maxSeconds = 'maks. s';
const maxMinutes = 'maks. min:s';
const execution = 'sposób wykonania';
const sportRun = 'Bieg 3000 m w stroju sportowym';
const methods = row('Metodyka WF', 'średnia ocen', ['4,51–5,00', '3,51–4,50', '3,00–3,50']);
const methodsNote = 'Na ocenę z metodyki WF składają się oceny z prowadzenia zajęć instruktorsko-metodycznych, dokumentacji i egzaminu.';
const combat = range => row('Walka w bliskim kontakcie (zakres ' + range + ')', 'średnia ocen', ['4,51–5,00', '3,51–4,50', '2,51–3,50'],'combat');
const combatNote = 'Walka w bliskim kontakcie wymaga obecności na wszystkich zajęciach lub rozliczenia nieobecności zajęciami ze sportów walki. Jedna ocena 2 ogranicza ocenę do 3, a co najmniej dwie oznaczają ocenę 2.';
const runIV = female => row(sportRun, maxMinutes, female ? ['14:00','15:10','17:00'] : ['12:00','13:00','16:00'],'run');

function remainingSemesterRows(exam, rows, groupLessons) {
  const lessons = groupLessons.filter(e => e.semester === exam.semester && e.year === exam.year
    && e.company === exam.company && e.platoon === exam.platoon);
  const groups = exam.subgroup ? [exam.subgroup] : [...new Set(lessons.map(e => e.subgroup).filter(Boolean))];
  if (!groups.length) groups.push('');
  const separateTests = lessons.filter(e => ['run','estimated'].includes(assessmentKind(e)));
  function hasSeparateTest(trial, group) {
    return separateTests.some(e => {
      if (e.subgroup && e.subgroup !== group) return false;
      if (assessmentKind(e) === 'run') return trial === 'run';
      return e.estimatedTrials.some(t => t.id === trial && (!t.groups.length || t.groups.includes(group)));
    });
  }
  return rows.flatMap(row => {
    if (!row.trial) return [row];
    const remaining = groups.filter(group => !hasSeparateTest(row.trial, group));
    if (!remaining.length) return [];
    return remaining.length === groups.length ? [row] : [{...row, subgroups:remaining}];
  });
}

export function assessmentNorms(event, profile, groupLessons = []) {
  const kind = assessmentKind(event);
  if (!kind) return null;
  const female = profile === 'female';
  const values = (name, unit, male, women, trial) => row(name, unit, female ? women : male,trial);
  const situps = 'Skłony w 2 min';
  const pushups = 'Pompki na ławeczce';
  const pullups = 'Podciąganie';
  const hang = 'Zwis na ugiętych ramionach';
  const minSeconds = 'min. s';
  const source = {I:'od naboru 2025, s. 4', II:'od naboru 2025, s. 5', III:'nabory 2023–2024, s. 6', IV:'nabory 2023–2024, s. 7', V:'do naboru 2022, s. 8'}[event.year];
  const result = {source, note:'', rows:[]};
  if (kind === 'run') {
    result.rows = [runIV(female)];
    result.note = 'Temat potwierdza sprawdzian biegowy. Dystans i strój wynikają z rygorów VII semestru.';
    return result;
  }
  switch (event.year) {
    case 'I':
      result.rows = [
        values(sportRun, maxMinutes, ['13:00','14:30','16:00'], ['15:00','16:00','17:30'],'run'),
        female ? row(pushups, minReps, [30,22,18]) : row(pullups, minReps, [10,5,2]),
        values('Koperta', maxSeconds, ['23,2','24,4','26,0'], ['25,5','26,5','28,0']),
        values(situps, minReps, [65,50,40], [45,35,25]),
        values('Pływanie 50 m stylem dowolnym', maxSeconds, [50,60,100], [55,65,100],'swim')];
      break;
    case 'II':
      result.rows = [
        values('Bieg 3000 m w mundurze', maxMinutes, ['15:00','16:00','18:00'], ['16:00','17:00','19:00'],'run'),
        female ? row(hang, minSeconds, [40,30,15],'bar') : row(pullups, minReps, [13,7,5],'bar'),
        values(situps, minReps, [70,55,45], [50,40,30]),
        row('Skok przez skrzynię ' + (female ? '4-częściową' : '5-częściową'), execution, ['rozkroczny wzdłuż','kuczny wszerz','odwrotny wszerz'],'vault'),
        row('Ćwiczenia wolne', execution, ['stanie na głowie, 3 s','stanie na rękach przy drabinkach, 3 s','2 przewroty w przód'],'floor'),
        combat('I')];
      break;
    case 'III':
      result.rows = [
        values('Bieg 3000 m w mundurze z bronią', maxMinutes, ['16:00','17:00','20:00'], ['17:00','18:00','21:00'],'run'),
        female ? row(hang, minSeconds, [45,35,15],'bar')
          : row('Wspieranie siłą na drążku', execution, ['3 ze zwisu (220 cm)','1 ze zwisu (220 cm)','1 z wyskoku (200 cm)'],'bar'),
        values(pushups, minReps, [60,50,40], [34,28,24]),
        values('Pływanie przez 6 min', 'min. m', [300,250,200], [275,225,175],'swim'),
        combat('II')];
      break;
    case 'IV':
      result.rows = [
        runIV(female),
        values(situps, minReps, [80,65,50], [60,45,35]),
        values(pullups, minReps, [16,10,5], [8,3,'1 ze stania zwieszonego (200 cm)'],'bar'),
        row('BTS', maxSeconds, [45,55,65],'track'),
        values('BTZ', maxSeconds, ['30,0','32,5','34,0'], ['32,0','34,0','36,0'],'track'),
        combat('III'),methods];
      break;
    case 'V':
      result.rows = [row('Sprawdzian sprawności', 'suma punktów', ['80,0–100','68,0–79,9','60,0–67,9']),methods];
      result.note = 'Bieg 3000 m w stroju sportowym, koperta lub 10 × 10 m, skłony w 2 min i '+(female?'pompki na ławeczce':'podciąganie na drążku')+'. Wyniki prób przelicza się na punkty według wieku. Obowiązują również minima konkurencji. Tabele dla tego profilu zawiera załącznik nr '+(female?'4':'3')+' do rozporządzenia MON. ' + methodsNote;
      result.pointsUrl = 'https://eli.gov.pl/api/acts/DU/2024/396/text/O/D20240396.pdf';
  }
  if (kind==='semester') {
    result.rows = remainingSemesterRows(event, result.rows, groupLessons);
    const listed = trial => result.rows.some(row => row.trial === trial);
    const notes = [];
    if (listed('floor') || listed('vault')) notes.push('O ocenie z gimnastyki decyduje niższa ocena z dwóch ćwiczeń.');
    if (listed('track')) notes.push('BTZ można zaliczyć zamiast BTS. W BTZ na ocenę 3 drążek do wymyku ma wysokość ' + (female ? '160' : '200') + ' cm.');
    if (listed('combat')) notes.push(combatNote);
    if (event.year === 'IV') notes.push(methodsNote);
    if (notes.length) result.note = notes.join(' ');
  } else if (kind==='estimated') {
    const trials=event.estimatedTrials.map(t=>t.id);
    result.rows=result.rows.filter(row=>trials.includes(row.trial));
    result.note='Termin przewidywany na podstawie ostatnich pasujących zajęć grupy. Potwierdź termin u prowadzącego.';
    if (trials.includes('track')) result.note+=' W tym semestrze zalicza się BTS lub BTZ. W BTZ na ocenę 3 drążek do wymyku ma wysokość '+(female?'160':'200')+' cm.';
    if (trials.includes('combat')) result.note+=' '+combatNote;
  }
  return result;
}
