import test from 'node:test';
import assert from 'node:assert/strict';
import { moveCategory, ruleDestination, rulePosition } from '../../../../src/renderer/features/categories/order.mjs';

test('reordering preserves category objects and moves correctly in both directions', () => {
  const original = [{ id: 'violet', name: '기본' }, { id: 'work', name: '업무' }, { id: 'personal', name: '개인' }];
  const movedDown = moveCategory(original, 'violet', 'personal');
  assert.deepEqual(movedDown.map((item) => item.id), ['work', 'personal', 'violet']);
  assert.deepEqual(original.map((item) => item.id), ['violet', 'work', 'personal']);
  assert.equal(movedDown[2], original[0]);
  assert.deepEqual(moveCategory(movedDown, 'violet', 'work').map((item) => item.id), ['violet', 'work', 'personal']);
});

test('unknown or identical targets do not change the list', () => {
  const original = [{ id: 'violet' }, { id: 'work' }];
  assert.equal(moveCategory(original, 'missing', 'work'), original);
  assert.equal(moveCategory(original, 'violet', 'missing'), original);
  assert.equal(moveCategory(original, 'violet', 'violet'), original);
});

const slots = [{top:0,height:80},{top:88,height:100},{top:196,height:70}];
test('dragging across middle points uses stable slots and supports reversing direction',()=>{
  assert.deepEqual([0,137,138,230,231,300,100].map(y=>ruleDestination(slots,0,y)),[0,0,1,1,2,2,0]);
  assert.deepEqual([270,137,39,-1].map(y=>ruleDestination(slots,2,y)),[2,1,0,0]);
});
test('preview ranks agree with saved order and variable height rows keep their gaps',()=>{
  const rows=slots.map((_,i)=>({id:String(i)}));
  for(const from of [0,1,2]) for(const to of [0,1,2]){
    let top=0;
    moveCategory(rows,String(from),String(to)).forEach(({id},i)=>{
      const {rank,shift}=rulePosition(slots,from,to,Number(id));
      assert.equal(rank,i+1);
      assert.equal(slots[id].top+shift,top);
      top+=slots[id].height+8;
    });
  }
});
