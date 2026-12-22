// Filter after expanding a series so each occurrence uses its effective category.
export function categoryVisibility(categories) {
  const hidden = new Set();
  if (Array.isArray(categories)) {
    for (const category of categories) {
      if (category?.hidden === true) hidden.add(category.id);
    }
  }
  return events => hidden.size ? events.filter(item => !hidden.has(item.color || 'violet')) : events;
}
