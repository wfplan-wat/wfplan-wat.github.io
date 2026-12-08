// Winter 2026/27. WAT grading tables updated 6 October 2026.
const semesters = {I: [1, 'I'], II: [3, 'III'], III: [5, 'V'], IV: [7, 'VII'], V: [9, 'IX']};

export function assessmentKind(event) {
  if (event.semester !== 'winter-2026' || !Object.hasOwn(semesters, event.year)) return null;
  if (event.lesson === '18/' + semesters[event.year][0]) return 'semester';
  if (event.year === 'IV' && event.lesson === '2/31') return 'run';
  return null;
}

export function assessmentTitle(event) {
  return assessmentKind(event) === 'run' ? 'Sprawdzian wytrzymałości biegowej'
    : 'Sprawdzian · semestr ' + semesters[event.year][1];
}

// Each row gives the thresholds in ascending grade order: 3, 4, 5.
const methods = ['Metodyka WF · średnia z prowadzenia IM, dokumentacji i egzaminu', '3,00–3,50', '3,51–4,50', '4,51–5,00'];
const combat = range => ['Walka w bliskim kontakcie · zakres ' + range + ' · średnia ocen', '2,51–3,50', '3,51–4,50', '4,51–5,00'];
const combatNote = 'Walka w bliskim kontakcie wymaga obecności na wszystkich zajęciach lub rozliczenia nieobecności zajęciami ze sportów walki. Jedna ocena 2 ogranicza ocenę do 3, a co najmniej dwie oznaczają ocenę 2.';
const runIV = female => ['Bieg 3000 m w stroju sportowym · maks. min:s', ...(female ? ['17:00','15:10','14:00'] : ['16:00','13:00','12:00'])];

export function assessmentNorms(event, profile) {
  const kind = assessmentKind(event);
  if (!kind) return null;
  const female = profile === 'female';
  const values = (label, male, women) => [label, ...(female ? women : male)];
  const situps = 'Skłony w 2 min · min. powtórzeń';
  const pushups = 'Pompki na ławeczce · min. powtórzeń';
  const pullups = 'Podciąganie · min. powtórzeń';
  const running = 'Bieg 3000 m w stroju sportowym · maks. min:s';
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
        values(running,['16:00','14:30','13:00'],['17:30','16:00','15:00']),
        female ? [pushups,18,22,30] : [pullups,2,5,10],
        values('Koperta · maks. s',['26,0','24,4','23,2'],['28,0','26,5','25,5']),
        values(situps,[40,50,65],[25,35,45]),
        values('Pływanie 50 m dowolnym · maks. s',[100,60,50],[100,65,55])];
      break;
    case 'II':
      result.rows = [
        values('Bieg 3000 m w mundurze · maks. min:s',['18:00','16:00','15:00'],['19:00','17:00','16:00']),
        female ? ['Zwis na ugiętych ramionach · min. s',15,30,40] : [pullups,5,7,13],
        values(situps,[45,55,70],[30,40,50]),
        ['Skok przez skrzynię · '+(female?'4 części':'5 części'),'odwrotny wszerz','kuczny wszerz','rozkroczny wzdłuż'],
        ['Ćwiczenia wolne','2 przewroty w przód','stanie na rękach przy drabinkach, 3 s','stanie na głowie, 3 s'], combat('I')];
      result.note = 'O ocenie z gimnastyki decyduje niższa ocena z dwóch ćwiczeń. ' + combatNote;
      break;
    case 'III':
      result.rows = [
        values('Bieg 3000 m w mundurze z bronią · maks. min:s',['20:00','17:00','16:00'],['21:00','18:00','17:00']),
        female ? ['Zwis na ugiętych ramionach · min. s',15,35,45] : ['Wspieranie siłą na drążku','1 z wyskoku (200 cm)','1 ze zwisu (220 cm)','3 ze zwisu (220 cm)'],
        values(pushups,[40,50,60],[24,28,34]),
        values('Pływanie przez 6 min · min. m',[200,250,300],[175,225,275]), combat('II')];
      result.note = combatNote;
      break;
    case 'IV':
      result.rows = [runIV(female),values(situps,[50,65,80],[35,45,60]),
        values(pullups,[5,10,16],['1 ze stania zwieszonego (200 cm)',3,8]),
        ['BTS lub BTZ · BTS, maks. s',65,55,45],
        values('Zamiennie BTZ · maks. s',['34,0','32,5','30,0'],['36,0','34,0','32,0']),
        combat('III'),methods];
      result.note = 'BTZ na ocenę 3: drążek do wymyku '+(female?'160':'200')+' cm. ' + combatNote;
      break;
    case 'V':
      result.rows = [['Sprawdzian sprawności · suma punktów','60,0–67,9','68,0–79,9','80,0–100'],methods];
      result.note = 'Bieg 3000 m w stroju sportowym, koperta lub 10 × 10 m, skłony w 2 min i '+(female?'pompki na ławeczce':'podciąganie na drążku')+'. Wyniki prób przelicza się na punkty według wieku. Obowiązują również minima konkurencji. Tabele dla tego profilu zawiera załącznik nr '+(female?'4':'3')+' do rozporządzenia MON.';
      result.pointsUrl = 'https://eli.gov.pl/api/acts/DU/2024/396/text/O/D20240396.pdf';
  }
  return result;
}
