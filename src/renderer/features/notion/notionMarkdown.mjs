export function splitMarkdownDocument(text, filename) {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.match(/^# ([^\r\n]+)(?:\r?\n|$)/);
  return firstLine
    ? { title: firstLine[1], markdown: source.slice(firstLine[0].length) }
    : { title: filename.replace(/\.(?:md|markdown|txt)$/i, ''), markdown: source };
}

export function downloadMarkdown(title, markdown) {
  const filename = title.replace(/[<>:"/\\|?*]/g, '_');
  const text = `# ${title}\n\n${markdown}`;
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
