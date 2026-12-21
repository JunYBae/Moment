import {walkBlocks,blockText} from './notionContent.mjs';
export function checklist(page) {
  return [...walkBlocks(page.blocks)].filter(b=>['todo','checkListItem'].includes(b.type))
    .map(b=>({id:b.id,title:blockText(b),done:Boolean(b.props?.checked??b.checked)}));
}
export function syncChecks(blocks,changes){
  return blocks.map(b=>{
    let next=b;
    if(changes.has(b.id)) next=b.type==='todo'?{...b,checked:changes.get(b.id)}:{...b,props:{...b.props,checked:changes.get(b.id)}};
    if(b.children?.length) next={...next,children:syncChecks(b.children,changes)};
    return next;
  });
}

// Block IDs are unique within their page. Preserve document order and completion.
export function checklistTasks(page, selected, events) {
  const requested = new Set(selected);
  for (const event of events) if (event.pageId === page.id) requested.delete(event.blockId);
  return checklist(page).filter(item=>item.title.trim() && requested.has(item.id)).map(item=>({
    id:crypto.randomUUID(), title:item.title.trim(), done:item.done, color:'violet',
    date:null, start:null, end:null, pageId:page.id, blockId:item.id,
  }));
}
