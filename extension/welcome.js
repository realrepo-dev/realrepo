// Opens once after installing: says what is sent and where, and asks before anything is.

const { el, consent } = globalThis.realrepoView;
const $ = (id) => document.getElementById(id);

async function show() {
  const { lang, ui, agreed } = await chrome.runtime.sendMessage({ type: 'words' });
  document.documentElement.lang = lang;
  $('lang').value = lang;
  $('language').textContent = ui.language;
  const say = (title, text) => $('main').replaceChildren(el('h1', { className: 'title', textContent: title }), el('p', { textContent: text }));
  if (agreed) return say(ui.ready, ui.readyText);
  $('main').replaceChildren(...consent(ui, {
    agree: async () => {
      await chrome.storage.local.set({ agreed: true });
      show();
    },
    later: () => say(ui.off, ui.offText),
  }));
}

$('lang').addEventListener('change', async (event) => {
  await chrome.storage.local.set({ lang: event.target.value });
  show();
});
show();
