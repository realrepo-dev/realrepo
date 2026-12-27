// Draws a result. Used by the bar on GitHub pages and by the popup.
// Text from GitHub only ever goes in through textContent.

globalThis.realrepoView = (() => {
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

  return { el, link, details };
})();
