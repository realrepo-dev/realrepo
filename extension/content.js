// Notices which repo the page shows, asks for a check and puts a bar on top when something looks off.

(() => {
  const { el, link, details } = globalThis.realrepoView;
  const SHOW = new Set(['warning', 'caution', 'namesake']);
  const RETRY_WITHIN_MS = 2 * 60 * 1000;
  const CSS = `
    :host { all: initial; position: sticky; top: 0; z-index: 2147483000; display: block; }
    .bar { font: 14px/1.5 system-ui, "Segoe UI", sans-serif; color: #fff; padding: 10px 16px; box-shadow: 0 1px 6px rgb(0 0 0 / .35); }
    .warning { background: #b3261e; } .caution, .namesake { background: #8a4b08; }
    .row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .text { flex: 1 1 320px; min-width: 0; overflow-wrap: anywhere; } strong { font-size: 15px; } .lead { display: block; }
    a { color: #fff; font-weight: 600; text-decoration: underline; }
    button { font: inherit; color: #fff; background: rgb(255 255 255 / .16); border: 1px solid rgb(255 255 255 / .55); border-radius: 6px; padding: 4px 12px; cursor: pointer; }
    button:hover { background: rgb(255 255 255 / .28); } a:focus-visible, button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    .more { max-height: 50vh; overflow: auto; margin-top: 8px; padding-top: 4px; border-top: 1px solid rgb(255 255 255 / .35); overflow-wrap: anywhere; }
    ul { margin: 6px 0; padding-left: 20px; } h2 { font-size: 13px; margin: 8px 0 0; } p { margin: 6px 0; } .disclaimer, .context { font-size: 13px; }
    [hidden] { display: none; }`;

  let current = '';
  let bar = null;
  let last = null;
  let retry = 0;
  const closed = new Set();

  /** The public repo this page belongs to, or null. */
  function repoOnPage() {
    const meta = (name) => document.querySelector(`meta[name="octolytics-dimension-repository_${name}"]`)?.content;
    const full = meta('nwo');
    if (!full || meta('public') !== 'true') return null;
    // After an in-page move the old tags can linger for a moment, so the address has to agree.
    if (!`${location.pathname.toLowerCase()}/`.startsWith(`/${full.toLowerCase()}/`)) return null;
    const [owner, repo] = full.split('/');
    return { key: full.toLowerCase(), owner, repo };
  }

  function removeBar() {
    bar?.remove();
    bar = null;
  }

  function showBar({ view, ui }) {
    removeBar();
    // The bar already shows the better-known project or the first reason, so do not repeat it.
    const rest = view.better ? { ...view, better: null } : { ...view, reasons: view.reasons.slice(1) };
    const more = el('div', { className: 'more', hidden: true, id: 'more' }, ...details(rest, ui));
    const why = el('button', { type: 'button', textContent: ui.why, ariaExpanded: 'false' });
    why.setAttribute('aria-controls', 'more');
    why.addEventListener('click', () => {
      more.hidden = !more.hidden;
      why.ariaExpanded = String(!more.hidden);
    });
    const key = current;
    const close = el('button', { type: 'button', textContent: ui.close });
    close.addEventListener('click', () => {
      closed.add(key);
      removeBar();
    });
    const lead = view.better
      ? el('span', { className: 'lead' }, `${ui.better}: `, link(view.better), ` (${view.better.stars})`)
      : el('span', { className: 'lead', textContent: view.reasons[0]?.text ?? '' });
    const box = el('div', { className: `bar ${view.verdict}` },
      el('div', { className: 'row' }, el('div', { className: 'text' }, el('strong', { textContent: view.headline }), lead), why, close), more);
    box.setAttribute('role', view.verdict === 'warning' ? 'alert' : 'status');
    bar = document.createElement('realrepo-bar');
    const root = bar.attachShadow({ mode: 'closed' });
    root.append(el('style', { textContent: CSS }), box);
    document.body.prepend(bar);
  }

  async function ask(repo) {
    let reply;
    try {
      reply = await chrome.runtime.sendMessage({ type: 'check', owner: repo.owner, repo: repo.repo });
    } catch {
      return; // The extension was updated or removed while this page was open.
    }
    if (current !== repo.key || !reply?.view) return;
    last = reply;
    if (SHOW.has(reply.view.verdict) && !closed.has(repo.key)) showBar(reply);
    else removeBar();
    const wait = reply.retryAt - Date.now();
    clearTimeout(retry);
    if (reply.retryAt && wait < RETRY_WITHIN_MS) retry = setTimeout(() => current === repo.key && ask(repo), Math.max(wait, 0) + 2000);
  }

  // GitHub swaps pages without reloading, in ways that keep changing. Comparing the address
  // and two tags once a second is cheap and does not depend on how it does that.
  function sync() {
    if (document.visibilityState !== 'visible') return;
    const repo = repoOnPage();
    if ((repo?.key ?? '') !== current) {
      const had = current;
      current = repo?.key ?? '';
      last = null;
      clearTimeout(retry);
      removeBar();
      if (repo) ask(repo);
      else if (had) chrome.runtime.sendMessage({ type: 'left' }).catch(() => {});
    } else if (bar && !bar.isConnected && last) {
      document.body.prepend(bar);
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    const repo = repoOnPage();
    if (message.type === 'which') reply(repo && { owner: repo.owner, repo: repo.repo });
    if (message.type === 'refresh' && repo) ask(repo);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    const repo = repoOnPage();
    if (area === 'local' && (changes.lang || changes.agreed) && repo) ask(repo);
  });
  document.addEventListener('visibilitychange', sync);
  setInterval(sync, 1000);
  sync();
})();
