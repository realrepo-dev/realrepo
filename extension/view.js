// Draws a result. Used by the bar on GitHub pages and by the popup.
// Text from GitHub only ever goes in through textContent.

globalThis.realrepoView = (() => {
  const PRIVACY = 'https://github.com/realrepo-dev/realrepo/blob/main/PRIVACY.md';

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter(Boolean));
    return node;
  }

  const link = (r) => el('a', { href: r.url, textContent: r.name, rel: 'noreferrer' });
  const list = (items, name) => el('ul', { className: name }, ...items.map((item) => el('li', { textContent: item.text })));
  const project = (title, r) => r && el('p', { className: 'project' }, `${title}: `, link(r), ` (${r.stars})`);
  const section = (title, items) => items.length > 0 && el('section', {}, el('h2', { textContent: title }), list(items, 'context'));

  function details(view, ui) {
    if (view.verdict === 'error') return [];
    return [
      view.reasons.length > 0 && list(view.reasons, 'reasons'),
      project(ui.better, view.better),
      project(ui.forkOf, view.forkOf),
      section(ui.context, view.context),
      view.missing.length > 0 && el('p', { className: 'missing', textContent: `${ui.missing}: ${view.missing.join(', ')}. ${view.limit}` }),
      el('p', { className: 'disclaimer', textContent: view.disclaimer }),
    ].filter(Boolean);
  }

  /** What is sent and where, with the button that allows it. */
  function consent(ui, { agree, later }) {
    const button = (text, className, action) => {
      const node = el('button', { type: 'button', className, textContent: text });
      node.addEventListener('click', action);
      return node;
    };
    return [
      el('h1', { className: 'title', textContent: ui.askTitle }),
      el('p', { textContent: ui.askLead }),
      el('ul', {}, ...ui.askPoints.map((text) => el('li', { textContent: text }))),
      el('p', { className: 'actions' }, button(ui.agree, 'main', agree), later && button(ui.later, '', later)),
      el('p', { className: 'disclaimer' }, el('a', { href: PRIVACY, target: '_blank', rel: 'noreferrer', textContent: ui.privacy })),
    ];
  }

  return { el, link, details, consent };
})();
