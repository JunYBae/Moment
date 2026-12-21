const BATCH = 50;

// Row offsets are global so a scroll window can be reused at every depth.
export function sidebarTree(groups, collapsed, limits, activeId) {
  let cursor = 0;
  function level(parent) {
    const pages = groups.get(parent?.id ?? null);
    if (!pages?.length) return [];
    const limit = parent?.database ? limits.get(parent.id) ?? BATCH : pages.length;
    const more = pages.length > limit;
    const shown = more ? pages.slice(0, limit) : pages;
    if (more && activeId && !shown.some(page => page.id === activeId)) {
      const active = pages.find(page => page.id === activeId);
      if (active) shown.push(active);
    }
    const nodes = shown.map((page, index) => {
      const start = cursor++;
      const children = groups.has(page.id) && !collapsed.has(page.id) ? level(page) : null;
      return { page, index, start, end:cursor, children };
    });
    if (more) nodes.push({ page:parent, start:cursor, end:++cursor, more:limit + BATCH });
    return nodes;
  }
  return level(null);
}

function firstIntersecting(nodes, row) {
  let low = 0, high = nodes.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (nodes[mid].end <= row) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function visibleNodes(nodes, [first, end], pinned) {
  const outside = first >= nodes.at(-1)?.end || end <= nodes[0]?.start;
  if (outside) {
    if (pinned == null || pinned < nodes[0]?.start || pinned >= nodes.at(-1)?.end) return [];
    return [nodes[firstIntersecting(nodes, pinned)]];
  }
  // Keep adjacent siblings available for Alt+Arrow even beside tall subtrees.
  const from = Math.max(0, firstIntersecting(nodes, first) - 1);
  const to = Math.min(nodes.length, firstIntersecting(nodes, end - 1) + 2);
  const result = nodes.slice(from, to);
  // Retain the pointer capture path while auto-scrolling a dragged page.
  if (pinned != null && pinned >= nodes[0]?.start && pinned < nodes.at(-1)?.end) {
    const index = firstIntersecting(nodes, pinned);
    if (index < from) result.unshift(nodes[index]);
    if (index >= to) result.push(nodes[index]);
  }
  return result;
}
