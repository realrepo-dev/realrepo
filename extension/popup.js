// Shows the full result for the repo in the current tab, including clean ones.

const { el, details, consent } = globalThis.realrepoView;
const $ = (id) => document.getElementById(id);
const main = $('main');
const again = $('again');
const send = (message) => chrome.runtime.sendMessage(message);

async function show(force = false) {
  const { lang, ui, agreed } = await send({ type: 'words' });
  document.documentElement.lang = lang;
  $('lang').value = lang;
  $('language').textContent = ui.language;
  again.textContent = ui.again;

  if (!agreed) {
    again.hidden = true;
    main.replaceChildren(...consent(ui, {
      agree: async () => {
        await chrome.storage.local.set({ agreed: true });
        show();
      },
    }));
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Tabs without our page script (other sites, or opened before installing) do not answer.
  const repo = tab && (await chrome.tabs.sendMessage(tab.id, { type: 'which' }).catch(() => null));
  again.hidden = !repo;
  if (!repo) {
    main.replaceChildren(el('p', { textContent: ui.noRepo }));
    return;
  }
  again.disabled = true;
  main.replaceChildren(el('h1', { textContent: `${repo.owner}/${repo.repo}` }), el('p', { textContent: ui.checking }));
  const reply = await send({ type: 'check', ...repo, again: force, tabId: tab.id });
  again.disabled = false;
  const { view } = reply;
  main.className = view?.verdict ?? '';
  main.replaceChildren(
    el('h1', { textContent: view?.name ?? `${repo.owner}/${repo.repo}` }),
    el('p', { className: 'headline', textContent: view?.headline ?? ui.failed }),
    ...(view ? details(view, ui) : []),
  );
  if (force) chrome.tabs.sendMessage(tab.id, { type: 'refresh' }).catch(() => {});
}

main.addEventListener('click', (event) => {
  const target = event.target.closest('a');
  if (!target) return;
  event.preventDefault();
  chrome.tabs.create({ url: target.href });
});
again.addEventListener('click', () => show(true));
$('lang').addEventListener('change', async (event) => {
  await chrome.storage.local.set({ lang: event.target.value });
  show();
});
show();
