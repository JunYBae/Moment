const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const { registerRecords } = require('../../src/electron/records.cjs');
const { STORAGE_KEYS } = require('../../src/renderer/shared/storageKeys.mjs');

const [profile, outDir, scenario] = process.argv.slice(2);
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('force-device-scale-factor', '1');

const pages = [
  { id: 'parent', title: '프로젝트', favorite: true, blocks: [
    { id: 'link', type: 'workspacePage', props: { targetId: 'child', label: '회의록' }, children: [] },
  ] },
  { id: 'child', parentId: 'parent', title: '회의록', body: '본문' },
  { id: 'board', title: '보드', blocks: [], database: {
    view: 'board', properties: [{ id: 'status', type: 'status', name: '상태' }],
  } },
  { id: 'entry', parentId: 'board', title: '시안', blocks: [], values: { status: '완료' } },
];

if (scenario==='outline-menu') pages[0].blocks=Array.from({length:5},(_,i)=>({
  id:'heading'+i,type:'heading',props:{level:2},content:[{type:'text',text:'제목 '+i,styles:{}}],children:[]
}));

if (scenario==='language') pages.push({id:'blank',title:'',favorite:true,blocks:[]});

if (scenario === 'virtual' || scenario === 'finder') {
  for (let i = 0; i < 500; i++) pages.push({id:'long'+i, title:'Sample '+i, body:'Example'});
}

let wc;
const run = (fn, ...args) => wc.executeJavaScript('(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');

async function waitFor(fn, ...args) {
  const deadline = Date.now() + 10000;
  do {
    if (await run(fn, ...args)) return;
    await delay(40);
  } while (Date.now() < deadline);
  throw new Error('Timed out: ' + fn + ' ' + JSON.stringify(args) + '\n' +
    await run(() => document.body.innerText.slice(-500)));
}

async function click(selector) {
  await waitFor(s => document.querySelector(s)?.checkVisibility() && !document.querySelector(s).disabled, selector);
  await run(s => document.querySelector(s).click(), selector);
}

async function fill(selector, value) {
  await run((s, text) => {
    const input = document.querySelector(s);
    input.focus();
    input.select();
    document.execCommand('insertText', false, text);
  }, selector, value);
  await waitFor((s, text) => document.querySelector(s).value === text, selector, value);
}

async function captureNotice(name, widget = false) {
  if (process.env[widget ? 'MOMENT_CAPTURE_WIDGET_NOTICE' : 'MOMENT_CAPTURE_WARNING'] !== '1') return;
  await waitFor(() => !!document.querySelector('.notice-dialog[open]'));
  await delay(350);
  const rect = widget ? undefined : await run(() => {
    const r = document.querySelector('.notice-dialog').getBoundingClientRect();
    return { x: Math.floor(r.left)-36, y: Math.floor(r.top)-36, width: Math.ceil(r.width)+72, height: Math.ceil(r.height)+72 };
  });
  const image = await wc.capturePage(rect);
  fs.writeFileSync(path.resolve(__dirname,'../../docs/images',name+'.png'),image.toPNG());
}

async function warning() {
  async function requestDelete() {
    await click('.notion-document-menu summary');
    await click('.notion-document-menu .notion-menu-delete');
    await waitFor(() => document.activeElement.matches('.notice-dialog[open] .notice-cancel'));
  }
  await requestDelete();
  assert.match(await run(() => document.querySelector('#notice-detail').innerText), /프로젝트[\s\S]*하위 페이지 1개 포함/);
  await captureNotice('note-delete');
  wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});
  wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  await waitFor(() => !document.querySelector('.notice-dialog'));
  assert.equal(await run(() => document.querySelector('.notion-title-input').value), '프로젝트');
  await requestDelete();
  await click('.notice-accept');
  await waitFor(() => !document.querySelector('[data-page-id="parent"],[data-page-id="child"]'));
  await click('.notion-history button:first-child');
  await waitFor(() => !!document.querySelector('[data-page-id="child"]'));
}

async function openNotes() {
  await waitFor(() => [...document.querySelectorAll('.rail-main button')].some(b => b.textContent.includes('노트')));
  await run(() => [...document.querySelectorAll('.rail-main button')].find(b => b.textContent.includes('노트')).click());
  await waitFor(() => document.querySelector('.bn-editor')?.checkVisibility());
}

const noteColors = ['gray','brown','red','orange','yellow','green','blue','purple','pink'];
if (scenario === 'note-colors') {
  pages[0].blocks = noteColors.map(color=>({
    id:color,type:'paragraph',props:{},children:[],
    content:[{type:'text',styles:{textColor:color},text:'주간 회의 자료 준비 및 일정 확인  12월 18일  Moment 123'}],
  }));
}

async function homeAccent() {
  await waitFor(()=>!!document.querySelector('.rail-main button'));
  await run(()=>[...document.querySelectorAll('.rail-main button')].find(b=>b.textContent.includes('홈')).click());
  await waitFor(()=>!!document.querySelector('.orbit-core'));
  const colors = () => run(()=>{
    const style = selector=>getComputedStyle(document.querySelector(selector));
    const core = style('.orbit-core');
    return [core.backgroundImage,core.boxShadow,core.borderTopColor,
      style('.orbit-one').borderTopColor,style('.orbit-two').borderTopColor];
  });
  await click('.rail-settings');
  for (const theme of ['dark','ocean','forest','light','sand']) {
    await click('.theme-preview-'+theme);
    await waitFor(id=>document.documentElement.dataset.palette===id,theme);
    const original = await colors();
    await click('.accent-swatches [title="주황"]');
    const orange = await colors();
    if (theme==='dark' && process.env.MOMENT_CAPTURE_HOME_ACCENT==='1') {
      await click('.settings-dialog [aria-label="닫기"]');
      await delay(350);
      const rect = await run(()=>{
        const art = document.querySelector('.home-welcome-art').getBoundingClientRect();
        const panel = document.querySelector('.home-welcome').getBoundingClientRect();
        return {x:Math.floor(art.left)-80,y:Math.floor(panel.top),width:Math.floor(panel.right-art.left)+80,height:Math.ceil(panel.height)};
      });
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/home-accent.png'),(await wc.capturePage(rect)).toPNG());
      await click('.rail-settings');
    }
    await click('.accent-swatches [title="파랑"]');
    const blue = await colors();
    for (const [i,name] of ['fill','glow','outline','inner ring','outer ring'].entries()) {
      assert.notEqual(orange[i],blue[i],theme+' '+name);
    }
    await click('.accent-heading button');
    assert.deepEqual(await colors(),original,theme+' reset');
  }
  await click('#settings-tab-ui');
  assert.equal(await run(()=>document.querySelectorAll('.theme-option').length),5);
  await click('.theme-preview-light');
  const light=await run(()=>getComputedStyle(document.querySelector('.rail')).backgroundColor);
  const current='ocean';
  await click('.theme-preview-ocean');
  await waitFor(id=>document.documentElement.dataset.palette===id && document.documentElement.dataset.theme==='dark',current);
  assert.notEqual(await run(()=>getComputedStyle(document.querySelector('.rail')).backgroundColor),light);
  await click('.accent-swatches [title="파랑"]');
  const chosen=await colors();
  await click('.accent-heading button');
  assert.notDeepEqual(await colors(),chosen);
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(id=>document.documentElement.dataset.palette===id && document.documentElement.dataset.theme==='dark',current);
}

async function noteTextColors() {
  function luminance(rgb) {
    const channels = rgb.match(/\d+/g).slice(0,3).map(v=>v/255)
      .map(v=>v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
    return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
  }
  for (const theme of ['dark','ocean','forest','light','sand']) {
    await click('.rail-settings');
    await click('.theme-preview-'+theme);
    await click('.settings-dialog [aria-label="닫기"]');
    await waitFor(id=>document.documentElement.dataset.palette===id &&
      document.querySelector('.notion-rich-editor')?.dataset.colorScheme===document.documentElement.dataset.theme,theme);
    const {bg,text} = await run(colors=>{
      const editor = document.querySelector('.bn-editor');
      return {bg:getComputedStyle(editor).backgroundColor,text:colors.map(color=>
        getComputedStyle(editor.querySelector('[data-style-type=textColor][data-value='+color+']')).color)};
    },noteColors);
    if (process.env.MOMENT_CAPTURE_COLORS === '1') {
      await delay(300);
      const rect = await run(()=>{
        const items = document.querySelectorAll('.bn-editor [data-style-type=textColor]');
        const first = items[0].getBoundingClientRect(), last = items[items.length-1].getBoundingClientRect();
        return {x:Math.floor(first.x)-6,y:Math.floor(first.y)-6,width:Math.ceil(first.width)+14,height:Math.ceil(last.bottom-first.y)+14};
      });
      const image = await wc.capturePage(rect);
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/note-colors-'+theme+'.png'),image.toPNG());
    }
    assert.equal(new Set(text).size,noteColors.length,theme+' needs distinct text colors');
    for (const [i,fg] of text.entries()) {
      const a = luminance(fg)+0.05, b = luminance(bg)+0.05;
      const ratio = Math.max(a,b)/Math.min(a,b);
      assert.ok(ratio>=4.5,theme+' '+noteColors[i]+' contrast '+ratio.toFixed(2));
    }
  }
}

async function lazyPages() {
  await waitFor(() => !!document.querySelector('.rail-main button'));
  const reads = [];
  ipcMain.on('records:sync', (_, action, value) => {
    if (action === 'pageBlocks') reads.push(value);
    if (action === 'load' || action === 'loadIndex') reads.push(action);
  });
  await wc.loadFile(path.join(outDir, 'index.html'));
  await waitFor(() => !!document.querySelector('.rail-main button'));
  assert.deepEqual(reads, ['loadIndex']);
  await openNotes();
  assert.deepEqual(reads, ['loadIndex','parent']);
  await click('[data-page-id="child"] .notion-page-link');
  await waitFor(() => document.querySelector('.bn-editor')?.textContent.includes('본문'));
  await click('[data-page-id="parent"] .notion-page-link');
  await waitFor(() => document.querySelector('.notion-title-input')?.value === '프로젝트');
  assert.deepEqual(reads, ['loadIndex','parent','child']);
}

async function finderSearch() {
  await waitFor(() => !!document.querySelector('.rail-main button'));
  const reads = [];
  ipcMain.on('records:sync', (_, action) => {
    if (['pageText','pageBlocks','load'].includes(action)) reads.push(action);
  });
  await wc.loadFile(path.join(outDir,'index.html'));
  await click('[title="Ctrl+Shift+F"]');
  const input = '.finder input';
  const count = n => waitFor(expected => document.querySelector('.finder > small')?.textContent === '검색 결과 '+expected+'개', n);
  await fill(input, '회의');
  await count(4);
  assert.deepEqual(await run(() => [...document.querySelectorAll('.finder .result span')].map(el => el.textContent)),
    ['주간 회의','회의 자료 준비','디자인 검토','회의록']);
  if (process.env.MOMENT_CAPTURE_FINDER === '1') {
    await require('./docs-screens.cjs').shot(wc,'search.jpg');
  }
  await fill(input, '본문');
  await count(0);
  await fill(input, '시안 완료');
  await count(1);
  await fill(input, 'Sample');
  await count(500);
  assert.ok(await run(() => document.querySelectorAll('.finder .result').length < 40));
  await run(() => {
    const results = document.querySelector('.finder-results');
    results.scrollTop = results.scrollHeight;
  });
  await waitFor(() => document.querySelector('.finder [aria-posinset="500"] span')?.textContent === 'Sample 499');
  await fill(input, 'Sample 1');
  await fill(input, 'Sample 499');
  await count(1);
  assert.equal(await run(() => document.querySelector('.finder .result span').textContent),'Sample 499');
  assert.deepEqual(reads,[]);
  await click('.finder .result');
  await waitFor(() => document.querySelector('.notion-title-input')?.value === 'Sample 499');
  assert.deepEqual(reads,['pageBlocks']);
  await click('[title="Ctrl+Shift+F"]');
  await waitFor(() => !!document.querySelector('.finder[open] input'));
  await run(() => {
    const field = document.querySelector('.finder input');
    field.focus();
    document.execCommand('insertText',false,'Sample');
    field.select();
    document.execCommand('insertText',false,'시안 완료');
    field.form.requestSubmit();
  });
  await waitFor(() => document.querySelector('.notion-title-input')?.value === '시안');
  assert.deepEqual(reads,['pageBlocks','pageBlocks']);
}

async function categoryVisibility(){
  const eye='.category-entry:nth-child(2) .category-visibility';
  const save='.category-dialog button[type=submit]';
  const todo='.sidebar .tabs button:last-child';
  await click('.rail-category:nth-child(2)');
  await click('.category-manage');
  await click(eye);
  await click('.category-dialog .secondary-button');
  assert.equal(await run(()=>document.querySelectorAll('.rail-category').length),3);
  await click('.category-manage');
  await click(eye);
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(320);
    const clip=await run(()=>{
      const r=document.querySelector('.category-dialog').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-visibility.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click(save);
  const hidden='.rail-category:nth-child(2)[data-hidden=true]';
  await waitFor(s=>!!document.querySelector(s) && !document.querySelector('.rail-category.selected'),hidden);
  await click(hidden);
  assert.ok(await run(s=>{
    const row=document.querySelector(s);
    return row.textContent==='업무' && !row.classList.contains('selected') && row.draggable &&
      [...row.children].every(el=>getComputedStyle(el).filter==='grayscale(1)');
  },hidden));
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.rail-categories').getBoundingClientRect();
      const top=document.querySelector('.category-manage').getBoundingClientRect().top;
      const bottom=document.querySelector('.rail-add').getBoundingClientRect().bottom;
      return {x:Math.floor(r.left),y:Math.floor(top),width:Math.ceil(r.width),height:Math.ceil(bottom-top+4)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-hidden-rail.png'),(await wc.capturePage(clip)).toPNG());
  }
  assert.ok(await run(()=>!document.querySelector('.task-list').textContent.includes('업무 미팅') && document.querySelector('.task-list').textContent.includes('운동')));
  for(const view of ['월간','작업주','주간']){
    await run(v=>[...document.querySelectorAll('.view-switch button')].find(b=>b.textContent===v).click(),view);
    await waitFor(()=>!document.querySelector('.calendar-panel').textContent.includes('업무 미팅'));
  }
  await click(todo);
  assert.ok(await run(()=>!document.querySelector('.todo-history,.task-row')));
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(s=>!!document.querySelector(s) && document.querySelectorAll('.rail-category').length===3,hidden);
  await click('.category-manage');
  assert.equal(await run(s=>document.querySelector(s).dataset.hidden,eye),'true');
  await click(eye);
  await click(save);
  await waitFor(()=>document.querySelector('.task-list').textContent.includes('업무 미팅'));
  assert.equal(await run(s=>document.querySelector(s)===null,hidden),true);
  await click(todo);
  await waitFor(()=>document.querySelector('.task-list').textContent.includes('견적서 작성'));
  await click('.todo-disclosure');
  assert.ok(await run(()=>document.querySelector('#completed-tasks').textContent.includes('자료 검토')));
}

async function categoryScroll() {
  await waitFor(()=>document.querySelectorAll('.rail-category').length===60);
  const controls = () => run(()=>['.category-manage','.rail-widget','.rail-settings'].map(selector=>{
    const r=document.querySelector(selector).getBoundingClientRect();
    return [r.top,r.bottom, r.top>=0 && r.bottom<=innerHeight];
  }));
  const before = await controls();
  assert.ok(before.every(row=>row[2]),JSON.stringify(before));
  const list = await run(()=>{
    const el=document.querySelector('.rail-categories');
    const r=el.getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),
      overflow:el.scrollHeight>el.clientHeight,bar:getComputedStyle(el).scrollbarWidth};
  });
  assert.ok(list.overflow);
  assert.equal(list.bar,'none');
  // Wait for the compositor to receive the scroll region before sending wheel input.
  await wc.capturePage();
  await run(()=>{
    const list=document.querySelector('.rail-categories');
    list.addEventListener('scrollend',()=>{list.dataset.wheelEnded='true';},{once:true});
  });
  wc.sendInputEvent({type:'mouseMove',x:list.x,y:list.y});
  wc.sendInputEvent({type:'mouseWheel',x:list.x,y:list.y,deltaX:0,deltaY:-280,canScroll:true});
  await waitFor(()=>document.querySelector('.rail-categories[data-wheel-ended="true"]')?.scrollTop>0);
  await run(()=>document.querySelector('.rail-add').focus());
  await waitFor(()=>{
    const list=document.querySelector('.rail-categories');
    return list.querySelector('.rail-add').getBoundingClientRect().bottom<=list.getBoundingClientRect().bottom+1;
  });
  assert.deepEqual(await controls(),before);
  await click('.rail-category:nth-child(60)');
  assert.equal(await run(()=>document.querySelector('.rail-category.selected').textContent),'업무 카테고리 60');
  await run(()=>document.querySelector('.rail-category').focus());
  await waitFor(()=>{
    const list=document.querySelector('.rail-categories');
    const first=list.querySelector('.rail-category');
    const bounds=list.getBoundingClientRect(), item=first.getBoundingClientRect();
    return document.activeElement===first && item.top>=bounds.top-1 && item.bottom<=bounds.bottom+1;
  });
}

async function resizeDays() {
  const view = name => run(v=>[...document.querySelectorAll('.view-switch button')].find(b=>b.textContent===v).click(),name);
  const span = (start,end) => waitFor((a,b)=>{
    const bar = document.querySelector('.all-day-event');
    return bar?.style.gridColumnStart===String(a) && bar.style.gridColumnEnd===String(b);
  },start,end);
  async function drag(edge,selector,index,cancel=false) {
    const [from,to] = await run((edge,selector,index)=>{
      const point = el=>{
        const r = el.getBoundingClientRect();
        return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};
      };
      return [point(document.querySelector(edge ? '[data-edge="'+edge+'"]' : '.all-day-event')),
        point(document.querySelectorAll(selector)[index])];
    },edge,selector,index);
    wc.sendInputEvent({type:'mouseMove',...from});
    wc.sendInputEvent({type:'mouseDown',...from,button:'left',clickCount:1});
    wc.sendInputEvent({type:'mouseMove',...to,modifiers:['leftbuttondown']});
    if (selector==='.today-button') await waitFor(()=>document.querySelector('[data-resizing-days]') && !document.querySelector('.all-day-preview'));
    else await waitFor(()=>!!document.querySelector('.all-day-preview'));
    if (process.env.MOMENT_CAPTURE_ALL_DAY==='1' && edge==='end' && index===5) {
      await delay(250);
      const rect = await run(()=>{
        const header = document.querySelector('.grid-header').getBoundingClientRect();
        const row = document.querySelector('.all-day').getBoundingClientRect();
        return {x:Math.ceil(header.x),y:Math.ceil(header.y),width:Math.floor(row.width),
          height:Math.ceil(row.bottom-header.top)};
      });
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/all-day-resize.png'),(await wc.capturePage(rect)).toPNG());
    }
    if (cancel) await run(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})));
    wc.sendInputEvent({type:'mouseUp',...to,button:'left',clickCount:1});
    await waitFor(()=>!document.querySelector('.all-day-preview,[data-resizing-days]'));
    assert.equal(await run(()=>!!document.querySelector('.task-dialog')),false);
  }
  const columns = '[data-all-day-drop]';
  await span(4,5);
  const arrow = (edge,key) => run((e,k)=>{
    const button = document.querySelector('[data-edge="'+e+'"]');
    button.focus();
    button.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
  },edge,key);
  await arrow('start','ArrowLeft');
  await span(3,5);
  await arrow('end','ArrowRight');
  await span(3,6);
  await arrow('start','ArrowRight');
  await span(4,6);
  await arrow('end','ArrowLeft');
  await span(4,5);
  await click('.all-day-event .calendar-check');
  await waitFor(()=>!!document.querySelector('.all-day-event.done'));
  const scroll = await run(()=>document.querySelector('.calendar-scroll').scrollTop);
  await drag('end',columns,5);
  await span(4,7);
  await drag('start',columns,1);
  await span(2,7);
  await drag('start',columns,3,true);
  await span(2,7);
  await drag('end','.today-button',0);
  await span(2,7);
  assert.equal(await run(()=>document.querySelector('.calendar-scroll').scrollTop),scroll);
  await drag('end',columns,0);
  await span(2,3);
  await drag('end',columns,3);
  await span(2,5);
  await drag(null,columns,3);
  await span(3,6);
  await view('작업주');
  if (new Date().getDay()===0) await click('[aria-label="다음 기간"]');
  await span(2,5);
  await drag('start',columns,0);
  await span(1,5);
  await view('월간');
  await waitFor(()=>!!document.querySelector('.month-all-day-bars .all-day-event'));
  const week = await run(()=>[...document.querySelectorAll('.month-all-day-bars')].findIndex(el=>el.querySelector('.all-day-event')));
  const forward = week<5;
  await drag(forward?'end':'start','[data-month-date]',forward ? week*7+9 : week*7-2);
  const split = ()=>document.querySelectorAll('.month-all-day-bars .all-day-event').length===2 &&
    document.querySelectorAll('.all-day-resize').length===2 &&
    document.querySelector('.all-day-event:first-of-type .all-day-resize')?.dataset.edge==='start';
  await waitFor(split);
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(()=>!!document.querySelector('.view-switch'));
  await view('월간');
  await waitFor(split);
  assert.equal(await run(()=>document.querySelectorAll('.all-day-event.done').length),2);
  await view('1일');
  await waitFor(()=>!!document.querySelector('.all-day'));
  assert.equal(await run(()=>document.querySelectorAll('.all-day-resize').length),0);
}

if (scenario==='checklist') {
  pages[0].blocks = ['주간 회의 준비','디자인 검토','자료 공유','결과 보고','예산 확인',''].map((text,i)=>({
    id:'check'+i,type:'checkListItem',props:{checked:i===4},children:[],
    content:text ? [{type:'text',text,styles:{}}] : [],
  }));
}

async function transferChecks() {
  const first='.checklist-action[data-check="check0"]';
  const send='.checklist-dialog .primary-button';
  const options='.transfer-options input';
  const count = n=>waitFor(size=>document.querySelectorAll('.checklist-links button').length===size,n);
  assert.equal(await run(()=>document.querySelectorAll('.checklist-transfer').length),1);
  await waitFor(s=>!!document.querySelector(s),first);
  assert.equal(await run(s=>getComputedStyle(document.querySelector(s)).opacity,first),'0');
  await run(()=>{
    const text=document.querySelector('[data-id="check5"].bn-block .bn-inline-content');
    text.focus();
    const range=document.createRange();
    range.selectNodeContents(text);
    range.collapse(true);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    document.execCommand('insertText',false,'임시 항목');
  });
  await waitFor(()=>!!document.querySelector('.checklist-action[data-check="check5"]:not([hidden])'));
  await click('.notion-history button:first-child');
  await waitFor(()=>document.querySelectorAll('.checklist-action:not([hidden])').length===4);
  assert.equal(await run(()=>document.querySelectorAll('.checklist-action:not([hidden])').length),4);
  const point = await run(s=>{
    const rect=document.querySelector(s).parentElement.getBoundingClientRect();
    return {x:Math.round(rect.left+60),y:Math.round(rect.top+12)};
  },first);
  wc.sendInputEvent({type:'mouseMove',...point});
  await waitFor(s=>getComputedStyle(document.querySelector(s)).opacity==='1',first);
  const at = await run(s=>{
    const r=document.querySelector(s).getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};
  },first);
  wc.sendInputEvent({type:'mouseMove',...at});
  wc.sendInputEvent({type:'mouseDown',...at,button:'left',clickCount:1});
  wc.sendInputEvent({type:'mouseUp',...at,button:'left',clickCount:1});
  await count(1);
  await waitFor(s=>document.querySelector(s)?.dataset.linked==='true',first);
  await click('.checklist-transfer');
  assert.equal(await run(()=>document.querySelectorAll('.transfer-items label').length),3);
  assert.ok(await run(s=>document.querySelector(s).disabled,send));
  await click('.transfer-items input');
  await click('.checklist-dialog footer button:first-child');
  await count(1);
  await click('.checklist-transfer');
  await click(options);
  await click('.transfer-options label:last-child input');
  await click('.transfer-items label:nth-child(3) input');
  await click('.transfer-items label:last-child input');
  await click('.transfer-options label:last-child input');
  await click('.transfer-options label:last-child input');
  assert.ok(await run(()=>!document.querySelector('.transfer-items label:last-child input').checked));
  assert.equal(await run(s=>document.querySelector(s).textContent,send),'2개 TODO로 보내기');
  if (process.env.MOMENT_CAPTURE_CHECKLIST==='1') {
    await delay(300);
    const rect = await run(()=>{
      const r=document.querySelector('.checklist-dialog').getBoundingClientRect();
      return {x:Math.floor(r.x)-18,y:Math.floor(r.y)-18,width:Math.ceil(r.width)+36,height:Math.ceil(r.height)+36};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/checklist-transfer.png'),(await wc.capturePage(rect)).toPNG());
  }
  await click(send);
  await count(3);
  await click('.checklist-transfer');
  await click('.transfer-options label:last-child input');
  await click(options);
  await click(send);
  await count(5);
  assert.equal(await run(()=>document.querySelectorAll('.checklist-transfer').length),0);
  await click('.bn-block[data-id="check0"] input[type=checkbox]');
  await waitFor(()=>document.querySelector('.checklist-links button')?.textContent.includes('✓'));
  await wc.loadFile(path.join(outDir,'index.html'));
  await openNotes();
  await count(5);
  await waitFor(()=>document.querySelectorAll('.checklist-action[data-linked="true"]').length===5);
  assert.equal(await run(()=>document.querySelectorAll('.bn-editor input:checked').length),2);
  await click(first);
  await waitFor(()=>!!document.querySelector('.task-dialog'));
  await count(5);
}

async function movePages() {
  const row = id => '[data-page-id="' + id + '"] > .notion-tree-row';
  const point = (selector, ratio) => run((s,r) => {
    const rect = document.querySelector(s).getBoundingClientRect();
    return {x:Math.round(rect.left+rect.width/2), y:Math.round(rect.top+rect.height*r)};
  },selector,ratio);
  async function drag(id, selector, ratio, cancel=false) {
    const from = await point(row(id)+' .notion-page-link',0.5);
    const to = await point(selector,ratio);
    wc.sendInputEvent({type:'mouseMove',...from});
    wc.sendInputEvent({type:'mouseDown',...from,button:'left',clickCount:1});
    wc.sendInputEvent({type:'mouseMove',...to,modifiers:['leftbuttondown']});
    await waitFor(() => !!document.querySelector('[data-moving]'));
    if (process.env.MOMENT_CAPTURE_PAGE_MOVE==='1' && cancel==='escape') {
      await waitFor(()=>document.querySelector('[data-page-id="board"]')?.dataset.insert==='before');
      await delay(200);
      const rect = await run(()=>{
        const sidebar = document.querySelector('.notion-sidebar').getBoundingClientRect();
        const bottom = document.querySelector('.notion-ordered-pages').getBoundingClientRect().bottom;
        return {x:Math.floor(sidebar.x),y:Math.floor(sidebar.y),width:Math.ceil(sidebar.width),
          height:Math.ceil(bottom-sidebar.y)+12};
      });
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/notion-move.png'),(await wc.capturePage(rect)).toPNG());
    }
    if (cancel) await run(reason => window.dispatchEvent(reason==='blur'
      ? new Event('blur') : new KeyboardEvent('keydown',{key:'Escape'})),cancel);
    wc.sendInputEvent({type:'mouseUp',...to,button:'left',clickCount:1});
    await waitFor(() => !document.querySelector('[data-moving]'));
  }
  const order = (ids, parent=null) => waitFor((s,expected) =>
    [...document.querySelector(s).children].map(li=>li.dataset.pageId).join(',') === expected,
    (parent ? '[data-page-id="'+parent+'"]' : '.notion-ordered-pages')+' > ul',ids);
  await order('parent,board');
  await drag('child',row('board'),0.1,'escape');
  await drag('child',row('board'),0.5,'blur');
  await drag('child','.notion-title-input',0.5);
  await drag('child','[aria-label="즐겨찾기"] .notion-page-link',0.5);
  await order('child','parent');
  assert.ok(await run(()=>document.querySelector('.notion-history button:first-child').disabled));
  // Restart into lazy mode, then fail only the first read of the dragged document.
  await wc.loadFile(path.join(outDir,'index.html'));
  await openNotes();
  const [handler] = ipcMain.listeners('records:sync');
  let failed = false;
  function interruptRead(event,action,value) {
    if (action==='pageBlocks' && value==='child' && !failed) {
      failed = true;
      event.returnValue = {ok:false,error:'test read failure'};
    } else handler(event,action,value);
  }
  ipcMain.off('records:sync',handler);
  ipcMain.on('records:sync',interruptRead);
  try {
    await drag('child',row('board'),0.1);
    assert.ok(failed);
    await waitFor(()=>document.querySelector('.notion-notice')?.textContent.includes('이동'));
    assert.ok(await run(()=>document.querySelector('.notion-history button:first-child').disabled));
  } finally {
    ipcMain.off('records:sync',interruptRead);
    ipcMain.on('records:sync',handler);
  }
  await order('child','parent');
  await drag('child',row('board'),0.1);
  await order('parent,child,board');
  assert.ok(await run(()=>!document.querySelector('.notion-notice')));
  await click('.notion-history button:first-child');
  await order('child','parent');
  await click('.notion-history button:last-child');
  await order('parent,child,board');
  await drag('board',row('entry'),0.5);
  await order('entry','board');
  await click(row('board')+' .notion-expand');
  await waitFor(()=>!document.querySelector('[data-page-id="entry"]'));
  await drag('child',row('board'),0.5);
  await order('child,entry','board');
  await drag('child','.notion-ordered-pages h2',0.5);
  await order('child,parent,board');
  await drag('child','.notion-ordered-pages > ul',1.2);
  await order('parent,board,child');
  await drag('child',row('parent'),0.1);
  await order('child,parent,board');
  await drag('board',row('child'),0.5);
  await order('board','child');
  await order('entry','board');
  await drag('board',row('parent'),0.9);
  await order('child,parent,board');
  await drag('child',row('entry'),0.9);
  await order('entry,child','board');
  await wc.loadFile(path.join(outDir,'index.html'));
  await openNotes();
  await order('parent,board');
  await order('entry,child','board');
  await click(row('child')+' .notion-page-link');
  await waitFor(()=>document.querySelector('.bn-editor')?.innerText.includes('본문'));
  await drag('child',row('parent'),0.5);
  await order('child','parent');
  assert.ok(await run(()=>document.querySelector('[data-page-id="child"] [aria-current="page"]')
    && document.querySelector('.bn-editor').innerText.includes('본문')));
}

async function virtualSidebar() {
  const scroll = end => run(bottom => {
    const box = document.querySelector('.notion-page-groups');
    box.scrollTop = bottom ? box.scrollHeight : 0;
  }, end);
  await waitFor(() => !!document.querySelector('[data-page-id="parent"]'));
  assert.ok(await run(() => document.querySelectorAll('[data-page-id]').length < 80));
  await click('[data-page-id="parent"] .notion-expand');
  await waitFor(() => !document.querySelector('[data-page-id="child"]'));
  await click('[data-page-id="parent"] .notion-expand');
  await waitFor(() => !!document.querySelector('[data-page-id="child"]'));
  // Keep the only child mounted while its original branch scrolls out of view.
  const from = await run(() => {
    const r = document.querySelector('[data-page-id="child"] .notion-page-link').getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+15)};
  });
  wc.sendInputEvent({type:'mouseMove',...from});
  wc.sendInputEvent({type:'mouseDown',...from,button:'left',clickCount:1});
  wc.sendInputEvent({type:'mouseMove',...from,y:from.y+35,modifiers:['leftbuttondown']});
  await waitFor(() => !!document.querySelector('[data-page-id="child"][data-moving]'));
  await scroll(true);
  await waitFor(() => !!document.querySelector('[data-page-id="long499"]'));
  // Wait for Chromium to paint the new hit-test region before targeting a recycled row.
  await wc.capturePage();
  const to = await run(() => {
    const r = document.querySelector('[data-page-id="long495"]').getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+4)};
  });
  wc.sendInputEvent({type:'mouseMove',...to,modifiers:['leftbuttondown']});
  await waitFor(() => document.querySelector('[data-page-id="long495"]')?.dataset.insert === 'before');
  wc.sendInputEvent({type:'mouseUp',...to,button:'left',clickCount:1});
  await waitFor(() => document.querySelector('[data-page-id="long495"]')?.previousElementSibling?.dataset.pageId === 'child');
  await click('.notion-history button:first-child');
  await waitFor(() => !document.querySelector('[data-page-id="child"]'));
  assert.ok(await run(() => !document.querySelector('[data-page-id="parent"]')));
  await click('[data-page-id="long499"] .notion-page-link');
  await waitFor(() => document.querySelector('.notion-title-input')?.value === 'Sample 499');
  await run(() => document.querySelector('[data-page-id="long499"] .notion-page-link')
    .dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowUp', altKey:true, bubbles:true })));
  await waitFor(() => document.querySelector('[data-page-id="long499"]').nextElementSibling?.dataset.pageId === 'long498');
  await fill('.notion-search input', 'Sample');
  await waitFor(() => document.querySelector('[aria-label="페이지 검색 결과"] .notion-page-link')?.textContent === 'Sample 0');
  assert.ok(await run(() => document.querySelectorAll('[aria-label="페이지 검색 결과"] li').length < 80));
  await scroll(true);
  await waitFor(() => document.querySelector('[aria-label="페이지 검색 결과"] li:last-child')?.textContent === 'Sample 498');
  await fill('.notion-search input', '');
  await waitFor(() => !!document.querySelector('[data-page-id="parent"]'));
}

async function emoji() {
  assert.equal(await run(() => document.documentElement.dataset.theme), scenario);
  const icon = '.note-title-row button';
  await click(icon);
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  await run(() => [...document.querySelectorAll('.note-emoji-list button')].find(b => b.textContent === '💡').click());
  await waitFor(() => ['.note-title-row', '[aria-label="즐겨찾기"]', '[data-page-id="parent"]']
    .every(s => document.querySelector(s + ' .note-emoji')?.textContent === '💡'));
  await click('[data-page-id="child"] .note-icon-button');
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  await fill('.note-icon-picker input', '👩🏽‍💻');
  await click('.note-icon-picker form button');
  await waitFor(() => document.querySelector('.notion-document-link-open .note-emoji')?.textContent === '👩🏽‍💻');
  assert.equal(await run(() => document.querySelector('.notion-title-input').value), '프로젝트');

  await wc.loadFile(path.join(outDir, 'index.html'));
  await openNotes();
  await waitFor(() => document.querySelector('[data-page-id="child"] .note-emoji')?.textContent === '👩🏽‍💻');
  await click(icon);
  await waitFor(() => document.querySelector('.note-icon-picker')?.open);
  assert.ok(await run(() => {
    const rect = document.querySelector('.note-icon-picker').getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && rect.width <= innerWidth;
  }));
  await run(() => {
    const selected = document.querySelector('.note-emoji-list [aria-pressed=true]');
    selected.focus();
    selected.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  });
  await waitFor(() => document.activeElement.textContent === '🎯');
  await fill('.note-icon-picker input', 'ab');
  await waitFor(() => document.querySelector('.note-icon-picker input').getAttribute('aria-invalid') === 'true' &&
    document.querySelector('.note-icon-picker form button').disabled);
  await click('.note-icon-picker header button');
  const search = '.notion-sidebar input[type=search]';
  await fill(search, '프로젝트');
  await waitFor(() => document.querySelector('[aria-label="페이지 검색 결과"] .note-emoji')?.textContent === '💡');
  await click('.notion-sidebar .note-icon-button');
  await click('.note-icon-picker footer button');
  await waitFor(() => !!document.querySelector('.note-title-row svg') && !document.querySelector('.note-title-row .note-emoji'));
  await fill(search, '');
  await waitFor(() => !!document.querySelector('.notion-ordered-pages'));
  await run(() => document.querySelector('[data-page-id="parent"] .notion-page-link')
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true })));
  await waitFor(() => document.querySelector('.notion-ordered-pages li').dataset.pageId === 'board');
}

async function freshCallout() {
  async function enter() {
    wc.sendInputEvent({type:'keyDown',keyCode:'Enter'});
    wc.sendInputEvent({type:'keyUp',keyCode:'Enter'});
    await delay(140);
  }
  async function command(name, label) {
    await wc.insertText('/');
    await waitFor(()=>document.body.innerText.includes('하위 데이터베이스를 만들고'));
    await wc.insertText(name);
    await waitFor(text=>document.body.innerText.includes(text),label);
    await enter();
  }
  async function create(dot=false) {
    await click('.notion-create');
    await waitFor(()=>document.querySelector('.notion-title-input')?.value==='' &&
      document.querySelector('.bn-editor')?.innerText.trim()==='' && !document.querySelector('.node-workspaceCallout'));
    await run(()=>document.querySelector('.bn-editor').focus());
    if (dot) await wc.insertText('.');
    await command('콜아웃','강조 상자');
    await waitFor(()=>!!document.querySelector('.node-workspaceCallout'));
  }
  async function check(type,text) {
    const state = await run(()=>{
      const box=document.querySelector('.node-workspaceCallout')?.closest('.bn-block');
      // BlockNote can insert a non-content accessibility widget before a list item.
      const firstBlock=box?.querySelector(':scope > .bn-block-group > .bn-block-outer');
      const child=firstBlock?.querySelector('.bn-block-content');
      return {first:child?.dataset.contentType,content:child?.innerText,
        gap:child && child.getBoundingClientRect().top-box.getBoundingClientRect().top,
        body:document.querySelector('.bn-editor').innerText};
    });
    assert.equal(state.first,type,JSON.stringify(state));
    assert.equal(state.content,text,JSON.stringify(state));
    assert.ok(state.gap<22,JSON.stringify(state));
  }
  await create();
  for(const c of '### ') await wc.insertText(c);
  await wc.insertText('회의 안건');
  await check('heading','회의 안건');
  assert.equal(await run(()=>document.querySelector('.bn-editor [data-content-type="heading"]')?.dataset.level),'3');
  await create();
  await wc.insertText('.');
  await command('체크리스트','체크박스가 있는 목록');
  await wc.insertText('자료 검토');
  await check('checkListItem','자료 검토');
  await create();
  await run(()=>{
    const clipboardData=new DataTransfer();
    clipboardData.setData('text/html','<h2>첫 제목</h2><p>본문</p>');
    document.querySelector('.bn-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await check('heading','첫 제목');
  await wc.loadFile(path.join(outDir,'index.html'));
  await openNotes();
  await waitFor(()=>!!document.querySelector('.node-workspaceCallout'));
  await check('heading','첫 제목');
  const box = '.bn-block:has(> .node-workspaceCallout)';
  assert.ok(await run(s=>document.querySelector(s).textContent.includes('본문'),box));
  await create();
  await run(()=>{
    const clipboardData=new DataTransfer();
    clipboardData.setData('text/plain','첫 줄\n다음 줄');
    document.querySelector('.bn-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await waitFor(s=>document.querySelector(s)?.textContent.includes('다음 줄'),box);
  await check('paragraph','첫 줄\n다음 줄');
  await create();
  await wc.insertText('./데이터베이스');
  await enter();
  await waitFor(()=>!!document.querySelector('.notion-database'));
  await click('.notion-breadcrumb button');
  await waitFor(s=>!!document.querySelector(s+' .notion-document-link-open'),box);
  assert.equal(await run(s=>document.querySelector(s+' > .bn-block-group .bn-block-content').dataset.contentType,box),'workspacePage');
  assert.ok(await run(s=>!document.querySelector(s).textContent.includes('./'),box));
  await create(true);
  await wc.insertText('바로 입력');
  await check('paragraph','바로 입력');
  assert.equal(await run(()=>document.querySelector('.bn-editor').innerText.trim()),'바로 입력');
}

if (scenario==='callout') {
  pages[0].blocks = [{id:'box',type:'workspaceCallout',props:{},children:[],
    content:[{type:'text',text:'회의 준비',styles:{}}]},
    {id:'move-me',type:'quote',props:{},children:[],content:[{type:'text',text:'회의 전날까지 준비해 주세요.',styles:{}}]}];
}

async function calloutBlocks() {
  const box = '.bn-block[data-id="box"]';
  const inside = type=>box+' > .bn-block-group [data-content-type="'+type+'"]';
  async function focusBox() {
    await waitFor(s=>!!document.querySelector(s+' .notion-document-callout .bn-inline-content'),box);
    await run(s=>{
      const line = document.querySelector(s+' .notion-document-callout .bn-inline-content');
      document.querySelector('.bn-editor').focus();
      const range = document.createRange();
      range.selectNodeContents(line);
      range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    },box);
    await delay(100);
  }
  async function command(name,description) {
    await focusBox();
    await wc.insertText('/');
    await waitFor(()=>document.body.innerText.includes('하위 데이터베이스를 만들고'));
    await wc.insertText(name);
    await waitFor(text=>document.body.innerText.includes(text),description);
    wc.sendInputEvent({type:'keyDown',keyCode:'Enter'});
    wc.sendInputEvent({type:'keyUp',keyCode:'Enter'});
    await delay(220);
  }
  await command('체크리스트','체크박스가 있는 목록');
  assert.ok(await run(s=>!!document.querySelector(s),inside('checkListItem')),'checklist must stay inside the callout');
  await wc.insertText('자료 검토');
  await command('표','간단한 표를 추가');
  await waitFor(s=>!!document.querySelector(s),inside('table'));
  for (const [index,value] of ['항목','담당','기한','발표 자료','기획팀','금요일'].entries()) {
    await run(i=>{
      const cell = document.querySelectorAll('.bn-editor table td, .bn-editor table th')[i];
      const range = document.createRange();
      range.selectNodeContents(cell.querySelector('p') || cell);
      range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    },index);
    await delay(50);
    await wc.insertText(value);
  }
  await focusBox();
  await run(()=>{
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html','<h2>점검 항목</h2><ul><li>회의실 예약</li><li>참석자 확인</li></ul>');
    document.querySelector('.bn-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await waitFor(s=>document.querySelector(s)?.textContent.includes('회의실 예약'),inside('bulletListItem'));
  await focusBox();
  await run(()=>{
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain','준비물 확인\n발표 순서 공유');
    document.querySelector('.bn-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}));
  });
  await delay(180);
  assert.ok(await run(s=>document.querySelector(s).textContent.includes('발표 순서 공유'),box),'second pasted line belongs in the callout');
  const point = await run(()=>{
    const r = document.querySelector('.bn-block[data-id="move-me"]').getBoundingClientRect();
    return {x:Math.round(r.left+15),y:Math.round(r.top+r.height/2)};
  });
  wc.sendInputEvent({type:'mouseMove',...point});
  await waitFor(()=>!!document.querySelector('[data-test="dragHandle"]'));
  await run(()=>{
    const handle = document.querySelector('[data-test="dragHandle"]');
    const dataTransfer = new DataTransfer();
    const fire = (el,type,x,y)=>el.dispatchEvent(new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true,clientX:x,clientY:y}));
    const start = handle.getBoundingClientRect();
    fire(handle,'dragstart',start.left+3,start.top+3);
    const line = document.querySelector('.notion-document-callout .bn-inline-content');
    const r = line.getBoundingClientRect();
    fire(line,'drop',r.right-6,r.top+5);
    fire(handle,'dragend',r.right-6,r.top+5);
  });
  await delay(250);
  assert.equal(await run(s=>document.querySelectorAll(s+' .bn-block[data-id="move-me"]').length,box),1);

  await wc.loadFile(path.join(outDir,'index.html'));
  await openNotes();
  await waitFor(s=>!!document.querySelector(s),inside('table'));
  assert.ok(await run(s=>document.querySelector(s)?.textContent.includes('자료 검토'),inside('checkListItem')));
  assert.equal(await run(s=>document.querySelectorAll(s).length,inside('bulletListItem')),2);
  assert.ok(await run(s=>document.querySelector(s).textContent.includes('기획팀'),inside('table')));
  assert.equal(await run(()=>document.querySelector('.notion-document-callout').textContent),'회의 준비');
  assert.equal(await run(()=>document.querySelectorAll('.bn-block[data-id="move-me"]').length),1);
  if (process.env.MOMENT_CAPTURE_CALLOUT==='1') {
    await delay(400);
    const rect = await run(s=>{
      const r = document.querySelector(s).getBoundingClientRect();
      return {x:Math.floor(r.x)-12,y:Math.floor(r.y)-12,width:Math.ceil(r.width)+24,height:Math.ceil(r.height)+24};
    },box);
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/notion-callout.png'),(await wc.capturePage(rect)).toPNG());
  }
}

async function commands() {
  for (const parts of [['.', '/', '데이터베이스'], ['./데이터베이스'], ['/데이터베이스'], ['/db']]) {
    await click('.notion-create');
    await waitFor(() => document.querySelector('.notion-title-input')?.value === '' &&
      document.querySelector('.bn-editor')?.innerText.trim() === '');
    await run(() => document.querySelector('.bn-editor').focus());
    for (const part of parts) {
      await wc.insertText(part);
      if (part === '/') await waitFor(() => document.body.innerText.includes('하위 데이터베이스를 만들고'));
    }
    await waitFor(text => document.querySelector('.bn-editor').innerText.includes(text), parts.join(''));
    wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
    await waitFor(() => !!document.querySelector('.notion-database'));
    await click('.notion-breadcrumb button');
    await waitFor(() => document.querySelector('.notion-document-link-open')?.textContent.includes('새 데이터베이스'));
    assert.equal(await run(() => /[./]/.test(document.querySelector('.bn-editor').innerText)), false);
    await click('.notion-document-link-open');
    await waitFor(() => !!document.querySelector('.notion-database'));
  }
}

async function properties() {
  await click('[data-page-id="board"] .notion-page-link');
  await click('.property-trigger');
  await fill('.property-manager input', '담당자');
  await click('.property-manager button[type=submit]');
  const column = '.property-list [aria-label="상태 속성 삭제"]';
  await waitFor(() => !!document.querySelector('[aria-label="담당자 속성 삭제"]'));
  await click(column);
  await waitFor(() => document.querySelector('#notice-detail')?.innerText.includes('1개'));
  await captureNotice('property-delete');
  await click('.notice-cancel');
  assert.ok(await run(s => !!document.querySelector(s), column));
  await click(column);
  await click('.notice-accept');
  await waitFor(s => !document.querySelector(s), column);
  await click('.property-manager header button');
  await click('.notion-history button');
  await waitFor(s => !!document.querySelector(s), column);
  await waitFor(() => [...document.querySelectorAll('.notion-board-column')]
    .some(group => group.getAttribute('aria-label') === '완료' && group.textContent.includes('시안')));
}

async function outlineMenu(){
  await openNotes();
  await waitFor(()=>document.querySelector('.outline-toggle span')?.textContent==='5');
  await click('.notion-document-menu summary');
  await waitFor(()=>!!document.querySelector('.notion-move-label select'));
  if (process.env.MOMENT_CAPTURE_MENU_FIX==='1') {
    await delay(300);
    const clip=await run(()=>{
      const box=document.querySelector('.notion-document-menu .notion-menu-items').getBoundingClientRect();
      return {x:Math.floor(box.left)-110,y:Math.floor(box.top)-46,width:Math.ceil(box.width)+130,height:Math.ceil(box.height)+68};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/note-options.png'),(await wc.capturePage(clip)).toPNG());
  }
  const hit=await run(()=>{
    const menu=document.querySelector('.notion-document-menu .notion-menu-items');
    const a=menu.getBoundingClientRect(),b=document.querySelector('.outline-toggle').getBoundingClientRect();
    const x=(Math.max(a.left,b.left)+Math.min(a.right,b.right))/2;
    const y=(Math.max(a.top,b.top)+Math.min(a.bottom,b.bottom))/2;
    return [a.bottom>b.top && b.bottom>a.top && a.right>b.left && b.right>a.left,menu.contains(document.elementFromPoint(x,y))];
  });
  assert.deepEqual(hit,[true,true],'page options must receive clicks where the outline overlaps');
  await click('.notion-document-menu summary');
  await waitFor(()=>!document.querySelector('.notion-document-menu .notion-menu-items'));
  await run(()=>{
    const r=document.querySelector('.outline-toggle').getBoundingClientRect();
    document.elementFromPoint(r.left+r.width/2,r.top+r.height/2).click();
  });
  await waitFor(()=>document.querySelectorAll('.outline-menu nav button').length===5);
}

async function rightClickTask(selector) {
  await waitFor(s=>document.querySelector(s)?.checkVisibility(),selector);
  const at=await run(async s=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const r=document.querySelector(s).getBoundingClientRect();
    return {x:Math.round(r.left+20),y:Math.round(r.top+r.height/2)};
  },selector);
  for(const type of ['mouseDown','mouseUp']) wc.sendInputEvent({type,...at,button:'right',clickCount:1});
  await waitFor(()=>!!document.querySelector('.task-context'));
}

async function taskMenu(){
  const edit='.task-context button:first-child', remove='.task-context button:last-child';
  const today='.task-row:has([aria-label^="프로젝트 회의"]) .task-content';
  const daily='.task-row:has([aria-label^="아침 회의"]) .task-content';
  const undo='.moment-toast button:first-child';
  await rightClickTask(today);
  wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});
  wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  await waitFor(()=>!document.querySelector('.task-context'));
  await rightClickTask(today);
  await click(edit);
  assert.equal(await run(()=>document.querySelector('.task-title-input').value),'프로젝트 회의');
  assert.equal(await run(()=>!!document.querySelector('.task-dialog input[type=url],.task-dialog a[href]')),false);
  await fill('.task-title-input','프로젝트 회의 수정');
  await click('.task-dialog [type=submit]');
  await waitFor(()=>document.querySelector('.sidebar').textContent.includes('프로젝트 회의 수정'));
  await waitFor(key=>JSON.parse(new Map(window.momentRecords.loadIndex().rows).get(JSON.stringify([key,'today']))).title==='프로젝트 회의 수정',STORAGE_KEYS.events);
  assert.equal(await run(key=>JSON.parse(new Map(window.momentRecords.loadIndex().rows).get(JSON.stringify([key,'today']))).link,STORAGE_KEYS.events),'https://example.test/legacy');
  await rightClickTask(today);
  await click(remove);
  await click('.notice-cancel');
  await rightClickTask(today);
  await click(remove);
  await click('.notice-accept');
  await waitFor(s=>!document.querySelector(s),today);
  await click(undo);
  for(const scope of [edit,remove]){
    await rightClickTask(daily);
    await click(remove);
    await waitFor(()=>document.querySelector('.task-context')?.textContent.includes('전체 반복 일정'));
    await click(scope);
    await click('.notice-accept');
    await waitFor(s=>!document.querySelector(s),daily);
    const rows=await run(k=>new Map(window.momentRecords.loadIndex().rows).has(JSON.stringify([k,'daily'])),STORAGE_KEYS.events);
    assert.equal(rows,scope===edit);
    await click(undo);
    await waitFor(s=>!!document.querySelector(s),daily);
  }
  await click('.sidebar .tabs button:last-child');
  await rightClickTask('.task-list .task-content');
  if(process.env.MOMENT_CAPTURE_TASK_MENU==='1'){
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.sidebar').getBoundingClientRect();
      const bottom=document.querySelector('.task-context').getBoundingClientRect().bottom;
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.floor(r.width),height:Math.ceil(bottom-r.top+20)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/task-menu.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click(edit);
  await fill('.task-title-input','수정한 보고서');
  await click('.task-dialog [type=submit]');
  await waitFor(()=>document.querySelector('.task-list').textContent.includes('수정한 보고서'));
  await click('.todo-disclosure');
  await rightClickTask('#completed-tasks .task-content');
  assert.ok(await run(()=>document.querySelector('.task-context').getBoundingClientRect().bottom<=innerHeight));
  await click(remove);
  await click('.notice-accept');
  await waitFor(()=>!document.querySelector('.todo-history'));
  await click(undo);
  await click('.todo-disclosure');
  await waitFor(()=>document.querySelector('#completed-tasks').textContent.includes('회의 자료 준비'));
  await rightClickTask('.task-list .task-content');
  await click(remove);
  await click('.notice-accept');
  await waitFor(()=>!document.querySelector('.task-list .task-row'));
  await waitFor(()=>!!document.querySelector('.moment-toast button'));
  await delay(2000);
  await rightClickTask('#completed-tasks .task-content');
  await click(remove);
  await click('.notice-accept');
  await waitFor(()=>!document.querySelector('.todo-history'));
  await delay(3400);
  assert.ok(await run(()=>!!document.querySelector('.moment-toast button')), 'latest deletion has its own undo window');
  await waitFor(()=>!document.querySelector('.moment-toast'));
  assert.equal(await run(()=>document.querySelectorAll('.sidebar .task-row,.todo-history').length),0);
}

async function todoHistory(){
  const tab='.sidebar .tabs button:last-child';
  const toggle='.todo-disclosure';
  const active='.task-list .check-box';
  await click(tab);
  await waitFor(()=>document.querySelector('.todo-total')?.textContent==='5004');
  assert.equal(await run(()=>document.querySelectorAll('.task-row').length),3);
  await run(async selector=>{
    const media=window.matchMedia.bind(window);
    window.matchMedia=query=>query.includes('prefers-reduced-motion')?{matches:false}:media(query);
    const checkbox=document.querySelector(selector);
    checkbox.click();
    await Promise.resolve();
    if (!checkbox.closest('.todo-leaving')) throw Error('Missing exit state');
    checkbox.click();
  },active);
  await delay(350);
  assert.equal(await run(()=>document.querySelector('.todo-total').textContent),'5004');
  await click(active);
  await click('.task-list .task-row:not(.done) .check-box');
  await waitFor(()=>document.querySelector('.todo-total')?.textContent==='5006');
  assert.equal(await run(()=>document.querySelectorAll('.task-list .task-row').length),1);
  await click(toggle);
  await waitFor(()=>document.querySelectorAll('#completed-tasks .task-row').length===9);
  await run(()=>{const el=document.querySelector('#completed-tasks');el.scrollTop=el.scrollHeight;});
  await waitFor(()=>document.querySelector('#completed-tasks')?.textContent.includes('Task 4999'));
  await click('#completed-tasks .check-box[aria-label^="Task 4999"]');
  await waitFor(()=>document.querySelector('.task-list').textContent.includes('Task 4999'));
  await click('.sidebar-heading button');
  await fill('.sidebar .search-input','주간 보고서');
  await waitFor(()=>document.querySelector('.todo-total')?.textContent==='1');
  await click('#completed-tasks .check-box');
  await waitFor(()=>!document.querySelector('.todo-disclosure') && document.querySelector('.task-list').textContent.includes('주간 보고서'));
  await click('.sidebar-heading button');
  await click(toggle);
  await wc.loadFile(path.join(outDir,'index.html'));
  await click(tab);
  await waitFor(()=>document.querySelector('.todo-total')?.textContent==='5004');
  assert.equal(await run(()=>document.querySelector('#completed-tasks')===null),true);
  await run(()=>{
    const media=window.matchMedia.bind(window);
    window.matchMedia=query=>query.includes('prefers-reduced-motion')?{matches:true}:media(query);
  });
  await click('.task-list .check-box[aria-label^="Task 4999"]');
  assert.ok(await run(()=>!document.querySelector('.todo-leaving') && document.querySelector('.todo-total').textContent==='5005'));
  await click(toggle);
  if(process.env.MOMENT_CAPTURE_TODO==='1'){
    await delay(350);
    const clip=await run(()=>{
      const r=document.querySelector('.sidebar').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.floor(r.width),height:Math.floor(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/todo-history.png'),(await wc.capturePage(clip)).toPNG());
  }
}

async function categoryBenchmark(){
  const n=Number(process.env.BENCH_SIZE), count=Number(process.env.BENCH_RULES);
  await click('.rail-settings');
  await click('#settings-tab-rules');
  await waitFor(()=>!!document.querySelector('.rule-apply'));
  const times=await run(async (keys,n)=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    async function measure(selector){
      const start=performance.now();
      document.querySelector(selector).click();
      await frame();
      return Math.round(performance.now()-start);
    }
    const hits=()=>Number(document.querySelector('.rule-preview b')?.textContent);
    await frame();
    const preview=await measure('.rule-apply'), defaults=hits();
    const toggle=await measure('.rule-include'), total=hits();
    const apply=await measure('.rule-modal .primary-button');
    if(document.querySelector('.rule-preview') || defaults!==n*0.4 || total!==n*0.6) throw Error(JSON.stringify({defaults,total,n}));
    const rows=new Map(window.momentRecords.loadIndex().rows);
    for(let i=0;i<n;i++){
      const e=JSON.parse(rows.get(JSON.stringify([keys.events,'e'+i])));
      if(e.done!==(i%7===0)||e.color!==([0,1,3].includes(i%5)?'work':'violet')||(i%5===4&&e.categorySource!=='manual'))throw Error('event '+i);
    }
    return {preview,toggle,apply};
  },STORAGE_KEYS,n);
  assert.equal(await run(()=>document.querySelectorAll('.rule-row').length),count);
  console.log('BENCH '+JSON.stringify(times));
}

function seedRuleOffer(keys,scenario){
  const categories=['violet','work','team'].map(id=>({id,name:id,color:'#6090af'}));
  const rule={id:'first',name:'회의',categoryId:'work',enabled:scenario!=='offer-inactive',
    field:'title',targets:['local','todo'],operator:'contains',matchMode:'any',
    keywords:['회의'],excludeKeywords:[],caseSensitive:false};
  const manual=['violet','team'].map(color=>({id:color,title:'회의',date:null,color,categorySource:'manual'}));
  const events=scenario==='offer-empty'?[]:scenario==='offer-manual'?manual:[
    ...manual,{id:'task',title:'회의',date:null,color:'violet',done:true},
    {id:'series',title:'교육',date:'2026-12-01',allDay:true,color:'violet',recurrence:{unit:'day',interval:1}},
  ];
  for(const [key,value] of [[keys.categories,categories],[keys.rules,[rule]],[keys.events,events],
    [keys.rulesEnabled,scenario==='offer-batch']]) localStorage.setItem(key,JSON.stringify(value));
}

async function ruleOfferScenario(scenario){
  const snapshot=()=>run(keys=>{
    const rows=new Map(window.momentRecords.loadIndex().rows);
    const get=(...parts)=>JSON.parse(rows.get(JSON.stringify(parts))||'[]');
    const load=key=>get(key).map(id=>get(key,id));
    return {rules:load(keys.rules),events:load(keys.events)};
  },STORAGE_KEYS);
  const noOffer=async()=>{
    await run(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await run(()=>!!document.querySelector('#notice-host,.rule-preview')),false);
  };
  const saveRule=async(name,word)=>{
    await fill('.rule-form input[required]',name);
    await fill('.rule-form input[placeholder]',word);
    await click('.rule-form [type=submit]');
    await waitFor(()=>!document.querySelector('.rule-form'));
  };
  const reload=async()=>{
    await wc.loadFile(path.join(outDir,'index.html'));
    await waitFor(()=>!!document.querySelector('.rail-settings'));
  };
  const master='.rule-settings .rule-line [role=switch]';
  await waitFor(()=>!!document.querySelector('.rail-settings'));
  const original=await snapshot();
  if(scenario==='offer-manager'){
    const toggle='.category-auto [role=switch]';
    const save='.category-dialog button[type=submit]';
    const checked=selector=>run(sel=>document.querySelector(sel).getAttribute('aria-checked'),selector);
    await click('.category-manage');
    assert.equal(await checked(toggle),'false');
    await click(toggle);
    await noOffer();
    await click('.category-dialog .secondary-button');
    await click('.category-manage');
    assert.equal(await checked(toggle),'false');
    await click(toggle);
    await click(save);
    await click('.notice-heading button');
    await noOffer();
    await reload();
    await click('.rail-settings');
    await click('#settings-tab-rules');
    assert.equal(await checked(master),'true');
    await reload();
    await click('.category-manage');
    assert.equal(await checked(toggle),'true');
    await click(toggle);
    await click(save);
    await noOffer();
    await reload();
    await click('.rail-settings');
    await click('#settings-tab-rules');
    assert.equal(await checked(master),'false');
    assert.deepEqual(await snapshot(),original);
    return;
  }
  if(scenario==='offer-batch'){
    await click('.category-manage');
    const add='.category-entry:last-child .rule-add';
    const save='.category-dialog button[type=submit]';
    await click(add);
    await saveRule('취소할 규칙','회의');
    await click('.category-dialog .secondary-button');
    await noOffer();
    assert.deepEqual(await snapshot(),original);
    await click('.category-manage');
    await click(add);
    await saveRule('교육 및 회의','교육, 회의');
    await click(add);
    await saveRule('교육 자료','교육');
    await noOffer();
    assert.deepEqual(await snapshot(),original);
    await click(save);
    await click('.notice-accept');
    await waitFor(()=>!!document.querySelector('.rule-preview'));
    assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.rule-preview b'),b=>b.textContent)),['1','1']);
    assert.deepEqual((await snapshot()).events,original.events);
    await click('.rule-preview .primary-button');
    await waitFor(()=>!document.querySelector('.rule-preview'));
    await noOffer();
    await reload();
    const saved=await snapshot();
    assert.equal(saved.rules.length,3);
    const byId=id=>saved.events.find(e=>e.id===id);
    for(const e of original.events.filter(e=>e.categorySource==='manual')) assert.deepEqual(byId(e.id),e);
    assert.equal(byId('task').categoryRuleId,'first');
    assert.equal(byId('task').done,true);
    assert.equal(byId('series').categoryRuleId,saved.rules[1].id);
    assert.equal(byId('series').color,'team');
    return;
  }
  await click('.rail-settings');
  await click('#settings-tab-rules');
  if(scenario==='offer-off'){
    await click('.rule-add');
    await saveRule('새 규칙','교육');
    await noOffer();
    await click(master);
    await click('.notice-heading button');
    await noOffer();
    await reload();
    await noOffer();
    const saved=await snapshot();
    assert.equal(saved.rules[1].name,'새 규칙');
    assert.deepEqual(saved.events,original.events);
    return;
  }
  await click(master);
  await noOffer();
  await click('.rule-info');
  await saveRule('변경한 규칙','회의');
  await noOffer();
  if(scenario==='offer-inactive'){
    await click('.rule-info');
    await saveRule('일치 없음','불일치');
    await noOffer();
    await click('.rule-row [role=switch]');
    await click('.notice-accept');
    await waitFor(()=>!!document.querySelector('.rule-preview'));
    assert.ok(await run(()=>document.querySelector('.rule-preview .primary-button').disabled));
    await click('.rule-preview footer .rule-action');
    await noOffer();
  }
  const saved=await snapshot();
  assert.deepEqual(saved.events,original.events);
  assert.equal(saved.rules[0].name,scenario==='offer-inactive'?'일치 없음':'변경한 규칙');
}

async function categoryRules(){
  async function offer(preview=false){
    await waitFor(()=>document.querySelector('#notice-title')?.textContent==='기존 일정에도 적용할까요?');
    await click(preview?'.notice-accept':'.notice-cancel');
    await waitFor(()=>!document.querySelector('#notice-host'));
    if (preview) await waitFor(()=>!!document.querySelector('.rule-preview'));
  }
  const read=()=>run(keys=>{
    const rows=new Map(window.momentRecords.loadIndex().rows);
    const get=(...parts)=>JSON.parse(rows.get(JSON.stringify(parts))||'[]');
    return {rules:get(keys.rules).map(id=>get(keys.rules,id)),events:get(keys.events).map(id=>get(keys.events,id))};
  },STORAGE_KEYS);
  const open=async()=>{await click('.rail-settings');await click('#settings-tab-rules');};
  await open();
  await click('.rule-settings .rule-line [role=switch]');
  await click('.rule-add');
  await fill('.rule-form input[required]','회의 자동 분류');
  await fill('.rule-form input[placeholder]','회의, 미팅, Meeting');
  const buttons=()=>run(()=>Array.from(document.querySelectorAll('.rule-target'),b=>[b.textContent.trim(),b.getAttribute('aria-pressed')]));
  assert.deepEqual(await buttons(),[['일정','true'],['TODO','true']]);
  await click('.rule-target');
  assert.deepEqual(await buttons(),[['일정','false'],['TODO','true']]);
  await click('.rule-target');
  assert.deepEqual(await run(()=>Array.from(document.querySelector('.rule-form fieldset + .rule-cols select').options,o=>o.text)),['제목','메모']);
  assert.match(await run(()=>document.querySelector('.rule-form input[placeholder]:not([required])').placeholder),/쉼표/);
  await fill('.rule-form input[placeholder]:not([required])','회의록, 취소');
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.rule-modal').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rule-editor.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click('.rule-form [type=submit]');
  await waitFor(()=>!!document.querySelector('.rule-row'));
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await waitFor(()=>!!document.querySelector('.notice-dialog'));
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.notice-dialog').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rule-offer.png'),(await wc.capturePage(clip)).toPNG());
  }
  await offer();
  assert.equal((await read()).events[0].color,'violet');
  assert.equal((await read()).rules[0].categoryId,'blue');
  assert.deepEqual((await read()).rules[0].excludeKeywords,['회의록','취소']);
  await click('.rule-tools button:nth-child(3)');
  assert.equal(await run(()=>!!document.querySelector('.rule-form .delete-button')),false);
  await fill('.rule-form input[required]','팀 일정');
  await fill('.rule-form input[placeholder]','워크숍, 세미나');
  await click('.rule-form [type=submit]');
  await waitFor(()=>document.querySelectorAll('.rule-row').length===2);
  await offer(true);
  assert.equal(await run(()=>document.querySelector('.rule-preview b').textContent),'1');
  await click('.rule-preview footer .rule-action');
  assert.equal((await read()).events[0].color,'violet');
  await click('.rule-row [role=switch]');
  assert.equal(await run(()=>!!document.querySelector('#notice-host')),false);
  await click('.rule-row [role=switch]');
  await offer();
  await click('.rule-tools button:nth-child(2)');
  assert.equal((await read()).rules[0].name,'팀 일정');
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(350);
    const clip=await run(()=>{
      const r=document.querySelector('.settings-dialog').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rules.png'),(await wc.capturePage(clip)).toPNG());
  }
  const dragRule=async (from,to,commit)=>{
    await run(index=>{
      const row=document.querySelectorAll('.rule-row')[index];
      row.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:new DataTransfer()}));
    },from);
    await waitFor(()=>!!document.querySelector('.rule-row.moving'));
    await run(index=>{
      const list=document.querySelector('.rule-list'),target=list.children[index];
      const y=list.getBoundingClientRect().top+target.offsetTop+target.offsetHeight*(index?0.8:0.2);
      list.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,clientY:y,dataTransfer:new DataTransfer()}));
    },to);
    await waitFor(index=>document.querySelector('.rule-drop-badge')?.textContent.endsWith(String(index+1)),to);
    await waitFor(index=>{
      const list=document.querySelector('.rule-list');
      return Math.abs(list.querySelector('.moving').getBoundingClientRect().top-list.getBoundingClientRect().top-list.children[index].offsetTop)<2;
    },to);
    if(!commit && process.env.MOMENT_CAPTURE_RULES==='1'){
      const clip=await run(()=>{
        const r=document.querySelector('.settings-dialog').getBoundingClientRect();
        return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
      });
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rule-order.png'),(await wc.capturePage(clip)).toPNG());
    }
    await run(save=>{
      const row=document.querySelector('.rule-row.moving');
      row.dispatchEvent(new DragEvent(save?'drop':'dragend',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer()}));
    },commit);
    await waitFor(()=>!document.querySelector('.rule-row.moving'));
  };
  await dragRule(0,1,false);
  assert.equal((await read()).rules[0].name,'팀 일정');
  await dragRule(0,1,true);
  assert.equal((await read()).rules[1].name,'팀 일정');
  await dragRule(1,0,true);
  assert.equal((await read()).rules[0].name,'팀 일정');
  assert.equal(await run(()=>!!document.querySelector('#notice-host')),false);
  await click('.rule-settings .rule-line [role=switch]');
  assert.equal(await run(()=>!!document.querySelector('#notice-host')),false);
  await click('.rule-settings .rule-line [role=switch]');
  await offer(true);
  await click('.rule-modal .primary-button');
  assert.equal((await read()).events[0].color,'blue');
  await click('.settings-heading button');
  for(const manual of [true,false]){
    await click('.new-event-button');
    await fill('.task-title-input',manual?'회의 수동':'MEETING');
    await click('.category-picker-trigger');
    await click('.category-menu-option:first-of-type');
    assert.equal(await run(()=>document.querySelector('.category-picker-label').textContent),'자동 분류');
    await click('.category-picker-trigger');
    assert.ok(await run(()=>{
      const auto=document.querySelector('.category-menu-option.selected[aria-selected=true]');
      const marks=[...document.querySelectorAll('.category-menu-option .category-mark')];
      return auto.querySelector('.category-auto-mark') && auto.querySelectorAll('svg').length===2 &&
        marks.length>1 && marks.every(m=>getComputedStyle(m).width==='18px' && getComputedStyle(m).height==='18px');
    }));
    if(manual) await click('.category-menu-option:nth-of-type(2)');
    else {
      if(process.env.MOMENT_CAPTURE_RULES==='1'){
        await delay(300);
        const clip=await run(()=>{
          const r=document.querySelector('.category-picker-trigger').getBoundingClientRect();
          const b=document.querySelector('.category-menu').getBoundingClientRect();
          return {x:Math.floor(r.left)-10,y:Math.floor(r.top)-6,width:Math.ceil(b.width)+20,height:Math.ceil(b.bottom-r.top)+16};
        });
        fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-auto-picker.png'),(await wc.capturePage(clip)).toPNG());
      }
      await click('.category-picker-trigger');
    }
    await click('.task-dialog button[type=submit]');
    await waitFor(()=>!document.querySelector('.task-dialog'));
  }
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(()=>!!document.querySelector('.rail-settings'));
  const values=await read();
  assert.equal(values.rules.length,2);
  assert.equal(values.events.find(e=>e.title==='MEETING').color,'blue');
  const pinned=values.events.find(e=>e.title==='회의 수동');
  assert.equal(pinned.color,'violet');
  assert.equal(pinned.categorySource,'manual');
  await open();
  await click('.rule-info');
  await fill('.rule-form input[placeholder]','회의, Meeting');
  await click('.rule-form [type=submit]');
  const previewState=()=>run(()=>({
    checked:document.querySelector('.rule-include').getAttribute('aria-checked'),
    disabled:document.querySelector('.rule-modal .primary-button').disabled,
    count:document.querySelector('.rule-preview .rule-line b')?.textContent??'0'
  }));
  const off={checked:'false',disabled:true,count:'0'};
  await offer(true);
  assert.deepEqual(await previewState(),off);
  await click('.rule-include');
  assert.deepEqual(await previewState(),{checked:'true',disabled:false,count:'2'});
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(320);
    const clip=await run(()=>{
      const r=document.querySelector('.rule-modal').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rule-preview.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click('.rule-include');
  assert.deepEqual(await previewState(),off);
  await click('.rule-include');
  await click('.rule-preview footer .rule-action');
  assert.deepEqual((await read()).events,values.events);
  await click('.rule-apply');
  assert.deepEqual(await previewState(),off);
  await click('.rule-include');
  await click('.rule-modal .primary-button');
  const reapplied=(await read()).events;
  assert.equal(reapplied.filter(e=>e.categoryRuleId===values.rules[0].id).length,2);
  assert.deepEqual(reapplied.find(e=>e.id===pinned.id),pinned);
  assert.equal(reapplied.find(e=>e.id==='rule-test').done,true);
  await click('.rule-apply');
  await click('.rule-include');
  assert.deepEqual(await previewState(),{...off,checked:'true'});
  await click('.rule-preview footer .rule-action');
  await click('.settings-heading button');
  await click('.category-manage');
  const linked='.category-entry:has(.category-rule-item)';
  await waitFor(()=>document.querySelectorAll('.category-rule-item').length===2);
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.category-rule-item strong'),x=>x.textContent)),['팀 일정','회의 자동 분류']);
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.category-dialog').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-linked-rules.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click('.category-rule-item');
  if(process.env.MOMENT_CAPTURE_RULES==='1'){
    await delay(300);
    const clip=await run(()=>{
      const r=document.querySelector('.rule-modal').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
    });
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/category-rule-edit.png'),(await wc.capturePage(clip)).toPNG());
  }
  await click('.rule-form .delete-button');
  await click('.notice-cancel');
  assert.equal(await run(()=>document.querySelector('.rule-form input[required]').value),'팀 일정');
  await click('.rule-form .delete-button');
  await click('.notice-accept');
  await waitFor(()=>document.querySelectorAll('.category-rule-item').length===1);
  await click('.category-dialog .secondary-button');
  assert.equal((await read()).rules.length,2);
  await click('.category-manage');
  await click('.category-rule-item');
  await fill('.rule-form input[required]','취소할 변경');
  await click('.rule-form [type=submit]');
  await click('.category-dialog .secondary-button');
  assert.equal((await read()).rules[0].name,'팀 일정');
  assert.equal(await run(()=>!!document.querySelector('#notice-host')),false);
  await click('.category-manage');
  await click(linked+' .rule-add');
  assert.equal(await run(()=>document.querySelector('.rule-form select:disabled')?.value),'blue');
  assert.equal(await run(()=>!!document.querySelector('.rule-form .delete-button')),false);
  await fill('.rule-form input[required]','QA 일정');
  await fill('.rule-form input[placeholder]','QA');
  await click('.rule-case');
  assert.equal(await run(()=>document.querySelector('.rule-case').getAttribute('aria-checked')),'true');
  await click('.rule-form [type=submit]');
  await waitFor(()=>document.querySelectorAll('.category-rule-item').length===3);
  assert.equal(await run(()=>!!document.querySelector('#notice-host')),false);
  assert.equal((await read()).rules.length,2);
  await click('.category-dialog button[type=submit]');
  await waitFor(()=>!document.querySelector('.category-dialog'));
  await offer(true);
  await click('.rule-preview footer .rule-action');
  const added=(await read()).rules[2];
  assert.equal(added.categoryId,'blue');
  assert.equal(added.caseSensitive,true);
  await click('.category-manage');
  await click('.category-rule-item');
  await click('.rule-form .delete-button');
  await click('.notice-accept');
  await waitFor(()=>document.querySelectorAll('.category-rule-item').length===2);
  assert.equal((await read()).rules.length,3);
  await click('.category-dialog button[type=submit]');
  await waitFor(()=>!document.querySelector('.category-dialog'));
  assert.deepEqual((await read()).rules.map(r=>r.name),['회의 자동 분류','QA 일정']);
  assert.equal((await read()).events.find(e=>e.id==='rule-test').color,'blue');
  await open();
  await click('.rule-info');
  await click('.rule-form .delete-button');
  await click('.notice-accept');
  await waitFor(()=>document.querySelectorAll('.rule-row').length===1);
  assert.deepEqual((await read()).rules.map(r=>r.name),['QA 일정']);
  await click('.settings-heading button');
  await click('.category-manage');
  await click('.category-delete:not([disabled])');
  await click('.category-add');
  await fill('.category-entry:last-child .category-name-input','교육');
  await click('.category-entry:last-child .rule-add');
  await fill('.rule-form input[required]','신규 교육');
  await fill('.rule-form input[placeholder]','교육');
  await click('.rule-form [type=submit]');
  await click('.category-dialog button[type=submit]');
  await waitFor(()=>!document.querySelector('.category-dialog'));
  await offer();
  assert.deepEqual((await read()).rules.map(r=>r.name),['신규 교육']);
  await click('.category-manage');
  await click('.category-entry:last-child .category-delete');
  await click('.category-dialog button[type=submit]');
  await waitFor(()=>!document.querySelector('.category-dialog'));
  assert.equal((await read()).rules.length,0);
  assert.ok((await read()).events.every(e=>e.color==='violet' && !e.categoryRuleId));
  await open();
  assert.equal(await run(()=>document.querySelectorAll('.rule-row').length),0);
}

async function languageMarkdown(){
  await openNotes();
  let text='# 회의 日本語 Meeting 🚀\n\n## Agenda\n\n안녕하세요 世界 $&\n\n- [x] 완료 Done\n- [ ] 未完了\n';
  for (const code of ['ko','en','ja','ko']) {
    await click('.rail-settings');
    await click('#settings-tab-language');
    await click('.language-settings [lang="'+code+'"]');
    await click('.settings-heading button');
    const count=await run(()=>document.querySelectorAll('.notion-page-link').length);
    await run(body=>{
      const files=new DataTransfer();
      files.items.add(new File([body],'테스트.md',{type:'text/markdown'}));
      const input=document.querySelector('input[accept*=".md"]');
      input.files=files.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    },text);
    await waitFor(n=>document.querySelectorAll('.notion-page-link').length>n &&
      document.querySelector('.notion-title-input')?.value==='회의 日本語 Meeting 🚀' &&
      document.querySelector('.bn-editor')?.innerText.includes('未完了'),count);
    const output=path.join(profile,code+'-'+count+'.md');
    const downloaded=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Markdown download timeout')),6000);
      wc.session.once('will-download',(_,item)=>{
        item.setSavePath(output);
        item.once('done',(_,state)=>{clearTimeout(timer);resolve(state);});
      });
    });
    await click('.notion-document-menu summary');
    await click('.notion-document-menu .notion-menu-items button:nth-child(3)');
    assert.equal(await downloaded,'completed');
    text=fs.readFileSync(output,'utf8');
    assert.ok(text.startsWith('# 회의 日本語 Meeting 🚀'),text);
    assert.match(text,/## Agenda/);
    assert.match(text,/안녕하세요 世界/);
    assert.match(text,/\[x\] 완료 Done/i);
    assert.match(text,/\[ \] 未完了/);
    assert.ok(text.includes('$&'),text);
  }
}

async function languageBackup() {
  const dir=path.join(profile,'attachments');
  const media=require('../../src/electron/library.cjs').library(dir);
  const file=name=>path.join(profile,name+'.moment');
  let source,dest,selected,stages=0;
  ipcMain.on('language:sync',(_,code)=>require('../../src/electron/language.js').setLanguage(code));
  ipcMain.handle('backup:export',async (_,text)=>dest?{count:await media.save(file(dest),JSON.parse(text))}:false);
  ipcMain.handle('backup:choose',async ()=>{
    if (!source) return null;
    selected=await media.inspect(file(source));
    return {text:selected.text,count:selected.files.length};
  });
  ipcMain.handle('backup:stage',async ()=>{await media.restore(file(source),selected.files); stages++;});
  ipcMain.handle('backup:cancel',()=>{selected=null;});
  ipcMain.handle('backup:reset-reminders',()=>{});
  const codes=['ko','en','ja'];
  const save='.data-actions button:first-child',load='.data-actions button:last-child';
  const idle=()=>waitFor(()=>document.querySelector('.data-actions button')?.disabled===false);
  const message=()=>run(()=>document.querySelector('.data-status')?.textContent||'');
  const language=async code=>{
    if(!await run(()=>!!document.querySelector('.settings-dialog'))) await click('.rail-settings');
    await click('#settings-tab-language');
    await click('.language-settings [lang="'+code+'"]');
    await waitFor(c=>document.documentElement.lang===c,code);
    await click('#settings-tab-backup');
  };
  const snapshot=()=>run(()=>window.momentRecords.load().sort(([a],[b])=>a.localeCompare(b)));
  const read=async name=>JSON.parse((await media.inspect(file(name))).text).data;
  const restore=async keep=>{
    await click(load);
    await click('.notice-accept');
    await waitFor(()=>!!document.querySelector('.notice-cancel') && !!document.querySelector('.notice-heading') && !document.querySelector('.notice-subject'));
    const loaded=new Promise(resolve=>wc.once('did-finish-load',resolve));
    await click(keep?'.notice-accept':'.notice-cancel');
    await loaded;
    await waitFor(()=>!!document.querySelector('.rail-settings'));
  };
  const k=STORAGE_KEYS;
  const saved={ko:'전체 백업을 저장했습니다. 첨부 파일 1개 포함',en:'Backup saved. Attachments: 1',ja:'バックアップを保存しました。添付ファイル：1件'};
  const stale=[],cancelled=[];
  for(const code of codes){
    await language(code);
    if (code!=='ja') assert.equal(await run(()=>document.title),'Moment');
    if (await message() && await message()!==saved[code]) stale.push([code,await message()]);
    dest=code;
    await click(save); await idle();
    assert.equal(await message(),saved[code]);
    const data=await read(code);
    assert.equal(data[k.language],code);
    const [event,todo,series]=JSON.parse(data[k.events]);
    assert.ok(event.done && todo.done && series.exceptions['2026-12-28'].done && series.exceptions['2027-01-04'].deleted);
    assert.equal(event.priority,'높음');
    assert.equal(event.pageId,'parent');
    assert.equal(todo.note,'{} $& 予定');
    assert.equal(JSON.parse(data[k.categories])[0].name,'개인 日本語');
    const notes=JSON.parse(data[k.notionPages]);
    assert.equal(notes.find(p=>p.id==='entry').values.status,'완료');
    assert.equal(notes.find(p=>p.id==='unopened').blocks[0].props.name,'문서 日本語.bin');
  }
  const before=await snapshot();
  dest=null;
  for (const code of codes) {
    await language(code);
    await click(save); await idle();
    if (await message()) cancelled.push([code,await message()]);
  }
  console.log('STATUS '+JSON.stringify({stale,cancelled}));
  assert.deepEqual(await snapshot(),before);
  source=null;
  await click(load); await idle();
  assert.deepEqual(await snapshot(),before);
  source='en';
  await click(load); await click('.notice-cancel'); await idle();
  assert.deepEqual(await snapshot(),before);
  await click(load); await click('.notice-accept'); await click('.notice-heading button'); await idle();
  assert.deepEqual(await snapshot(),before);
  await click(load); await click('.notice-accept');
  await waitFor(()=>document.querySelector('.notice-accept')?.textContent==='バックアップを保存');
  await click('.notice-accept'); await idle();
  assert.deepEqual(await snapshot(),before);
  const original=JSON.parse((await media.inspect(file('en'))).text);
  original.data[k.language]='fr';
  await media.save(file('invalid'),original);
  delete original.data[k.language];
  await media.save(file('legacy'),original);
  fs.writeFileSync(file('truncated'),fs.readFileSync(file('en')).subarray(0,25));
  for(source of ['invalid','truncated']){
    await click(load); await idle();
    assert.match(await message(),/読み込めません/);
    assert.deepEqual(await snapshot(),before);
  }
  const corrupted=fs.readFileSync(file('ja'));
  corrupted[corrupted.length-1]^=1;
  source='corrupt';
  fs.writeFileSync(file(source),corrupted);
  await click(load); await click('.notice-accept');
  await waitFor(()=>document.querySelector('.notice-cancel')?.textContent==='保存せずに続ける');
  await click('.notice-cancel'); await idle();
  assert.match(await message(),/読み込めません/);
  assert.deepEqual(await snapshot(),before);
  assert.equal(stages,0);
  const attachment=(await media.inspect(file('ja'))).files[0].name;
  fs.renameSync(path.join(dir,attachment),path.join(profile,'original.bin'));
  for(source of [...codes,'legacy']){
    for(const current of (source==='legacy'?['ja']:codes)){
      await click('.settings-heading button');
      await click('.sidebar .tabs button:last-child');
      await click('.todo-disclosure');
      await click('.task-row.done .check-box[aria-label^="TODO "]');
      await waitFor(()=>!!document.querySelector('.task-row:not(.done) .check-box[aria-label^="TODO "]'));
      await language(current);
      const todoKey=JSON.stringify([k.events,'task']);
      assert.equal(JSON.parse(new Map(await snapshot()).get(todoKey)).done,false);
      dest='safety';
      const expected=await read(source);
      const code=source==='legacy'?'ko':source;
      const keep=stages===1;
      await restore(keep);
      if(keep) {
        const safety=await read('safety');
        assert.equal(safety[k.language],current);
        assert.equal(JSON.parse(safety[k.events]).find(e=>e.id==='task').done,false);
      }
      assert.equal(await run(()=>document.documentElement.lang),code);
      assert.deepEqual(fs.readFileSync(path.join(dir,attachment)),fs.readFileSync(path.join(profile,'original.bin')));
      const rows=new Map(await snapshot());
      assert.equal(JSON.parse(rows.get(todoKey)).done,true);
      assert.equal(rows.get(JSON.stringify([k.language]))??null,expected[k.language]??null);
      await click('.rail-settings'); await click('#settings-tab-backup');
      dest='after';
      await click(save); await idle();
      const after=await read('after');
      for(const key of [k.categories,k.notionPages,k.events]) assert.deepEqual(JSON.parse(after[key]),JSON.parse(expected[key]),key);

    }
  }
  assert.equal(stages,10);
}

async function backupCompletion() {
  const media = require('../../src/electron/library.cjs').library(path.join(profile,'attachments'));
  const file = path.join(profile,'example.moment');
  ipcMain.handle('backup:export',async (_,text) => ({count:await media.save(file,JSON.parse(text))}));
  ipcMain.handle('backup:choose',async () => ({text:(await media.inspect(file)).text,count:0}));
  for(const name of ['stage','reset-reminders','cancel']) ipcMain.handle('backup:'+name,()=>{});
  const check = '.task-row .check-box';
  const todo = '.sidebar .tabs button:last-child';
  await click(check);
  await click(todo);
  await click(check);
  await click('.rail-settings');
  await click('#settings-tab-backup');
  await click('.data-settings .data-actions button:first-child');
  await waitFor(()=>document.querySelector('.data-status')?.textContent.includes('저장했습니다'));
  const snapshot = JSON.parse((await media.inspect(file)).text);
  assert.deepEqual(JSON.parse(snapshot.data[STORAGE_KEYS.events]).map(e=>e.done),[true,true]);
  await wc.loadFile(path.join(outDir,'index.html'));
  await click('.task-row.done .check-box');
  await click(todo);
  await click('.todo-disclosure');
  await click('.task-row.done .check-box');
  await click('.rail-settings');
  await click('#settings-tab-backup');
  async function requestRestore(capture = false) {
    await click('.data-settings .data-actions button:last-child');
    if (capture) await captureNotice('backup-replace');
    await click('.notice-accept');
    await waitFor(() => document.querySelector('.notice-cancel')?.textContent === '백업 없이 계속');
  }
  await requestRestore(true);
  await captureNotice('backup-keep');
  await click('.notice-heading button');
  await waitFor(() => !document.querySelector('.notice-dialog'));
  assert.ok(await run(() => !!document.querySelector('#settings-panel') && !document.querySelector('.task-row.done')));
  await requestRestore();
  const reload = new Promise(resolve=>wc.once('did-finish-load',resolve));
  await click('.notice-cancel');
  await reload;
  await waitFor(()=>!!document.querySelector('.task-row.done'));
  await click(todo);
  await click('.todo-disclosure');
  await waitFor(()=>!!document.querySelector('.task-row.done .check-box[aria-label="TODO 완료 취소"]'));
}

async function outlookScenario() {
  const settings = async () => {
    await click('.rail-settings');
    await click('#settings-tab-labs');
  };
  const close = () => click('.settings-dialog [aria-label="닫기"]');
  await settings();
  if (process.env.MOMENT_CAPTURE_APP==='1') await require('./docs-screens.cjs').shot(wc,'labs.jpg');
  assert.match(await run(()=>document.querySelector('#settings-panel').textContent),/31일/);
  await click('#settings-panel .data-actions button');
  await waitFor(()=>!!document.querySelector('.outlook-connected'));
  if (process.env.MOMENT_CAPTURE_APP==='1') await require('./docs-screens.cjs').shot(wc,'outlook.jpg');
  await run(()=>{
    const select=document.querySelector('#outlook-interval');
    select.value='0';
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await waitFor(()=>window.momentRecords.outlook().sync_interval===0);
  await close();
  assert.equal(await run(()=>[...document.querySelectorAll('.rail-category-name')].filter(el=>el.textContent==='미지정').length),1);
  await rightClickTask('.task-content');
  assert.equal(await run(()=>document.querySelector('.task-context .danger').disabled),true);
  await click('.task-context button:first-child');
  assert.equal(await run(()=>document.querySelector('.task-title-input').readOnly),true);
  assert.equal(await run(()=>!!document.querySelector('.task-dialog .delete-button,.task-dialog .schedule-toggle,.calendar-event .resize-handle')),false);
  assert.match(await run(()=>document.querySelector('.category-picker-trigger').textContent),/미지정/);
  await click('.category-picker-trigger');
  assert.equal(await run(()=>document.querySelectorAll('.category-menu-option').length),2);
  await click('.category-menu-option:last-child');
  await fill('.task-note-input','공통 메모');
  await click('.task-dialog .editor-checkbox');
  await click('.task-dialog .primary-button');
  await waitFor(()=>window.momentRecords.outlook().events[0].note==='공통 메모');
  assert.equal(await run(()=>window.momentRecords.outlook().events[0].color),'blue');
  await settings();
  await click('#settings-panel .data-actions button');
  await waitFor(()=>window.momentRecords.outlook().events[0].title==='변경된 회의');
  assert.equal(await run(()=>window.momentRecords.outlook().events[0].note),'공통 메모');
  await click('#settings-tab-backup');
  await waitFor(()=>document.querySelector('#settings-panel').textContent.includes('백업되지 않으며'));
  await click('#settings-tab-labs');
  await click('#settings-panel .data-actions button:last-child');
  await captureNotice('outlook-disconnect');
  await click('.notice-cancel');
  assert.equal(await run(()=>window.momentRecords.outlook().connected),true);
  await click('#settings-panel .data-actions button:last-child');
  await click('.notice-accept');
  await waitFor(()=>!document.querySelector('.task-row,.outlook-connected'));
  assert.equal(await run(()=>window.momentRecords.outlook().events.length),0);
}

async function attachShortcutIcon(kind) {
  await run(async kind=>{
    const input=document.querySelector('.shortcut-attach + input');
    const canvas=document.createElement('canvas');
    canvas.width=80;canvas.height=40;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#2074e3';
    ctx.fillRect(0,0,80,40);
    ctx.fillStyle='white';
    ctx.font='bold 26px sans-serif';
    ctx.fillText('M',29,30);
    const blob=kind==='oversize'?new Uint8Array(5242881):kind==='invalid'?'<svg/>':
      kind==='broken'?new Uint8Array([137,80,78,71,13,10,26,10,0]):await new Promise(resolve=>canvas.toBlob(resolve,'image/'+kind));
    const dt=new DataTransfer();
    dt.items.add(new File([blob],'icon.'+(['jpeg','webp'].includes(kind)?kind:'png')));
    input.files=dt.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
  },kind);
  await waitFor(()=>!document.querySelector('.shortcut-attach').disabled);
}
async function widgetCreate() {
  await waitFor(() => !!document.querySelector('.rail-main button'));
  const date = '2027-02-17';
  const main = BrowserWindow.fromWebContents(wc);
  const widget = new BrowserWindow({show:false,width:350,height:540});
  const {registerWidgetEditor} = require('../../src/electron/widget-editor.cjs');
  let popup, notice;
  function TestWindow(options) {
    assert.ok(options.parent===widget || (options.modal && options.parent===popup));
    const win = new BrowserWindow({...options,webPreferences:{...options.webPreferences,offscreen:true,backgroundThrottling:false}});
    if (options.modal) notice = win;
    else popup = win;
    win.show = () => {};
    win.focus = () => {};
    win.loadFile = () => win.webContents.loadFile(path.join(outDir,'index.html'));
    return win;
  }
  async function clickToClose(win, selector) {
    const closed = new Promise(resolve => win.once('closed', resolve));
    // Return from executeJavaScript before the click disposes its own renderer.
    await waitFor(s=>document.querySelector(s)?.checkVisibility() && !document.querySelector(s).disabled,selector);
    await run(s=>{setTimeout(()=>document.querySelector(s).click(),0);},selector);
    await Promise.race([closed,delay(4000).then(()=>{throw Error('Window did not close: '+selector)})]);
  }
  async function answer(action,title,decision,expectFailure=false) {
    const original = wc;
    const ready = new Promise(resolve=>ipcMain.once('notice:ready',resolve));
    const result = action();
    await ready;
    wc = notice.webContents;
    assert.equal(main.isVisible(),false);
    assert.equal(await run(()=>!!window.momentRecords || !!window.widgetEditor),false);
    assert.equal(await run(()=>document.querySelector('#notice-title').textContent),title);
    assert.ok(await run(()=>document.activeElement.matches('.notice-cancel')));
    if (title.includes('전체 반복')) await captureNotice('widget-notice',true);
    if (title.includes('이 날짜')) await captureNotice('widget-occurrence',true);
    if (decision==='close') await captureNotice('widget-switch',true);
    if (expectFailure) await captureNotice('widget-delete',true);
    const failureReady = expectFailure && new Promise(resolve=>ipcMain.once('notice:ready',resolve));
    if (decision==='close') {
      const closed = new Promise(resolve=>notice.once('closed',resolve));
      notice.close();
      await closed;
    } else await clickToClose(notice,decision ? '.notice-accept' : '.notice-cancel');
    if (failureReady) {
      await failureReady;
      wc = notice.webContents;
      assert.equal(await run(()=>document.querySelector('#notice-title').textContent),'일정을 삭제하지 못했습니다');
      assert.equal(await run(()=>document.querySelector('.notice-cancel')),null);
      await captureNotice('widget-delete-failed',true);
      await clickToClose(notice,'.notice-accept');
    }
    wc = original;
    await result;
  }
  widget.isVisible = () => true;
  let menu;
  const Menu = {buildFromTemplate:items=>({popup:options=>{assert.equal(options.window,widget);menu=items;}})};
  registerWidgetEditor({Menu,BrowserWindow:TestWindow,ipcMain,screen:require('electron').screen,
    isWindowFrame:(event,win)=>event.sender===win?.webContents && event.senderFrame===win.webContents.mainFrame,
    main:()=>main,widget:()=>widget,showMainWindow:()=>assert.fail('Main window opened')});
  const open = async () => {
    const ready = new Promise(resolve=>ipcMain.once('editor:height',resolve));
    main.webContents.send('moment:action',{type:'create',date});
    await ready;
    wc = popup.webContents;
    assert.equal(main.isVisible(),false);
    assert.equal(await main.webContents.executeJavaScript("!!document.querySelector('.task-dialog')"),false);
    assert.equal(await run(()=>!!window.momentRecords || !!document.querySelector('.schedule-inputs')),false);
    await waitFor(()=>!!document.querySelector('.task-title-input'));
  };
  const finish = async (selector='.task-dialog .primary-button') => {
    await clickToClose(popup,selector);
    wc = main.webContents;
  };
  async function shortcutMenu(){
    menu=null;
    const ready=new Promise(resolve=>ipcMain.once('editor:open',resolve));
    main.webContents.send('moment:action',{type:'favorite-context',id:'site'});
    await ready;
    assert.deepEqual(menu.map(m=>m.label),['수정','삭제']);
  }
  await shortcutMenu();
  const shown=new Promise(resolve=>ipcMain.once('editor:height',resolve));
  await menu[0].click();
  await shown;
  wc=popup.webContents;
  await waitFor(()=>!!document.querySelector('.shortcut-editor[open]'));
  await fill('.shortcut-editor input','팀 자료실 수정');
  assert.equal(main.isVisible(),false);
  if(process.env.MOMENT_CAPTURE_WIDGET==='1') await require('./docs-screens.cjs').shot(wc,'widget-shortcut-edit.png');
  await finish('.shortcut-editor button[type=submit]');
  const readLinks=()=>run(key=>JSON.parse(new Map(window.momentRecords.loadIndex().rows).get(JSON.stringify([key])))[0].items,STORAGE_KEYS.shortcuts);
  assert.equal((await readLinks())[0].name,'팀 자료실 수정');
  await shortcutMenu();
  await answer(menu[1].click,'바로가기를 삭제할까요?',false);
  assert.equal((await readLinks()).length,1);
  await shortcutMenu();
  await answer(menu[1].click,'바로가기를 삭제할까요?',true);
  assert.equal((await readLinks()).length,0);
  async function addFavorite(){
    const ready=new Promise(resolve=>ipcMain.once('editor:height',resolve));
    main.webContents.send('moment:action',{type:'add-favorite'});
    await ready;
    wc=popup.webContents;
    await waitFor(()=>document.querySelector('.shortcut-fav')?.getAttribute('aria-pressed')==='true');
    assert.equal(await run(()=>document.querySelector('.shortcut-editor h2').textContent),'바로가기 추가');
    assert.equal(main.isVisible(),false);
  }
  await addFavorite();
  await finish('.shortcut-editor footer button[type=button]');
  assert.equal((await readLinks()).length,0);
  await addFavorite();
  await click('.shortcut-kinds button:nth-child(2)');
  await fill('.shortcut-editor input','업무 자료');
  await fill('.shortcut-path input','https://example.org/team');
  await attachShortcutIcon('png');
  assert.ok(await run(()=>!!document.querySelector('.shortcut-attach img')));
  const synced=new Promise(resolve=>ipcMain.once('widget:sync',(_event,...args)=>resolve(args.at(-1))));
  await finish('.shortcut-editor button[type=submit]');
  const added=await readLinks();
  assert.deepEqual(await synced,added);
  assert.equal(added.length,1);
  assert.equal(added[0].favorite,true);
  assert.ok(added[0].customIcon.startsWith('iVBOR'));
  assert.equal(added[0].target,'https://example.org/team');
  await open();
  wc.send('editor:theme',{theme:'ocean',accent:'#ffeebb'});
  await waitFor(()=>document.documentElement.dataset.palette==='ocean' && document.documentElement.dataset.theme==='dark' && document.documentElement.hasAttribute('data-custom-accent'));
  wc.send('editor:theme',{theme:'light',accent:null});
  await waitFor(()=>document.documentElement.dataset.palette==='light' && !document.documentElement.hasAttribute('data-custom-accent'));
  await click('.category-manage-link');
  await click('.category-auto [role=switch]');
  await click('.category-dialog button[type=submit]');
  await click('.category-picker-trigger');
  await waitFor(()=>!!document.querySelector('.category-menu .category-auto-mark'));
  await click('.category-picker-trigger');
  assert.equal(await run(()=>!!document.querySelector('.task-dialog input[type=url],.task-dialog a[href]')),false);
  if (process.env.MOMENT_CAPTURE_WIDGET === '1') {
    await delay(300);
    const image = await wc.capturePage();
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/widget-editor.png'),image.toPNG());
  }
  await finish('.task-dialog .secondary-button');
  await open();
  await click('.category-manage-link');
  await waitFor(()=>!!document.querySelector('.category-auto [aria-checked=true]'));
  await click('.category-dialog .secondary-button');
  await click('.schedule-toggle');
  await waitFor(d=>document.querySelector('.schedule-inputs input')?.value===d,date);
  await fill('.task-title-input','시간 일정');
  const reopened = new Promise(resolve=>ipcMain.once('editor:open',resolve));
  main.webContents.send('moment:action',{type:'create',date});
  await reopened;
  assert.equal(wc,popup.webContents);
  assert.equal(await run(()=>document.querySelector('.task-title-input').value),'시간 일정');
  await finish();
  await open();
  await fill('.task-title-input','날짜 없는 TODO');
  await finish();
  await open();
  await click('.schedule-toggle');
  await click('.all-day-toggle');
  await fill('.task-title-input','종일 일정');
  await finish();
  const saved = await run(key => {
    const rows = new Map(window.momentRecords.loadIndex().rows);
    return JSON.parse(rows.get(JSON.stringify([key]))).map(id => {
      const e = JSON.parse(rows.get(JSON.stringify([key,id])));
      return [e.title,e.date,e.start,e.end,!!e.allDay];
    });
  }, STORAGE_KEYS.events);
  assert.deepEqual(saved,[
    ['시간 일정',date,'09:00','10:00',false],
    ['날짜 없는 TODO',null,null,null,false],
    ['종일 일정',date,null,null,true],
  ]);
  const readEvents = () => run(key=>{
    const rows = new Map(window.momentRecords.loadIndex().rows);
    const read = (...parts)=>JSON.parse(rows.get(JSON.stringify([key,...parts])));
    return read().map(id=>{
      const item = read(id);
      if (item.exceptions) item.exceptions = Object.fromEntries(item.exceptions.map(day=>[day,read(id,'exceptions',day)]));
      return item;
    });
  },STORAGE_KEYS.events);
  const menuFor = async (id,day=date) => {
    const received = new Promise(resolve=>ipcMain.once('editor:open',resolve));
    main.webContents.send('moment:action',{type:'context',id,date:day});
    await received;
    assert.deepEqual(menu.map(item=>item.label),['수정','삭제']);
    return menu;
  };
  const edit = async id => {
    const [modify] = await menuFor(id);
    const ready = new Promise(resolve=>ipcMain.once('editor:height',resolve));
    modify.click();
    await ready;
    wc = popup.webContents;
    assert.equal(main.isVisible(),false);
  };
  const [timed,,allDay] = await readEvents();
  const [,staleDeletion] = await menuFor(timed.id);
  await edit(timed.id);
  assert.equal(await run(()=>document.querySelector('.task-title-input').value),'시간 일정');
  await fill('.task-title-input','수정한 일정');
  await answer(()=>click('.task-dialog .delete-button'),'이 일정을 삭제할까요?',false);
  const [switchEditor] = await menuFor(allDay.id);
  await answer(switchEditor.click,'다른 일정으로 전환할까요?','close');
  assert.equal(await run(()=>document.querySelector('.task-title-input').value),'수정한 일정');
  await finish();
  assert.equal((await readEvents())[0].title,'수정한 일정');
  await answer(staleDeletion.click,'이 일정을 삭제할까요?',true,true);
  assert.equal((await readEvents())[0].title,'수정한 일정');
  const [,deletion] = await menuFor(timed.id);
  await answer(deletion.click,'이 일정을 삭제할까요?',false);
  assert.equal((await readEvents()).length,3);
  await answer(deletion.click,'이 일정을 삭제할까요?',true);
  assert.deepEqual((await readEvents()).map(e=>e.title),['날짜 없는 TODO','종일 일정']);
  await edit(allDay.id);
  await run(()=>{
    const select = document.querySelector('.repeat-select-wrap select');
    select.value='daily';
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await finish();
  const occurrence = allDay.id+'::'+date;
  await edit(occurrence);
  await fill('.task-title-input','회차 수정');
  await finish();
  assert.equal((await readEvents())[1].exceptions[date].title,'회차 수정');
  await answer((await menuFor(occurrence))[1].submenu[0].click,'이 날짜의 일정만 삭제할까요?',true);
  assert.equal((await readEvents())[1].exceptions[date].deleted,true);
  const tomorrow = '2027-02-18';
  const [,repeatDelete] = await menuFor(allDay.id+'::'+tomorrow,tomorrow);
  await answer(repeatDelete.submenu[1].click,'전체 반복 일정을 삭제할까요?',true);
  assert.deepEqual((await readEvents()).map(e=>e.title),['날짜 없는 TODO']);
  assert.equal(main.isVisible(),false);
}

async function languageScenario() {
  const choose = async (code,label)=>{
    await click('.rail-settings');
    await click('#settings-tab-language');
    await click('.language-settings [lang="'+code+'"]');
    await waitFor((id,label)=>document.documentElement.lang===id &&
      document.querySelector('#settings-tab-language').textContent===label &&
      document.querySelector('.language-settings [lang="'+id+'"]').getAttribute('aria-pressed')==='true',code,label);
    if (process.env.MOMENT_CAPTURE_LANGUAGE==='1') {
      await delay(350);
      const bounds = await run(()=>{
        const r=document.querySelector('.settings-dialog').getBoundingClientRect();
        return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:Math.ceil(r.height)};
      });
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/language-'+code+'.png'),(await wc.capturePage(bounds)).toPNG());
    }
    await click('#settings-tab-all');
    assert.equal(await run(()=>document.querySelector('.language-settings [aria-pressed=true]')?.lang),code);
    if(code!=='ko'){
      assert.equal(await run(()=> {
        const panel=document.querySelector('#settings-panel').cloneNode(true);
        panel.querySelector('.language-settings [lang=ko]').remove();
        return /[가-힣]/.test(panel.textContent);
      }),false);
    }
    await click('.settings-heading button');
  };
  await click('.rail-settings');
  assert.ok(await run(()=>!!document.querySelector('#settings-panel[aria-labelledby=settings-tab-all] .language-settings')));
  for (const code of ['en','en','ja','ko','ja','en','ko']) {
    await click('.language-settings [lang="'+code+'"]');
    assert.deepEqual(await run(()=>[document.documentElement.lang,...Array.from(document.querySelectorAll('.language-settings [aria-pressed=true]'),b=>b.lang)]),[code,code]);
  }
  await click('.settings-heading button');
  await choose('en','Language');
  assert.equal(await run(()=>document.querySelector('.rail-main button').textContent),'Home');
  await waitFor(()=>document.querySelector('.view-switch [aria-pressed=true]')?.textContent==='Week');
  await click('.new-event-button');
  assert.equal(await run(()=>document.querySelector('.task-title-input').placeholder),'New task');
  assert.equal(await run(()=>document.querySelector('.task-dialog select option[value="높음"]')?.textContent),'High');
  const title='저장 {} $& 日本語 🚀';
  await fill('.task-title-input',title);
  await fill('.task-note-input','완료 · Edit · 保存');
  await run(()=>{
    const select=document.querySelector('option[value="높음"]').parentElement;
    select.value='높음';
    select.dispatchEvent(new Event('change',{bubbles:true}));
  });
  await click('.task-dialog button[type=submit]');
  await waitFor(()=>!document.querySelector('.task-dialog'));
  await click('.rail-main button:nth-child(3)');
  await waitFor(()=>document.querySelector('.notion-title-input')?.value==='프로젝트' && !!document.querySelector('.bn-editor'));
  const untitledCount = text=>run(label=>Array.from(document.querySelectorAll('.notion-page-link')).filter(el=>el.textContent===label).length,text);
  const blankLinks = await untitledCount('Untitled');
  assert.ok(blankLinks > 0);
  await choose('ja','言語');
  const win=BrowserWindow.fromWebContents(wc);
  for (const width of [1320,900,760,1320]) {
    win.setSize(width,860);
    await waitFor(w=>innerWidth===w,width);
    const rail=await run(()=>{
      const button=document.querySelector('.rail-widget');
      const track=button.querySelector('.rail-widget-track').getBoundingClientRect();
      return [button.textContent.trim(),track.width,track.height,button.scrollWidth<=button.clientWidth,track.right<=button.getBoundingClientRect().right];
    });
    assert.deepEqual(rail,['ウィジェット',31,18,true,true],String(width));
  }
  assert.equal(await untitledCount('無題'),blankLinks);
  assert.equal(await untitledCount('Untitled'),0);
  assert.equal(await run(()=>document.querySelector('.rail-main button').textContent),'ホーム');
  await waitFor(()=>document.querySelector('.notion-title-input')?.value==='프로젝트' && !!document.querySelector('.bn-editor'));
  await run(()=>Array.from(document.querySelectorAll('.notion-page-link')).find(b=>b.textContent==='보드').click());
  await click('.notion-views button:first-child');
  await waitFor(()=>!!document.querySelector('tbody option[value="완료"]'));
  const status = ()=>run(()=>{const select=document.querySelector('tbody option[value="완료"]').parentElement;return [select.value,select.selectedOptions[0].textContent];});
  assert.deepEqual(await status(),['완료','完了']);
  await choose('en','Language');
  assert.deepEqual(await status(),['완료','Done']);
  await choose('ja','言語');
  assert.deepEqual(await status(),['완료','完了']);
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(()=>document.documentElement.lang==='ja' && document.querySelector('.view-switch [aria-pressed=true]')?.textContent==='週');
  await waitFor(text=>Array.from(document.querySelectorAll('.task-content')).some(b=>b.textContent.includes(text)),title);
  await click('.task-content');
  assert.deepEqual(await run(()=>[document.querySelector('.task-title-input').value,document.querySelector('.task-note-input').value,document.querySelector('option[value="높음"]').parentElement.selectedOptions[0].textContent]),[title,'완료 · Edit · 保存','高']);
  await click('.task-dialog .secondary-button');
  await choose('ko','언어');
  const stored = await run(keys=>{
    const rows=new Map(window.momentRecords.loadIndex().rows);
    const read=(...parts)=>rows.get(JSON.stringify(parts));
    const [id]=JSON.parse(read(keys.events));
    return [read(keys.language),JSON.parse(read(keys.events,id)).priority];
  },STORAGE_KEYS);
  assert.deepEqual(stored,['ko','높음']);
  await waitFor(()=>document.querySelector('.view-switch [aria-pressed=true]')?.textContent==='주간');
}

async function startupSwitch() {
  const control = '.startup-setting [role=switch]';
  const check = expected=>waitFor((selector,value)=>{
    const button=document.querySelector(selector);
    return button && !button.disabled && button.getAttribute('aria-checked')===String(value);
  },control,expected);
  await click('.rail-settings');
  await check(false);
  await click(control);
  await check(true);
  if (process.env.MOMENT_CAPTURE_STARTUP==='1') {
    await delay(300);
    const rect = await run(()=>{
      const r = document.querySelector('.settings-dialog').getBoundingClientRect();
      return {x:Math.floor(r.left),y:Math.floor(r.top),width:Math.ceil(r.width),height:220};
    });
    const image=await wc.capturePage(rect);
    assert.ok(!image.isEmpty());
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/startup.png'),image.toPNG());
  }
  await click('.settings-dialog [aria-label="닫기"]');
  await click('.rail-settings');
  await check(true);
  await click(control);
  await check(false);
  startupEnabled=true;
  await run(()=>window.dispatchEvent(new Event('focus')));
  await check(true);
  startupBlocked=true;
  await click(control);
  await waitFor(()=>document.querySelector('#startup-description')?.textContent.includes('적용되지 않았습니다'));
  await check(true);
}

async function reminderPopup() {
  const win = new BrowserWindow({show:false,frame:false,transparent:true,width:440,height:172,
    webPreferences:{preload:path.resolve(__dirname,'../../src/electron/reminder-preload.cjs'),
      offscreen:true,backgroundThrottling:false,sandbox:true,contextIsolation:true}});
  wc = win.webContents;
  await win.loadFile(path.resolve(__dirname,'../../src/electron/reminder.html'));
  const start = Date.now()+600000;
  const before = {key:'meeting',title:'디자인 리뷰',start,end:start+5400000,kind:'before',snoozeMinutes:5,chime:false};
  const started = {...before,key:'live',kind:'started',title:'주간 프로젝트 회의',start:Date.now()-60000};
  const preview = {key:'preview',kind:'preview',title:'테스트 알림',start:Date.now(),chime:false};
  const capture = async name=>{
    if (process.env.MOMENT_CAPTURE_APP==='1') await require('./docs-screens.cjs').shot(wc,name);
  };
  wc.send('reminders:display',[before]);
  await waitFor(()=>document.querySelector('.reminder-snooze')?.textContent==='5분 후 다시 알림');
  await capture('reminder.png');
  for (const palette of ['light','sand','forest','ocean','dark']) {
    wc.send('reminders:theme',['light','sand'].includes(palette)?'light':'dark',null,palette);
    await waitFor(id=>document.documentElement.dataset.palette===id,palette);
    assert.ok(await run(()=>document.querySelector('.reminder-actions').getBoundingClientRect().bottom<=innerHeight));
  }
  wc.send('reminders:theme','light','#674394','light');
  wc.send('reminders:display',[started]);
  await waitFor(()=>document.querySelector('.reminder-remaining')?.textContent==='일정이 시작됐어요');
  assert.equal(await run(()=>getComputedStyle(document.querySelector('.reminder-snooze')).backgroundColor),'rgb(103, 67, 148)');
  await capture('reminder-started.png');
  for (const [code,close] of [['en','Close'],['ja','閉じる'],['ko','닫기']]) {
    wc.send('reminders:language',code);
    await waitFor(label=>document.querySelector('.reminder-close')?.title===label,close);
    assert.equal(await run(()=>document.querySelector('.reminder-content strong').textContent),'주간 프로젝트 회의');
  }
  // Count chimes without playing audio on the test machine.
  await run(()=>{ window.chimes=0; window.playChime=async()=>{ window.chimes++; }; });
  wc.send('reminders:display',[{...preview,chime:true}]);
  await waitFor(()=>window.chimes===1);
  wc.send('reminders:language','en');
  await waitFor(()=>document.documentElement.lang==='en');
  assert.equal(await run(()=>document.querySelector('.reminder-detail').textContent),'Check the sound and the notification.');
  assert.equal(await run(()=>window.chimes),1);
  wc.send('reminders:language','ko');
  win.setSize(360,344);
  wc.send('reminders:display',[{...before,title:'긴 일정 제목 '.repeat(20)},started,preview]);
  await waitFor(()=>innerWidth===360 && document.querySelectorAll('.reminder').length===3);
  assert.ok(await run(()=>{
    const list=document.querySelector('#reminders');
    const title=document.querySelector('.reminder-content strong');
    return list.scrollHeight>list.clientHeight && list.scrollWidth===list.clientWidth &&
      title.scrollWidth>title.clientWidth && !document.querySelector('[data-kind=preview] .reminder-snooze') &&
      [...list.children].every(card=>card.scrollHeight<=card.clientHeight);
  }));
  const actions=[];
  ipcMain.once('reminders:snooze',(_,key)=>actions.push(key));
  ipcMain.once('reminders:dismiss',(_,key)=>actions.push(key));
  await click('.reminder-snooze');
  await click('[data-kind=preview] .reminder-close');
  await run(()=>true);
  assert.deepEqual(actions,['meeting','preview']);
  win.destroy();
}

async function widgetFold() {
  const { widgetPreferences, HEADER } = require('../../src/electron/widget-window.cjs');
  const { widgetCalendar, widgetEvents } = await import('../../src/electron/widget-data.mjs');
  const display = () => ({workArea:{x:0,y:0,width:1280,height:720}});
  const prefs = widgetPreferences(profile,{getPrimaryDisplay:display,getDisplayMatching:display},false);
  const win = new BrowserWindow({
    ...prefs.fit('calendar'), show:false, frame:false, transparent:true,
    webPreferences:{preload:path.resolve(__dirname,'../../src/electron/widget-preload.cjs'),
      offscreen:true, backgroundThrottling:false, sandbox:true, contextIsolation:true},
  });
  wc = win.webContents;
  win.on('move', () => prefs.remember(win));
  win.on('resize', () => prefs.remember(win));
  ipcMain.on('widget:control', (_,key,value) => prefs.control(win,'calendar',key,value));
  await win.loadFile(path.resolve(__dirname,'../../src/electron/widget.html'));
  const now = new Date(2026,11,17,12);
  const events = [
    {id:'1',title:'주간 회의',date:'2026-12-17',start:'10:00',end:'11:00'},
    {id:'2',title:'디자인 검토',date:'2026-12-17',start:'14:00',end:'15:00',color:'blue'},
    {id:'4',title:'겨울 휴가',date:'2026-12-03',endDate:'2026-12-05',allDay:true,color:'mint'},
    {id:'5',title:'가족 모임',date:'2026-12-12',allDay:true,color:'gold'},
    {id:'6',title:'크리스마스',date:'2026-12-25',allDay:true,color:'rose'},
    {id:'7',title:'독서 모임',date:'2026-12-15',start:'19:00',end:'20:00',color:'blue'},
    {id:'8',title:'전시 관람',date:'2026-12-19',allDay:true,color:'rose'},
    {id:'9',title:'요가 수업',date:'2026-12-17',start:'18:00',end:'19:00',color:'mint'},
    {id:'10',title:'연말 정산',date:'2026-12-30',allDay:true,color:'gold'},
    {id:'11',title:'출장',date:'2026-12-14',endDate:'2026-12-16',allDay:true,color:'gold'},
    {id:'3',title:'프로젝트 정리',date:'2026-12-21',endDate:'2026-12-23',allDay:true},
  ];
  const colors = [{id:'blue',color:'#75bcff'},{id:'rose',color:'#ff879b'},{id:'mint',color:'#5ccda3'},{id:'gold',color:'#f4b35f'}];
  let offset = 0;
  let theme = 'dark';
  function displayCalendar(language="ko") {
    wc.send('widget:display',{language,layout:'calendar',date:now.toISOString(),theme,
      calendar:widgetCalendar(events,colors,now,offset)});
  }
  ipcMain.on('widget:month', (_,step) => {
    offset = step ? offset + step : 0;
    displayCalendar();
  });
  async function capture(name) {
    if (process.env.MOMENT_CAPTURE_WIDGET !== '1') return;
    await delay(280);
    const image = await wc.capturePage();
    assert.ok(!image.isEmpty(), 'Empty widget screenshot: ' + name);
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/widget-' + name + '.png'),image.toPNG());
  }
  let opened;
  ipcMain.handle('widget:favorite',(_,id)=>{opened=id;return true;});
  wc.send('widget:display',{layout:'calendar',theme,date:now.toISOString(),calendar:widgetCalendar(events,colors,now,0),
    favorites:[{id:'site',type:'url',icon:'globe',color:'#19bc92',name:'Project Alpha Studio',
      customIcon:await run(()=>{const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#2083dc';ctx.fillRect(0,0,128,128);ctx.fillStyle='white';ctx.font='bold 80px sans-serif';ctx.fillText('A',35,92);return c.toDataURL().split(',')[1];})},
      {id:'folder',type:'folder',icon:'folder',color:'#619de5',name:'업무 폴더'},
      {id:'doc',type:'file',icon:'note',color:'#e8a052',name:'주간 보고서'}]});
  await waitFor(()=>document.querySelector('#favorites button')?.checkVisibility());
  await waitFor(()=>document.querySelector('#favorites img')?.naturalWidth===128);
  const checkFavoriteLabel=async()=>assert.ok(await run(()=>{
    const label=document.querySelector('#favorites button span');
    const next=label.parentElement.nextElementSibling;
    const style=getComputedStyle(label);
    return label.clientHeight>parseFloat(style.lineHeight) && style.textAlign==='center' &&
      label.scrollWidth<=label.clientWidth && label.scrollHeight<=label.clientHeight &&
      label.getBoundingClientRect().bottom<=next.getBoundingClientRect().top;
  }),'long favorite labels should wrap without clipping or overlap');
  await checkFavoriteLabel();
  await capture('favorites');
  async function checkWidgetDrag(id,targetId,after){
    const previouslyOpened=opened;
    const request=new Promise(resolve=>ipcMain.once('widget:action',(_,value)=>resolve(value)));
    const result=await run(after=>{
      const buttons=document.querySelectorAll('#favorites button[draggable=true]');
      const source=buttons[after?0:1],target=buttons[after?1:0];
      const bounds=target.getBoundingClientRect();
      const fire=(node,type)=>node.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,
        dataTransfer:new DataTransfer(),clientY:after?bounds.bottom-3:bounds.top+3}));
      fire(source,'dragstart');
      fire(target,'dragover');
      const marker=[target.dataset.insert,getComputedStyle(target,'::before').height];
      fire(source,'dragend');
      const clean=()=>!document.querySelector('#favorites [data-insert],#favorites [data-dragging]');
      const cancelled=clean();
      fire(source,'dragstart');
      fire(target,'dragover');
      fire(target,'drop');
      fire(source,'dragend');
      return [marker,cancelled,clean(),document.querySelector('#favorite-add').draggable];
    },after);
    assert.deepEqual(result,[[after?'after':'before','4px'],true,true,false]);
    const value=await request;
    assert.deepEqual([value.type,value.id,value.targetId,value.after],['favorite-move',id,targetId,after]);
    assert.equal(opened,previouslyOpened);
  }
  await checkWidgetDrag('site','folder',true);
  const favoriteMenu=new Promise(resolve=>ipcMain.once('widget:action',(_,value)=>resolve(value)));
  await run(()=>document.querySelector('#favorites button').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
  assert.equal((await favoriteMenu).type,'favorite-context');
  assert.ok(await run(()=>{
    const boxes=[...document.querySelectorAll('header > button')].map(b=>b.getBoundingClientRect());
    return boxes.every((b,i)=>b.width>=42 && b.height>=42 && (!i || b.left-boxes[i-1].right>=10))
      && document.querySelector('#favorites span').checkVisibility()
      && document.querySelector('#favorite-add')===document.querySelector('#favorites').lastElementChild;
  }));
  const addFavorite=new Promise(resolve=>ipcMain.once('widget:action',(_,value)=>resolve(value)));
  await click('#favorite-add');
  assert.equal((await addFavorite).type,'add-favorite');
  for(const pressed of ['true','false']){
    await click('#remaining');
    await waitFor(expected=>{
      const filter=document.querySelector('#remaining');
      return !filter.textContent.trim() && filter.querySelector('svg') && filter.getAttribute('aria-pressed')===expected;
    },pressed);
  }
  await click('#favorites button');
  await delay(80);
  assert.equal(opened,'site');
  assert.ok(await run(()=>[...document.querySelectorAll('header > button')].every(b=>b.querySelector('svg')&&!b.textContent.trim())));
  wc.send('widget:controls',{pinned:false,collapsed:false,opacity:76,favorites:false});
  await waitFor(()=>document.querySelector('#favorites').hidden && document.querySelector('#opacity').value==='76');
  wc.send('widget:controls',{pinned:true,collapsed:true,opacity:90,favorites:true});
  await waitFor(()=>document.documentElement.dataset.folded==='true'&&!document.querySelector('#favorites').checkVisibility());
  for (const [code,caption] of [['en','Add event or task'],['ja','予定・タスクを追加'],['ko','일정 및 할일 추가']]) {
    displayCalendar(code);
    await waitFor(value=>document.querySelector('#quick span').textContent===value,caption);
    assert.ok(await run(()=>['pin','fold'].every(id=>{
      const button=document.getElementById(id);
      return button.title===button.getAttribute('aria-label') && button.getAttribute('aria-pressed')!=='false';
    })));
  }
  wc.send('widget:controls',{pinned:false,collapsed:false,opacity:100});
  displayCalendar();
  prefs.control(win,'calendar','collapsed',true);
  await waitFor(h => innerHeight === h && document.documentElement.dataset.folded === 'true', HEADER);
  const button = async () => {
    const [left,top] = await run(() => {
      const r = document.querySelector('#fold').getBoundingClientRect();
      return [r.left+r.width/2, r.top+r.height/2];
    });
    const {x,y} = win.getBounds();
    return [x+left,y+top];
  };
  const checkLayout = async () => assert.ok(await run(() => {
    const left = document.querySelector('#calendar').getBoundingClientRect();
    const right = document.querySelector('.agenda').getBoundingClientRect();
    return left.width > 0 && left.right <= right.left && left.top === right.top &&
      document.querySelector('#quick').checkVisibility() &&
      ['.agenda','#calendar','nav'].every(selector => {
        const el = document.querySelector(selector);
        return el.scrollWidth <= el.clientWidth;
      });
  }), 'Agenda must be visible right of the calendar without horizontal overflow');
  const context = async (selector,id,date) => {
    const request = new Promise(resolve=>ipcMain.once('widget:action',(_,value)=>resolve(value)));
    await run(s=>document.querySelector(s).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})),selector);
    assert.deepEqual(await request,{type:'context',id,date});
  };
  for (const y of [650,60]) {
    const upward = y === 650;
    win.setPosition(40,y);
    prefs.remember(win);
    await waitFor(up => document.documentElement.dataset.upward === String(up),upward);
    const before = await button();
    await click('#fold');
    await waitFor(() => innerHeight === 600 && document.querySelector('#calendar').checkVisibility());
    assert.deepEqual(await button(),before);
    assert.equal(await run(() => document.querySelector('header').offsetTop > document.querySelector('#content').offsetTop), upward);
    if (upward) await capture('upward');
    else {
      theme = 'light';
      displayCalendar();
      const cells = n => waitFor(count => document.querySelectorAll('.month-cell').length === count,n);
      await cells(35);
      await checkLayout();
      await waitFor(()=>document.querySelectorAll('.selected .event-dot').length===3);
      prefs.control(win,'calendar','monthDots',false);
      await waitFor(()=>!!document.querySelector('.month-entry'));
      await context('.event .details','1','2026-12-17');
      await context('[data-focus="2026-12-15"] .month-entry','7','2026-12-15');
      await context('.month-bar[title="겨울 휴가"]','4','2026-12-03');
      assert.equal(await run(()=>document.querySelectorAll('.month-cell.selected .month-entry').length),3);
      await capture('month');
      wc.send('widget:controls',{pinned:false,collapsed:false,opacity:100,monthDots:true});
      await waitFor(()=>document.querySelectorAll('.selected .event-dot').length===3);
      assert.ok(await run(()=>!document.querySelector('.month-bar,.month-entry') && document.querySelectorAll('#events .event').length===3));
      assert.ok(await run(()=>[...document.querySelectorAll('.event-dot')].every(dot=>{
        const rect=dot.getBoundingClientRect();
        return rect.width>=5 && rect.width===rect.height;
      })));
      await capture('month-dots');
      await context('.selected .event-dot','1','2026-12-17');
      await click('[data-focus="2026-12-04"]');
      await waitFor(()=>document.querySelector('.selected .event-dot')?.title==='겨울 휴가');
      await click('#week');
      await waitFor(()=>!!document.querySelector('.month-bar') && !document.querySelector('.event-dot'));
      await click('#month-view');
      await waitFor(()=>!!document.querySelector('.event-dot'));
      wc.send('widget:controls',{pinned:false,collapsed:false,opacity:100,monthDots:false});
      await waitFor(()=>!!document.querySelector('.month-bar') && !document.querySelector('.event-dot'));
      const bannerStyle=()=>run(()=>{
        const nav=document.querySelector('#calendar nav');
        const style=getComputedStyle(nav);
        return [style.backgroundImage,style.backgroundColor,style.backgroundBlendMode,
          getComputedStyle(nav,'::before').backgroundColor,getComputedStyle(nav.querySelector('#month')).color,
          getComputedStyle(nav.querySelector('#today')).backgroundColor,getComputedStyle(nav.querySelector('.views [aria-pressed=true]')).color,
          style.getPropertyValue('--wash')];
      });
      const banners=new Map();
      for(const [step,season] of [[3,'spring'],[6,'summer'],[9,'autumn'],[0,'winter']]){
        offset=step;
        displayCalendar();
        await waitFor(s=>document.querySelector('#calendar').dataset.season===s,season);
        await checkLayout();
        const loaded=await run(async s=>{
          const banner=document.querySelector('#calendar nav');
          const url=getComputedStyle(banner).backgroundImage;
          if(!url.includes('/seasons/'+s+'.svg')) return false;
          const image=new Image();
          image.src=url.slice(5,-2);
          await image.decode();
          return image.naturalWidth>0;
        },season);
        assert.ok(loaded,season+' banner');
        const style=await bannerStyle();
        assert.equal(style[2],'normal');
        banners.set(step,style);
        if (step) await capture(season);
      }
      assert.equal(new Set([...banners.values()].map(style=>style[1])).size,4);
      for (const [mode,palette] of [['light','light'],['dark','dark'],['dark','ocean'],['light','sand'],['dark','forest']]) {
        for (const [step,expected] of banners) {
          const accentText=mode==='dark'?'#00ff99':'#dd0055';
          wc.send('widget:display',{language:'ko',layout:'calendar',date:now.toISOString(),theme:mode,palette,accentText,calendar:widgetCalendar(events,colors,now,step)});
          await waitFor(([p,a,image])=>document.documentElement.dataset.palette===p &&
            document.documentElement.style.getPropertyValue('--accent')===a &&
            getComputedStyle(document.querySelector('#calendar nav')).backgroundImage===image,[palette,accentText,expected[0]]);
          assert.deepEqual(await bannerStyle(),expected,palette+' banner offset '+step);
        }
        if (process.env.MOMENT_CAPTURE_SEASONS==='1') {
          await delay(230);
          fs.writeFileSync(path.resolve(__dirname,'../../docs/images/widget-'+palette+'.png'),(await wc.capturePage()).toPNG());
        }
      }
      displayCalendar();
      await click('#today');
      await waitFor(()=>document.querySelector('.selected')?.dataset.focus==='2026-12-17');
      await click('#week');
      await cells(7);
      await checkLayout();
      const checkTimeline = async count => assert.ok(await run(n => {
        const slots = document.querySelectorAll('.time-column');
        const first = document.querySelector('.time-event[title*="주간 회의"]');
        const hour = document.querySelector('.hours span').offsetHeight;
        return slots.length === n && document.querySelectorAll('.hours span').length === 24 &&
          first.offsetTop === hour * 10 && first.offsetHeight === hour &&
          document.querySelector('.current-time').offsetTop === hour * 12 &&
          !document.querySelector('.month-entry') && document.querySelector('.month-bar') !== null;
      },count));
      await checkTimeline(7);
      await context('.time-event[title*="독서 모임"]','7','2026-12-15');
      await capture('week');
      await click('#workweek');
      await cells(5);
      await checkLayout();
      await checkTimeline(5);
      await capture('workweek');
      const scrollTop = await run(() => document.querySelector('#timeline').scrollTop);
      await click('.time-event[title*="독서 모임"]');
      await waitFor(() => document.querySelector('#events').textContent.includes('독서 모임'));
      assert.equal(await run(() => document.querySelector('#timeline').scrollTop),scrollTop);
      await click('[data-focus="2026-12-17"]');
      await click('#next-month');
      await waitFor(() => document.querySelector('.month-cell')?.dataset.focus === '2026-12-21');
      await click('#next-month');
      await waitFor(() => document.querySelector('.month-cell')?.dataset.focus === '2026-12-28');
      await click('#next-month');
      await waitFor(() => document.querySelector('.month-cell')?.dataset.focus === '2027-01-04');
      await click('#today');
      await waitFor(() => document.querySelector('.selected')?.dataset.focus === '2026-12-17');
      await click('#month-view');
      await cells(35);
      await click('[data-focus="2026-12-15"]');
      await waitFor(() => document.querySelector('#events').textContent.includes('독서 모임'));
      await checkLayout();
      const action = new Promise(resolve=>ipcMain.once('widget:action',(_,value)=>resolve(value)));
      await click('#quick');
      assert.equal((await action).date,'2026-12-15');
      await click('#today');
      await waitFor(() => document.querySelector('#list-title').textContent === '오늘의 일정');
    }
    await click('#fold');
    await waitFor(h => innerHeight === h && !document.querySelector('#content').checkVisibility(), HEADER);
    assert.deepEqual(await button(),before);
  }
  prefs.control(win,'calendar','collapsed',false);
  win.setSize(800,460);
  await waitFor(() => innerWidth === 800 && innerHeight === 460);
  assert.ok(await run(() => document.querySelector('#content').scrollWidth <= innerWidth));
  await checkLayout();
  await capture('small');
  wc.send('widget:display',{layout:'calendar',theme,date:now.toISOString(),calendar:widgetCalendar(events,colors,now,0),
    favorites:[{id:'folder',name:'업무 폴더',icon:'folder',type:'folder',color:'#619de5'}]});
  await waitFor(()=>document.querySelector('#favorites button')?.checkVisibility());
  for(const width of [1000,900,840,800]){
    win.setSize(width,540);
    await waitFor(w=>innerWidth===w,width);
    for(const upward of [false,true]){
      wc.send('widget:controls',{pinned:false,collapsed:false,opacity:100,upward});
      await waitFor(v=>document.documentElement.dataset.upward===v,String(upward));
      await checkLayout();
      assert.ok(await run(()=>{
        const rail=document.querySelector('#favorites').getBoundingClientRect(),content=document.querySelector('.widget').getBoundingClientRect();
        return rail.width>0&&rail.right<=content.left&&rail.height===content.height&&document.querySelector('#hide').getBoundingClientRect().right<=innerWidth;
      }),'calendar favorites at '+width);
    }
  }
  await capture('calendar-favorites');
  win.setSize(800,460);
  await waitFor(()=>innerHeight===460);
  for(const language of ['ja','en','ko']){
    wc.send('widget:display',{language,layout:'calendar',theme,date:now.toISOString(),calendar:widgetCalendar(events,colors,now,0),
      favorites:[{id:'folder',name:'업무 폴더',icon:'folder',type:'folder',color:'#619de5'}]});
    await waitFor(lang=>document.documentElement.lang.startsWith(lang),language);
    for(const view of ['month-view','week','workweek']){
      await click('#'+view);
      await checkLayout();
      const aligned=await run(()=>{
        const parts=['#today','.period','.views'].map(q=>document.querySelector(q).getBoundingClientRect());
        const center=r=>r.top+r.height/2;
        const centered=document.documentElement.lang!=='ko' || document.documentElement.dataset.view!=='month-view' ||
          Math.abs(parts[1].left+parts[1].width/2-document.querySelector('nav').getBoundingClientRect().left-document.querySelector('nav').clientWidth/2)<1;
        return centered && parts.every((r,i)=>Math.abs(center(r)-center(parts[0]))<1 && (!i||r.left>=parts[i-1].right))
          && getComputedStyle(document.querySelector('#calendar nav')).backgroundSize==='cover';
      });
      assert.ok(aligned,language+' '+view+' header must stay on one line');
    }
  }
  await click('#month-view');
  displayCalendar();
  await click('#week');
  await waitFor(() => document.querySelectorAll('.time-column').length === 7);
  await checkLayout();
  wc.send('widget:display',{layout:'list',date:now.toISOString(),theme,
    events:widgetEvents(events,colors,now)});
  await waitFor(()=>document.documentElement.dataset.layout==='list');
  prefs.resize(win,'list');
  win.setSize(350,540);
  await waitFor(()=>innerWidth===350 && innerHeight===540);
  const checkAgendaTitle = async title => {
    await waitFor(expected=>document.querySelector('#list-title').textContent===expected,title);
    assert.ok(await run(()=>{
      const heading=document.querySelector('#list-title');
      return heading.checkVisibility() && heading.scrollWidth<=heading.clientWidth;
    }),title+' must fit the widget');
  };
  await checkAgendaTitle('오늘의 일정');
  await capture('list');
  wc.send('widget:display',{layout:'list',date:now.toISOString(),theme,events:widgetEvents(events,colors,now),
    favorites:[{id:'folder',type:'folder',icon:'folder',color:'#619de5',name:'DesignArchive2026'},
      {id:'doc',type:'file',icon:'note',color:'#e8a052',name:'주간 보고서'}]});
  await waitFor(()=>document.querySelector('#favorites button')?.checkVisibility());
  await checkWidgetDrag('doc','folder',false);
  for(const width of [540,416,400,350,300]){
    win.setSize(width,540);
    await waitFor(w=>innerWidth===w,width);
    for(const upward of [true,false]){
      wc.send('widget:controls',{pinned:false,collapsed:false,opacity:100,upward});
      await waitFor(v=>document.documentElement.dataset.upward===v,String(upward));
      assert.ok(await run(()=>{
        const rail=document.querySelector('#favorites').getBoundingClientRect();
        const content=document.querySelector('.widget').getBoundingClientRect();
        const header=document.querySelector('header');
        return rail.width>0 && rail.right<=content.left && rail.height===content.height &&
          header.scrollWidth<=header.clientWidth && document.querySelector('#hide').getBoundingClientRect().right<=innerWidth;
      }),'list rail and toolbar at '+width);
    }
    await checkFavoriteLabel();
    if(width===350) await capture('list-favorites');
  }
  for(const width of [300,342,343,559,560,720,350]){
    win.setSize(width,540);
    await waitFor(w=>innerWidth===w,width);
    wc.send('widget:display',{language:'en',layout:'list',date:now.toISOString(),theme,events:widgetEvents(events,colors,now)});
    await waitFor(()=>document.querySelector('#switch').title==='Switch to Calendar');
    if (process.env.MOMENT_CAPTURE_MENU_FIX==='1' && width===350) {
      await delay(300);
      fs.writeFileSync(path.resolve(__dirname,'../../docs/images/widget-header-en.png'),(await wc.capturePage({x:0,y:0,width,height:HEADER})).toPNG());
    }
    const layout=await run(()=>{
      const button=document.querySelector('#switch');
      const label=button.querySelector('svg').getBoundingClientRect(),box=button.getBoundingClientRect();
      return [label.left>=box.left+3 && label.right<=box.right-3,box.right<=document.querySelector('#pin').getBoundingClientRect().left,
        document.querySelector('#hide').getBoundingClientRect().right<=innerWidth];
    });
    assert.deepEqual(layout,[true,true,true],'English widget header at '+width);
  }
  wc.send('widget:display',{language:'ko',layout:'list',date:now.toISOString(),theme,events:widgetEvents(events,colors,now)});
  await checkAgendaTitle('오늘의 일정');
  events.push({id:'late',title:'교통비 정산',date:null,due:'2026-12-16'},
    {id:'due',title:'기획서 제출',date:null,due:'2026-12-17'});
  wc.send('widget:display',{layout:'list',date:now.toISOString(),theme,events:widgetEvents(events,colors,now)});
  await waitFor(()=>document.querySelectorAll('#events .deadline').length===2);
  await checkAgendaTitle('오늘의 일정 · 마감');
  assert.equal(await run(()=>document.querySelector('.overdue').textContent),'마감 지남 · 2026-12-16');
  if (process.env.MOMENT_CAPTURE_DEADLINES==='1') {
    await delay(300);
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/widget-deadlines.png'),(await wc.capturePage()).toPNG());
  }
  prefs.resize(win,'calendar');
  displayCalendar();
  await waitFor(()=>document.documentElement.dataset.layout==='calendar' &&
    document.querySelectorAll('#events .deadline').length===2);
  await checkAgendaTitle('오늘의 일정 · 마감');
  await checkLayout();
  await click('[data-focus="2026-12-16"]');
  await waitFor(()=>document.querySelector('#events .deadline')?.textContent==='마감일');
  assert.equal(await run(()=>document.querySelectorAll('#events .deadline').length),1);
  await checkAgendaTitle('12월 16일 일정 · 마감');
  await click('[data-focus="2026-12-15"]');
  await checkAgendaTitle('12월 15일 일정');
  await click('#today');
  await checkAgendaTitle('오늘의 일정 · 마감');
  prefs.flush();
}

let startupEnabled=false, startupBlocked=false;
app.whenReady().then(async () => {
  ipcMain.handle('startup:read',()=>startupEnabled);
  ipcMain.handle('startup:write',(_,value)=>{
    if (!startupBlocked) startupEnabled=value;
    return startupEnabled;
  });
  if (scenario === 'widget-fold' || scenario === 'reminder') {
    if (scenario === 'reminder') await reminderPopup();
    else await widgetFold();
    console.log('PASS ' + scenario);
    return app.quit();
  }
  const narrow = scenario === 'light' || scenario === 'category-scroll';
  const win = new BrowserWindow({
    show: false, frame: false, width: narrow ? 740 : 1320, height: narrow ? 560 : 860,
    webPreferences: {
      preload: path.resolve(__dirname, '../../src/electron/preload.cjs'),
      offscreen: true, backgroundThrottling: false, sandbox: true, contextIsolation: true,
    },
  });
  wc = win.webContents;
  if (scenario === 'outlook') {
    const now = new Date();
    const date = [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
    let count = 0;
    require('../../src/electron/outlook.cjs').readCalendar = async () => ({
      store:'example',folder:'default',account:'demo@example.com',name:'일정',
      entries:[{entryId:'one',date,endDate:date,allDay:false,start:'10:00',end:'11:00',
        title:count++?'변경된 회의':'주간 회의',pattern:{type:0,interval:1}}]
    });
  }
  const sync = registerRecords({ app, ipcMain, isMainFrame: e => e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame });
  if (scenario==='outlook') ipcMain.handle('outlook:sync',sync);
  const blank = path.join(profile, 'seed.html');
  fs.writeFileSync(blank, '<!doctype html>');
  await win.loadFile(blank);
  if (scenario==='favorite-backup' || scenario==='favorite-restart') {
    await favoriteBackup(scenario==='favorite-restart');
    console.log('PASS '+scenario);
    return app.quit();
  }
  if (scenario === 'finder') await run(key => localStorage.setItem(key, JSON.stringify([
    {id:'weekly',title:'주간 회의',date:'2026-12-17',allDay:true},
    {id:'prepare',title:'회의 자료 준비',date:null},
    {id:'design',title:'디자인 검토',note:'회의 안건 정리',date:'2026-12-18',allDay:true},
  ])), STORAGE_KEYS.events);
  if (scenario==='category-visibility') await run(keys=>{
    const now=new Date();
    const date=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    localStorage.setItem(keys.categories,JSON.stringify([
      {id:'violet',name:'미지정',color:'#a988ef'},
      {id:'work',name:'업무',shape:'diamond',color:'#659fdb'},
      {id:'personal',name:'개인',shape:'heart',color:'#72bd93'}
    ]));
    localStorage.setItem(keys.events,JSON.stringify([
      {id:'work',title:'업무 미팅',date,allDay:true,color:'work'},
      {id:'task',title:'견적서 작성',date:null,color:'work'},
      {id:'done',title:'자료 검토',date:null,color:'work',done:true},
      {id:'other',title:'운동',date,allDay:true,color:'personal'}
    ]));
  },STORAGE_KEYS);
  if (scenario==='category-scroll') await run(key=>{
    localStorage.setItem(key,JSON.stringify(Array.from({length:60},(_,i)=>({
      id:i?'group'+i:'violet',name:'업무 카테고리 '+(i+1),color:'#689bea',
    }))));
  },STORAGE_KEYS.categories);
  if (scenario==='all-day-resize') await run(key=>{
    const d = new Date();
    d.setDate(d.getDate()-d.getDay()+3);
    const date = new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
    localStorage.setItem(key,JSON.stringify([{id:'trip',title:'출장',date,allDay:true,color:'violet'}]));
  },STORAGE_KEYS.events);
  if (scenario==='category-bench') await run((keys,n,count)=>{
    const categories=[{id:'violet',name:'기본',color:'#9988aa'},{id:'work',name:'업무',color:'#335599'}];
    const rules=Array.from({length:count},(_,i)=>({id:'r'+i,name:'규칙 '+i,categoryId:'work',
      field:'title',targets:['local','todo'],operator:'contains',matchMode:'any',caseSensitive:false,enabled:true,
      keywords:['[team-'+i+']','[팀-'+i+']'],excludeKeywords:['취소']}));
    const events=Array.from({length:n},(_,i)=>({
      id:'e'+i,title:'주간 회의 '+i+' [TEAM-'+[0,count-1,count,count-1,0][i%5]+']',
      date:i%2?'2026-01-05':null,allDay:true,done:i%7===0,
      color:'violet',categorySource:i%5===4?'manual':i%5===3?'auto':'default'
    }));
    for(const [key,value] of [[keys.events,events],[keys.rules,rules],[keys.categories,categories],[keys.rulesEnabled,true]])
      localStorage.setItem(key,JSON.stringify(value));
  },STORAGE_KEYS,Number(process.env.BENCH_SIZE),Number(process.env.BENCH_RULES));
  if (scenario.startsWith('offer-')) await run(seedRuleOffer,STORAGE_KEYS,scenario);
  if (scenario==='category-rules') await run(key=>localStorage.setItem(key,JSON.stringify([
    {id:'rule-test',title:'기존 회의',date:null,color:'violet',done:true}
  ])),STORAGE_KEYS.events);
  if (scenario==='language-backup') {
    const media=require('../../src/electron/library.cjs').library(path.join(profile,'attachments'));
    const bytes=Buffer.from('첨부 파일 日本語 $& 🚀');
    const upload=await media.start('application/octet-stream');
    await media.append(upload,bytes);
    const url=await media.finish(upload,bytes.length);
    pages.push({id:'unopened',title:'未読 문서',blocks:[
      {id:'attachment',type:'file',props:{url,name:'문서 日本語.bin'},children:[]}
    ]});
    await run(keys=>{
      localStorage.setItem(keys.categories,JSON.stringify([{id:'violet',name:'개인 日本語',color:'#9988aa'}]));
      localStorage.setItem(keys.events,JSON.stringify([
        {id:'done',title:'완료 日本語 🚀',date:'2026-12-21',start:'09:00',end:'10:00',done:true,color:'violet',priority:'높음',pageId:'parent'},
        {id:'task',title:'TODO',date:null,note:'{} $& 予定',done:true},
        {id:'series',title:'주간',date:'2026-12-21',allDay:true,recurrence:{unit:'week',weekdays:[1],interval:1},
          exceptions:{'2026-12-28':{done:true},'2027-01-04':{deleted:true}}}
      ]));
    },STORAGE_KEYS);
  }
  if (scenario==='task-menu') await run(key=>{
    const now=new Date();
    const date=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    localStorage.setItem(key,JSON.stringify([
      {id:'today',title:'프로젝트 회의',date,allDay:true,color:'violet',link:'https://example.test/legacy'},
      {id:'daily',title:'아침 회의',date,allDay:true,recurrence:{unit:'day'},color:'violet'},
      {id:'todo',title:'업무 보고서 작성',date:null,color:'violet'},
      {id:'finished',title:'회의 자료 준비',date:null,color:'violet',done:true},
    ]));
  },STORAGE_KEYS.events);
  if (scenario==='todo-history') await run(key=>{
    const titles=['주간 보고서 작성','프로젝트 일정 검토','회의 자료 준비','회의록 정리','개발 환경 구축','디자인 시안 검토','교육 자료 공유'];
    const tasks=titles.map((title,i)=>({id:'todo'+i,title,date:null,color:'violet',done:i>=3,priority:i===0?'높음':'보통'}));
    localStorage.setItem(key,JSON.stringify([...tasks,...Array.from({length:5000},(_,i)=>({
      id:'old'+i,title:'Task '+String(i).padStart(4,'0'),date:null,done:true,color:'violet'
    }))]));
  },STORAGE_KEYS.events);
  if (scenario==='completion') await run(key=>{
    const now = new Date();
    const date = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    localStorage.setItem(key,JSON.stringify([
      {id:'today',title:'회의',date,start:'10:00',end:'11:00',done:false},
      {id:'todo',title:'TODO',date:null,done:false}
    ]));
  },STORAGE_KEYS.events);
  if (scenario==='outlook') await run(key=>localStorage.setItem(key,JSON.stringify([
    {id:'violet',name:'미지정',color:'#9988aa'}, {id:'blue',name:'업무',color:'#3366ff'}
  ])),STORAGE_KEYS.categories);
  await run((keys, seed, theme) => {
    localStorage.setItem(keys.notionPages, JSON.stringify(seed));
    localStorage.setItem(keys.theme, theme);
  }, STORAGE_KEYS, pages, narrow ? 'light' : 'dark');
  if (scenario==='widget-create') await run(key=>localStorage.setItem(key,JSON.stringify([
    {id:'default',name:'',collapsed:false,items:[{id:'site',name:'팀 자료실',type:'url',target:'https://example.org',icon:'globe',color:'#619de5',favorite:true}]}
  ])),STORAGE_KEYS.shortcuts);
  if (scenario==='docs') await run(require('./docs-screens.cjs').seed, STORAGE_KEYS);
  await wc.loadFile(path.join(outDir, 'index.html'));
  if (scenario==='language-backup') await languageBackup();
  else if (scenario==='outline-menu') await outlineMenu();
  else if (scenario==='category-bench') await categoryBenchmark();
  else if (scenario==='shortcuts') await shortcutScenario();
  else if (scenario.startsWith('offer-')) await ruleOfferScenario(scenario);
  else if (scenario==='category-rules') await categoryRules();
  else if (scenario==='language-markdown') await languageMarkdown();
  else if (scenario==='language') await languageScenario();
  else if (scenario==='startup') await startupSwitch();
  else if (scenario==='docs') await require('./docs-screens.cjs').capture({wc,click,run,waitFor,openNotes});
  else if (scenario==='widget-create') await widgetCreate();
  else if (scenario==='home-accent') await homeAccent();
  else if (scenario==='category-visibility') await categoryVisibility();
  else if (scenario==='category-scroll') await categoryScroll();
  else if (scenario==='all-day-resize') await resizeDays();
  else if (scenario==='task-menu') await taskMenu();
  else if (scenario==='todo-history') await todoHistory();
  else if (scenario==='completion') await backupCompletion();
  else if (scenario==='outlook') await outlookScenario();
  else if (scenario==='finder') await finderSearch();
  else if (scenario==='lazy') await lazyPages();
  else {
    await openNotes();
    await ({ warning, 'fresh-callout':freshCallout, checklist:transferChecks, callout:calloutBlocks, 'note-colors': noteTextColors, 'move-pages':movePages, virtual: virtualSidebar, dark: emoji, light: emoji, commands, properties })[scenario]();
  }
  console.log('PASS ' + scenario);
  app.quit();
}).catch(error => {
  console.error(error);
  app.exit(1);
});

async function favoriteBackup(restart) {
  const file=path.join(profile,'favorites.moment');
  const media=require('../../src/electron/library.cjs').library(path.join(profile,'attachments'));
  const original=['Alpha','Beta','Gamma'];
  const saved=['Gamma','Alpha','Beta'];
  if (!restart) await run((key,names)=>{
    const items=names.map(name=>({id:name,name,type:'url',target:'https://example.org/'+name,icon:'globe',color:'#619de5',favorite:true}));
    localStorage.setItem(key,JSON.stringify([
      {id:'default',name:'',collapsed:false,items:items.slice(0,2)},
      {id:'work',name:'업무',collapsed:false,items:items.slice(2)}
    ]));
  },STORAGE_KEYS.shortcuts,original);
  const widget=new BrowserWindow({show:false,width:350,height:540,frame:false,
    webPreferences:{preload:path.resolve(__dirname,'../../src/electron/widget-preload.cjs'),
      offscreen:true,backgroundThrottling:false,sandbox:true,contextIsolation:true}});
  await widget.loadFile(path.resolve(__dirname,'../../src/electron/widget.html'));
  const rail=widget.webContents;
  // Bridge the isolated test windows without showing a tray or using the user's profile.
  ipcMain.on('widget:sync',(_,enabled,events,categories,layout,palette,favorites)=>{
    rail.send('widget:display',{favorites,layout:'list',date:new Date().toISOString(),theme:'dark',events:[]});
  });
  ipcMain.on('widget:action',(event,action)=>{
    assert.equal(event.sender,rail);
    assert.equal(action.type,'favorite-move');
    wc.send('moment:action',action);
  });
  let selected;
  ipcMain.handle('backup:export',async (_,text)=>({count:await media.save(file,JSON.parse(text))}));
  ipcMain.handle('backup:choose',async ()=>{
    selected=await media.inspect(file);
    return {text:selected.text,count:selected.files.length};
  });
  ipcMain.handle('backup:stage',()=>media.restore(file,selected.files));
  ipcMain.handle('backup:reset-reminders',()=>{});
  ipcMain.handle('backup:cancel',()=>{selected=null;});
  async function check(names){
    await waitFor(expected=>JSON.stringify(Array.from(document.querySelectorAll('.shortcut-favorites strong'),el=>el.textContent))===JSON.stringify(expected),names);
    assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.shortcut-grid:not(.shortcut-favorites)'),g=>Array.from(g.querySelectorAll('article strong'),el=>el.textContent))),[['Alpha','Beta'],['Gamma']]);
    const main=wc;
    wc=rail;
    try {
      await waitFor(expected=>JSON.stringify(Array.from(document.querySelectorAll('#favorites button:not(#favorite-add)'),b=>b.title))===JSON.stringify(expected),names);
    } finally {wc=main;}
  }
  async function showShortcuts(){
    await waitFor(()=>!!document.querySelector('.rail-main'));
    await click('.rail-main button:nth-child(4)');
  }
  async function drag(after){
    await rail.executeJavaScript('('+function(after){
      const buttons=document.querySelectorAll('#favorites button[draggable=true]');
      const src=buttons[after?0:2], dst=buttons[after?2:0];
      const rect=dst.getBoundingClientRect();
      const dataTransfer=new DataTransfer();
      for(const [el,type] of [[src,'dragstart'],[dst,'dragover'],[dst,'drop'],[src,'dragend']])
        el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer,clientY:after?rect.bottom-2:rect.top+2}));
    }.toString()+')('+after+')');
  }
  const settings=async()=>{
    await click('.rail-settings');
    await click('#settings-tab-backup');
  };
  await wc.loadFile(path.join(outDir,'index.html'));
  await showShortcuts();
  if (!restart) {
    await check(original);
    await drag(false);
    await check(saved);
    await settings();
    await click('.data-settings .data-actions button:first-child');
    await waitFor(()=>document.querySelector('.data-status')?.textContent.includes('저장했습니다'));
    const snapshot=JSON.parse((await media.inspect(file)).text);
    const groups=JSON.parse(snapshot.data[STORAGE_KEYS.shortcuts]);
    assert.deepEqual(groups.flatMap(g=>g.items.map(i=>i.favoritePosition)),[1,2,0]);
    await click('.settings-dialog [aria-label="닫기"]');
    await drag(true);
    await check(original);
    await settings();
    await click('.data-settings .data-actions button:last-child');
    await click('.notice-accept');
    await waitFor(()=>document.querySelector('.notice-cancel')?.textContent==='백업 없이 계속');
    const reload=new Promise(resolve=>wc.once('did-finish-load',resolve));
    await click('.notice-cancel');
    await reload;
    await showShortcuts();
  }
  await check(saved);
  widget.destroy();
}

async function shortcutScenario(){
  ipcMain.handle('shortcut:inspect',(_,target)=>require('../../src/electron/shortcuts.cjs').inspect(target));
  const tab='.rail-main button:nth-child(4)';
  const save='.shortcut-editor button[type=submit]';
  await waitFor(()=>!!document.querySelector('.rail-main'));
  await click(tab);
  assert.equal(await run(()=>!!document.querySelector('.shortcut-clear')),false);
  await fill('.shortcut-search input','업무 자료');
  await run(()=>document.querySelector('.shortcut-search input').focus());
  // The magnifier transitions to the caret color after focus.
  await waitFor(()=>{
    const input=document.querySelector('.shortcut-search input');
    const button=document.querySelector('.shortcut-clear');
    const rect=button.getBoundingClientRect();
    return document.activeElement===input && getComputedStyle(input).caretColor===getComputedStyle(document.querySelector('.shortcut-search label svg')).color &&
      rect.width===rect.height && rect.width>=28 && input.getBoundingClientRect().right<=rect.left;
  });
  if(process.env.MOMENT_CAPTURE_SHORTCUTS==='1'){
    await delay(250);
    const rect=await run(()=>{const {x,y,width,height}=document.querySelector('.shortcut-search').getBoundingClientRect();
      return {x:Math.floor(x)-8,y:Math.floor(y)-8,width:Math.ceil(width)+16,height:Math.ceil(height)+16};});
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/shortcut-search.png'),(await wc.capturePage(rect)).toPNG());
  }
  await click('.shortcut-clear');
  await waitFor(()=>document.activeElement.matches('.shortcut-search input') && !document.activeElement.value && !document.querySelector('.shortcut-clear'));
  assert.deepEqual(await run(()=>{
    const style=getComputedStyle(document.querySelector('.shortcut-search input'));
    return [style.outlineStyle,style.borderStyle,getComputedStyle(document.querySelector('.shortcuts')).scrollbarColor];
  }),['none','none','rgba(150, 146, 156, 0.4) rgba(0, 0, 0, 0)']);
  await click('.shortcuts > header button');
  await fill('.shortcut-editor input','개발 업무');
  await click(save);
  const add='.shortcuts section:last-of-type .shortcut-add';
  await click(add);
  assert.equal(await run(()=>document.querySelector('.shortcut-editor select').selectedOptions[0].textContent),'개발 업무');
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.shortcut-kinds button'),b=>b.textContent)),['폴더 및 파일','URL']);
  await click('.shortcut-browse > button');
  await waitFor(()=>document.querySelectorAll('.shortcut-browse span button').length===2);
  await click('.shortcut-kinds button:nth-child(2)');
  await fill('.shortcut-editor input','팀 자료실');
  await fill('.shortcut-path input','javascript:alert(1)');
  await click(save);
  await waitFor(()=>!!document.querySelector('.shortcut-editor [role=alert]'));
  await fill('.shortcut-path input','https://example.org/docs');
  assert.equal(await run(()=>!!document.querySelector('.shortcut-emoji')),false);
  for (const kind of ['png','jpeg','webp']) {
    await attachShortcutIcon(kind);
    assert.deepEqual(await run(async()=>{
      const img=document.querySelector('.shortcut-attach img');
      if (!img) return document.querySelector('.shortcut-editor [role=alert]')?.textContent;
      await img.decode();
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0);
      return [img.naturalWidth,img.naturalHeight,ctx.getImageData(10,10,1,1).data[3],ctx.getImageData(10,64,1,1).data[3]];
    }),[128,128,0,255],kind);
  }
  const beforeError=await run(()=>document.querySelector('.shortcut-attach img').src);
  for(const kind of ['oversize','invalid','broken']){
    await attachShortcutIcon(kind);
    assert.ok(await run(()=>!!document.querySelector('.shortcut-editor [role=alert]')));
    assert.equal(await run(()=>document.querySelector('.shortcut-attach img').src),beforeError);
  }
  await click('.shortcut-options button:nth-child(4)');
  assert.equal(await run(()=>!!document.querySelector('.shortcut-attach img')),false);
  // Use a real file in the disposable test profile, then remove it before reload.
  const iconPath=path.join(profile,'shortcut-source.png');
  fs.writeFileSync(iconPath,Buffer.from(beforeError.split(',')[1],'base64'),{flag:'wx'});
  wc.debugger.attach();
  try {
    const {root}=await wc.debugger.sendCommand('DOM.getDocument');
    const {nodeId}=await wc.debugger.sendCommand('DOM.querySelector',{nodeId:root.nodeId,selector:'.shortcut-attach + input'});
    await wc.debugger.sendCommand('DOM.setFileInputFiles',{nodeId,files:[iconPath]});
    await waitFor(()=>document.querySelector('.shortcut-attach img')?.naturalWidth===128);
  } finally {
    wc.debugger.detach();
  }
  const savedIcon=await run(()=>document.querySelector('.shortcut-attach img').src);
  await fill('.shortcut-custom-row input','#19bc92');
  await click('.shortcut-fav');
  if (process.env.MOMENT_CAPTURE_SHORTCUTS==='1') {
    await delay(250);
    const rect=await run(()=>{const {x,y,width,height}=document.querySelector('.shortcut-editor').getBoundingClientRect();return {x:Math.floor(x)-10,y:Math.floor(y)-10,width:Math.ceil(width)+20,height:Math.ceil(height)+20};});
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/shortcut-editor.png'),(await wc.capturePage(rect)).toPNG());
  }
  await click(save);
  await waitFor(()=>document.querySelectorAll('.shortcut-card').length===2);
  fs.unlinkSync(iconPath);
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(()=>!!document.querySelector('.rail-main'));
  await click(tab);
  await waitFor(()=>document.querySelectorAll('.shortcut-card').length===2);
  assert.equal(await run(()=>getComputedStyle(document.querySelector('.shortcut-add')).borderStyle),'dashed');
  await waitFor(()=>document.querySelectorAll('.shortcut-launch img').length===2 && document.querySelector('.shortcut-launch img').naturalWidth===128);
  assert.ok(await run(src=>[...document.querySelectorAll('.shortcut-launch img')].every(img=>img.src===src),savedIcon));
  assert.equal(await run(()=>document.querySelector('.shortcut-card').style.getPropertyValue('--tint')),'#19bc92');
  await click('.shortcuts section:nth-of-type(2) .shortcut-add');
  await fill('.shortcut-editor input','프로젝트');
  await fill('.shortcut-path input','C:\\Projects');
  await click(save);
  await waitFor(()=>document.querySelectorAll('.shortcut-card').length===3);
  const favoriteNames=()=>run(()=>Array.from(document.querySelectorAll('.shortcut-favorites strong'),el=>el.textContent));
  const groupStar='.shortcuts section:nth-of-type(2) .shortcut-star';
  await click(groupStar);
  await waitFor(()=>document.querySelectorAll('.shortcut-favorites article').length===2);
  assert.deepEqual(await favoriteNames(),['팀 자료실','프로젝트']);
  async function dragFavorite(after){
    const sync=new Promise(resolve=>ipcMain.once('widget:sync',(_event,...args)=>resolve(args.at(-1).map(i=>i.name))));
    await run(after=>{
      const cards=document.querySelectorAll('.shortcut-favorites article');
      const src=cards[after?0:1],dst=cards[after?1:0];
      const bounds=dst.getBoundingClientRect();
      const dataTransfer=new DataTransfer();
      src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));
      dst.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer,clientX:after?bounds.right-4:bounds.left+4}));
    },after);
    await waitFor(side=>document.querySelector('.shortcut-favorites [data-insert]')?.dataset.insert===side,after?'after':'before');
    await run(after=>{
      const dst=document.querySelector('.shortcut-favorites [data-insert]');
      const bounds=dst.getBoundingClientRect();
      dst.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer(),clientX:after?bounds.right-4:bounds.left+4}));
    },after);
    const names=await sync;
    assert.deepEqual(await favoriteNames(),names);
    assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.shortcut-grid:not(.shortcut-favorites) article strong'),e=>e.textContent)),['프로젝트','팀 자료실']);
  }
  await dragFavorite(false);
  assert.deepEqual(await favoriteNames(),['프로젝트','팀 자료실']);
  await dragFavorite(true);
  assert.deepEqual(await favoriteNames(),['팀 자료실','프로젝트']);
  const currentLinks=await run(key=>JSON.parse(new Map(window.momentRecords.loadIndex().rows).get(JSON.stringify([key]))).flatMap(g=>g.items),STORAGE_KEYS.shortcuts);
  for(const after of [true,false]){
    const sync=new Promise(resolve=>ipcMain.once('widget:sync',(_event,...args)=>resolve(args.at(-1).map(i=>i.name))));
    wc.send('moment:action',{type:'favorite-move',id:currentLinks[1].id,targetId:currentLinks[0].id,after});
    const expected=after?['프로젝트','팀 자료실']:['팀 자료실','프로젝트'];
    assert.deepEqual(await sync,expected);
    assert.deepEqual(await favoriteNames(),expected);
  }
  await wc.loadFile(path.join(outDir,'index.html'));
  await waitFor(()=>!!document.querySelector('.rail-main'));
  await click(tab);
  await waitFor(()=>document.querySelectorAll('.shortcut-favorites article').length===2);
  assert.deepEqual(await favoriteNames(),['팀 자료실','프로젝트']);
  await click(groupStar);
  await waitFor(()=>document.querySelectorAll('.shortcut-card').length===3);
  if (process.env.MOMENT_CAPTURE_SHORTCUTS==='1') {
    await delay(300);
    fs.writeFileSync(path.resolve(__dirname,'../../docs/images/shortcuts.png'),(await wc.capturePage()).toPNG());
  }
  await click('.rail-main button:nth-child(5)');
  await fill('.finder input','팀 자료실');
  await waitFor(()=>document.querySelector('.finder .result')?.textContent.includes('바로가기'));
  await click('.finder button:last-child');
  await click('.shortcuts section:nth-of-type(2) .shortcut-more');
  await click('.shortcut-menu button:nth-child(2)');
  await fill('.shortcut-editor input','프로젝트 자료');
  await click(save);
  await waitFor(()=>document.querySelector('.shortcuts section:nth-of-type(2) strong:not(.shortcut-heading strong)')?.textContent==='프로젝트 자료');
  await run(()=>{
    const source=document.querySelector('.shortcuts section:nth-of-type(2) article');
    const dest=document.querySelector('.shortcuts section:last-of-type .shortcut-add');
    const dataTransfer=new DataTransfer();
    for(const [el,type] of [[source,'dragstart'],[dest,'dragover'],[dest,'drop']])
      el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer}));
  });
  await waitFor(()=>document.querySelectorAll('.shortcuts section:last-of-type article').length===2);
  async function checkInsertion(group,after) {
    const selector=group ? '.shortcuts section:has(> header)' : '.shortcuts section:last-of-type article';
    const labels=()=>run((sel,g)=>Array.from(document.querySelectorAll(sel),el=>el.querySelector(g?'header strong':'.shortcut-launch strong').textContent),selector,group);
    const previous=await labels();
    assert.equal(previous.length,2);
    await run((sel,g,after)=>{
      const targets=document.querySelectorAll(sel);
      const src=targets[after?0:1], dst=targets[after?1:0];
      const dataTransfer=new DataTransfer();
      (g?src.querySelector('header'):src).dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer}));
      const rect=dst.getBoundingClientRect();
      const over=(g && after ? dst.querySelector('article') : null) || dst;
      over.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer,
        clientX:after?rect.right-10:rect.left+10,clientY:after?rect.bottom-10:rect.top+10}));
    },selector,group,after);
    await waitFor(side=>document.querySelector('.shortcuts [data-insert]')?.dataset.insert===side,after?'after':'before');
    assert.ok(await run(g=>{
      const marker=document.querySelector('.shortcuts [data-insert]');
      const style=getComputedStyle(marker,'::before');
      return marker.matches(g?'section':'article') && (g?style.height:style.width)==='4px' &&
        style.backgroundColor!=='rgba(0, 0, 0, 0)' && document.querySelectorAll('.shortcuts [data-insert]').length===1;
    },group));
    await run(after=>{
      const dst=document.querySelector('.shortcuts [data-insert]');
      const rect=dst.getBoundingClientRect();
      dst.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer(),
        clientX:after?rect.right-10:rect.left+10,clientY:after?rect.bottom-10:rect.top+10}));
    },after);
    await waitFor(()=>!document.querySelector('.shortcuts [data-insert]'));
    assert.deepEqual(await labels(),previous.reverse());
  }
  for(const group of [true,false]){
    await checkInsertion(group,true);
    await checkInsertion(group,false);
  }
  await click('.shortcuts section:last-of-type header button:last-child');
  await click('.notice-accept');
  await waitFor(()=>document.querySelectorAll('.shortcuts section').length===2);
  assert.equal(await run(()=>document.querySelectorAll('.shortcuts section:last-of-type .shortcut-card').length),2);
  await click('.shortcut-more');
  await click('.shortcut-menu button:last-child');
  await click('.notice-accept');
  await waitFor(()=>document.querySelectorAll('.shortcut-card').length===1);
  assert.equal(await run(()=>document.querySelectorAll('.shortcut-launch img').length),0);
  await click('.rail-settings');
  await click('#settings-tab-widget');
  wc.send('widget:preferences',{opacity:73,favorites:true});
  await waitFor(()=>document.querySelector('.widget-opacity output')?.textContent==='73%');
  const changed=()=>new Promise(resolve=>ipcMain.once('widget:preference',(_,key,value)=>resolve([key,value])));
  const hidden=changed();
  await click('.widget-settings [role=switch]:last-of-type');
  assert.deepEqual(await hidden,['favorites',false]);
  assert.equal(await run(()=>document.querySelector('.widget-month-display button:last-child').getAttribute('aria-pressed')),'true');
  const titles=changed();
  await click('.widget-month-display button:first-child');
  assert.deepEqual(await titles,['monthDots',false]);
  const dots=changed();
  await click('.widget-month-display button:last-child');
  assert.deepEqual(await dots,['monthDots',true]);
  assert.equal(await run(()=>document.querySelector('.widget-month-display button:last-child').getAttribute('aria-pressed')),'true');
  const shade=changed();
  await run(()=>{
    const el=document.querySelector('.widget-opacity input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'81');
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.deepEqual(await shade,['opacity',81]);
}
