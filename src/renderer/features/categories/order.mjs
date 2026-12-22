export function moveCategory(categories, sourceId, targetId) {
  const from = categories.findIndex((item) => item.id === sourceId);
  const to = categories.findIndex((item) => item.id === targetId);
  if (from < 0 || to < 0 || from === to) return categories;
  const next = categories.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

// Measure untransformed slots so moving a card cannot change the hit test.
export function ruleDestination(slots, from, y) {
  let to = 0;
  for (let i = 0; i < slots.length; i++) {
    if (i !== from && y >= slots[i].top + slots[i].height / 2) to++;
  }
  return to;
}

export function rulePosition(slots, from, to, index) {
  if (index === from) {
    const target = slots[to];
    const delta = to > from ? target.height - slots[from].height : 0;
    return { rank:to + 1, shift:target.top - slots[from].top + delta };
  }
  if (index > from && index <= to)
    return { rank:index, shift:slots[from].top - slots[from+1].top };
  if (index < from && index >= to)
    return { rank:index + 2, shift:slots[from].top + slots[from].height - slots[from-1].top - slots[from-1].height };
  return { rank:index + 1, shift:0 };
}
