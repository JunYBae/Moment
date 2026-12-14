export function moveCategory(categories, sourceId, targetId) {
  const from = categories.findIndex((item) => item.id === sourceId);
  const to = categories.findIndex((item) => item.id === targetId);
  if (from < 0 || to < 0 || from === to) return categories;
  const next = categories.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
