const catalog=document.getElementById('catalog');
function element(tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}
try{
  const response=await fetch('data.json');
  if(!response.ok)throw Error();
  const {topics,lessons,events}=await response.json();
  const content=document.createDocumentFragment();
  content.append(element('p',Object.keys(lessons).length+' opisów zapisanych w WFplanie. Źródło importu: PROGRAM WYCHOWANIE 2024 (1).pdf, strony 12–52.'));
  for(const [chapter,name] of Object.entries(topics)){
    const records=Object.entries(lessons).filter(([id])=>id.split('/')[0]===chapter);
    if(!records.length)continue;
    content.append(element('h2',chapter+'. '+name));
    const table=document.createElement('table');
    const headings=table.createTHead().insertRow();
    for(const label of ['Kod','Zajęcia','Strona'])headings.append(element('th',label));
    const body=table.createTBody();
    for(const [id,lesson] of records.sort(([a],[b])=>Number(a.split('/')[1])-Number(b.split('/')[1]))){
      const row=body.insertRow();
      for(const field of [id,lesson.title,lesson.page])row.insertCell().textContent=field;
    }
    content.append(table);
  }
  const missing=[...new Set(events.filter(e=>e.semester==='winter-2026'&&e.lesson&&!lessons[e.lesson]).map(e=>e.lesson))];
  if(missing.length)content.append(element('p','Kody w zimowym rozkładzie 2026/27 bez opisu w tym programie: '+missing.join(', ')+'.'));
  content.append(element('p','Rozbieżność: opis programu przy 18/3 podaje II semestr, ale zimowy rozkład przypisuje ten kod do II roku (semestr III).'));
  catalog.replaceChildren(content);
}catch{catalog.textContent='Nie udało się wczytać spisu. Odśwież stronę, aby spróbować ponownie.';}
