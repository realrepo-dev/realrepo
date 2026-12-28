// Runs the checks. Pages never talk to GitHub's API themselves: they ask this script,
// which remembers answers so that moving around a repo does not repeat the check.

import { checkRepo } from './core/check.js';
import { createClient } from './core/github.js';
import { messages } from './core/messages.js';
import { parseTarget } from './core/parse.js';
import { errorText, present } from './core/present.js';

const KEEP_MS = 6 * 60 * 60 * 1000;
const KEEP_MAX = 200;
const BADGE = { warning: ['!', '#c62828'], caution: ['!', '#b45309'], namesake: ['!', '#b45309'], incomplete: ['?', '#64748b'] };

const client = createClient();
const running = new Map();

async function agreed() {
  return (await chrome.storage.local.get('agreed')).agreed === true;
}

// Nothing is sent anywhere until the person has read what is sent and agreed.
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason !== 'install' && reason !== 'update') return;
  if ((await chrome.storage.local.get('asked')).asked) return;
  await chrome.storage.local.set({ asked: true });
  await chrome.tabs.create({ url: 'welcome.html' });
});

async function language() {
  const { lang } = await chrome.storage.local.get('lang');
  return lang in messages ? lang : chrome.i18n.getUILanguage().startsWith('el') ? 'el' : 'en';
}

// Session storage lives in memory and is gone when the browser closes, so no history is left behind.
async function remember(key, outcome, until) {
  const all = await chrome.storage.session.get(null);
  const old = Object.entries(all).sort((a, b) => a[1].at - b[1].at).slice(0, Math.max(0, Object.keys(all).length - KEEP_MAX + 1));
  if (old.length) await chrome.storage.session.remove(old.map(([k]) => k));
  await chrome.storage.session.set({ [key]: { at: Date.now(), until, outcome } });
}

async function lookUp(target) {
  try {
    const result = await checkRepo(target, { client });
    return { result: { ...result, resetAt: result.resetAt?.getTime() ?? null }, resetAt: result.resetAt?.getTime() ?? null };
  } catch (err) {
    if (!messages.en.error[err.code]) throw err;
    return { error: err.code, resetAt: err.resetAt?.getTime() ?? null };
  }
}

/** How long an answer stays useful. One cut short by a limit is reused until that limit ends. */
function usefulUntil({ result, resetAt }) {
  if (resetAt) return resetAt;
  return result && !result.incomplete.length ? Date.now() + KEEP_MS : 0;
}

async function check({ owner, repo }, again) {
  const key = `${owner}/${repo}`.toLowerCase();
  const saved = (await chrome.storage.session.get(key))[key];
  if (saved && !again && Date.now() < saved.until) return saved.outcome;
  if (!running.has(key)) {
    running.set(key, lookUp({ owner, repo }).then(async (outcome) => {
      const until = usefulUntil(outcome);
      if (until) await remember(key, outcome, until);
      return outcome;
    }).finally(() => running.delete(key)));
  }
  return running.get(key);
}

async function answer(message, sender) {
  const lang = await language();
  const ui = { ...messages[lang].ui, ...messages[lang].extension };
  if (message.type === 'words') return { lang, ui, agreed: await agreed() };
  if (message.type === 'left') {
    if (sender.tab) await chrome.action.setBadgeText({ tabId: sender.tab.id, text: '' });
    return {};
  }
  if (message.type !== 'check') return {};
  if (!(await agreed())) return { lang, ui };

  const target = parseTarget(`${message.owner}/${message.repo}`);
  const { result, error, resetAt } = await check(target, message.again === true);
  const view = result
    ? present(result, lang)
    : { name: `${target.owner}/${target.repo}`, verdict: 'error', headline: errorText(lang, error, { resetAt }) };
  const tabId = sender.tab?.id ?? message.tabId;
  if (Number.isInteger(tabId)) {
    const [text, color] = BADGE[view.verdict] ?? ['', '#64748b'];
    // The tab may have been closed while the check was running.
    await chrome.action.setBadgeBackgroundColor({ tabId, color }).catch(() => {});
    await chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  }
  return { lang, ui, view, retryAt: resetAt };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return false;
  answer(message, sender).then(reply, (err) => {
    console.error(err);
    reply({ failed: true });
  });
  return true;
});
