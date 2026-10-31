import { Marked } from 'marked';

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    html(token) {
      return escape(token.text);
    },
    image() {
      return '';
    },
    link(token) {
      const inner = this.parser.parseInline(token.tokens);
      if (!/^https?:\/\//i.test(token.href)) return inner;
      return `<a href="${escape(token.href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
    },
  },
});

export function renderMarkdown(source) {
  return marked.parse(String(source || '')).trim();
}
