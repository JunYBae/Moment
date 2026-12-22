// Example data only. Called with a temporary Electron profile by notes.e2e.mjs.
const path = require('node:path');
const fs = require('node:fs');
const {setTimeout:delay} = require('node:timers/promises');

function seed(keys) {
  const date = offset=>{
    const d = new Date();
    d.setDate(d.getDate()+offset);
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  localStorage.setItem(keys.categories, JSON.stringify([
    {id:'violet',name:'미지정',color:'#b193eb'},
    {id:'blue',name:'업무',color:'#74b5ff'},
    {id:'mint',name:'개인',color:'#81d3ba'},
    {id:'amber',name:'취미',color:'#e7bc7b'}
  ]));
  const events = [];
  function add(title,day,color,start,end,extra={}) {
    events.push({id:'demo'+events.length,title,date:day===null?null:date(day),color,
      start:start||null,end:end||null,allDay:day!==null&&!start,done:false,...extra});
  }
  add('디자인 리뷰',0,'blue','10:00','11:30',{note:'첫 화면과 일정 편집 흐름을 함께 확인합니다.',priority:'높음'});
  add('점심 약속',0,'mint','12:00','13:00');
  add('기획안 정리',0,'violet','14:00','16:00');
  add('독서 모임',0,'amber','18:00','19:00');
  add('자료 공유',0,'blue',null,null,{done:true});
  const monday = 1-(new Date().getDay()||7);
  ['주간 회의','고객 인터뷰','시안 검토','팀 워크숍','회고'].forEach((name,i)=>{
    if (monday+i===0) return;
    add(name,monday+i,i===2?'violet':'blue',i%2?'09:30':'10:00',i%2?'10:30':'11:30');
    add(['시장 조사','제안서 작성','전시 관람','도서관','수영'][i],monday+i,i<2?'violet':'mint',i%2?'15:00':'13:30',i%2?'16:30':'14:30');
  });
  add('프로젝트 준비',monday,'violet',null,null,{endDate:date(monday+2)});
  add('서울 출장',7,'blue',null,null,{endDate:date(9)});
  add('가족 모임',3,'mint','12:00','14:00');
  add('회의록 공유',null,'blue',null,null,{priority:'높음'});
  add('도서 반납',null,'mint');
  add('전시 예약',null,'amber',null,null,{priority:'낮음'});
  add('발표 자료 검토',null,'violet');
  for (let i=7;i<=75;i++) if(i%4 && i%5) add(['산책','독서','일일 기록'][i%3],-i,'mint',null,null,{done:true});
  localStorage.setItem(keys.events,JSON.stringify(events));
  const block = (type,text,props={})=>({type,props,children:[],id:crypto.randomUUID(),
    ...(text?{content:[{type:'text',text,styles:{}}]}:{})});
  const pages = [
    {id:'guide',title:'팀 워크숍 준비',favorite:true,blocks:[
      block('workspaceToc'),block('heading','워크숍 목표',{level:1}),
      block('workspaceCallout','이번 워크숍에서는 다음 분기에 집중할 과제 세 가지를 정합니다.'),
      block('heading','진행 순서',{level:2}),block('bulletListItem','팀별 회고와 개선 아이디어 공유'),
      block('bulletListItem','우선순위 투표와 담당자 선정'),block('heading','준비 사항',{level:2}),
      block('checkListItem','회의실 예약',{checked:true}),block('checkListItem','참여자에게 사전 질문 보내기',{checked:false})]},
    {id:'minutes',parentId:'guide',title:'회의록',body:'논의할 안건'},
    {id:'board',title:'프로젝트 보드',blocks:[],database:{view:'board',properties:[
      {id:'status',type:'status',name:'상태'},{id:'owner',type:'text',name:'담당자'},{id:'date',type:'date',name:'목표일'}]}},
    ...['참여자 설문','자료 인쇄','사전 질문 정리','발표 자료 제작','장소 예약','일정 공지'].map((title,i)=>({
      id:'card'+i,parentId:'board',title,blocks:[],values:{status:['예정','진행 중','완료'][Math.floor(i/2)]}})),
    {id:'reading',title:'독서 기록',body:'이번 달 읽을 책'}, {id:'plan',title:'분기 계획',body:'이번 분기 목표'}
  ];
  localStorage.setItem(keys.notionPages,JSON.stringify(pages));
}

async function shot(wc,name) {
  if (process.env.MOMENT_CATEGORIES_ONLY==='1' && name!=='categories.jpg') return;
  if (process.env.MOMENT_EDITOR_ONLY==='1' && name!=='edit.jpg') return;
  if (process.env.MOMENT_SETTINGS_ONLY==='1' && !['settings.jpg','position.jpg','backup.jpg','labs.jpg','outlook.jpg'].includes(name)) return;
  await delay(420);
  const image = await wc.capturePage();
  if (image.isEmpty()) throw new Error('Empty screenshot: '+name);
  fs.writeFileSync(path.resolve(__dirname,'../../docs/images',name),name.endsWith('.jpg')?image.toJPEG(94):image.toPNG());
}

async function capture({wc,click,run,waitFor,openNotes}) {
  const take = name=>shot(wc,name);
  await waitFor(()=>!!document.querySelector('.task-content'));
  for (const [view,name] of [['주간','calendar.jpg'],['작업주','workweek.png'],['월간','month.jpg']]) {
    await run(v=>[...document.querySelectorAll('.view-switch button')].find(b=>b.textContent===v).click(),view);
    if (view!=='월간') {
      await delay(320);
      await run(()=>{ const grid=document.querySelector('.calendar-scroll'); grid.scrollTop=grid.scrollHeight*0.36; });
    }
    await take(name);
  }
  await click('.task-content');
  await take('edit.jpg');
  await click('.task-dialog .secondary-button');
  await click('.sidebar .tabs button:last-child');
  await take('todo.jpg');
  await click('.category-manage');
  await take('categories.jpg');
  await click('.category-dialog [aria-label="닫기"]');
  await waitFor(()=>!document.querySelector('.category-dialog'));
  await click('.rail-main button:first-child');
  await take('dashboard.jpg');
  await click('.rail-settings');
  await take('settings.jpg');
  await click('#settings-tab-alerts');
  await take('position.jpg');
  await click('#settings-tab-backup');
  await take('backup.jpg');
  await click('#settings-tab-ui');
  await click('.theme-preview-light');
  await click('.settings-dialog [aria-label="닫기"]');
  await take('light.jpg');
  await click('.rail-settings');
  await click('.theme-preview-dark');
  await click('.settings-dialog [aria-label="닫기"]');
  await openNotes();
  await waitFor(()=>!!document.querySelector('.notion-document-callout'));
  await take('notion-editor.jpg');
  await click('.note-title-row button');
  await take('notion-emoji.jpg');
  await click('.note-emoji-list button');
  await waitFor(()=>!document.querySelector('.note-icon-picker[open]'));
  await click('[data-page-id="board"] .notion-page-link');
  await waitFor(()=>document.querySelectorAll('.notion-board-card').length===6);
  await take('notion-board.jpg');
  await click('.property-trigger');
  await take('notion-properties.jpg');
}
module.exports = {seed,capture,shot};
