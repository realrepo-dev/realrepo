import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { build } from '../scripts/build-extension.mjs';

const ID = 'our-extension';
const out = join(mkdtempSync(join(tmpdir(), 'realrepo-')), 'extension');
const read = (name) => readFileSync(join(out, name), 'utf8');
const json = (name) => JSON.parse(read(name));

function area() {
  let data = {};
  return {
    clear: () => (data = {}), size: () => Object.keys(data).length,
    get: async (key) => structuredClone(key === null ? data : key in data ? { [key]: data[key] } : {}),
    set: async (more) => void Object.assign(data, structuredClone(more)),
    remove: async (keys) => keys.forEach((k) => delete data[k]),
  };
}
const meta = {
  full_name: 'dev/tool', name: 'tool', language: 'Go', fork: false, stargazers_count: 1234, forks_count: 99,
  created_at: '2024-01-01T00:00:00Z', description: '', topics: [],
};
let listener;
let installed;
const opened = [];
let calls;
let respond;
const badge = {};
const session = area();
const local = area();

before(async () => {
  build(out);
  globalThis.chrome = {
    runtime: { id: ID, onMessage: { addListener: (f) => (listener = f) }, onInstalled: { addListener: (f) => (installed = f) } },
    tabs: { create: async ({ url }) => void opened.push(url) },
    storage: { session, local }, i18n: { getUILanguage: () => 'en-US' },
    action: { setBadgeText: async ({ tabId, text }) => void (badge[tabId] = text), setBadgeBackgroundColor: async () => {} },
  };
  globalThis.fetch = async (url, init) => {
    calls.push(url);
    assert.equal(init.credentials, 'omit');
    // Anything beyond these makes the browser send each request twice.
    assert.ok(Object.keys(init.headers).every((h) => h === 'accept'));
    return respond(url);
  };
  await import(pathToFileURL(join(out, 'background.js')));
});
after(() => rmSync(join(out, '..'), { recursive: true, force: true }));
beforeEach(async () => {
  calls = [];
  session.clear();
  local.clear();
  await local.set({ agreed: true });
  respond = (url) => (url.includes('/search/') ? Response.json({ items: [{ ...meta }] }) : new Response('hello'));
});
const send = (message, sender = { id: ID, tab: { id: 7 } }) => new Promise((resolve) => listener(message, sender, resolve));
const ask = (more = {}) => send({ type: 'check', owner: 'dev', repo: 'tool', ...more });

test('asks for nothing beyond storage and github.com pages', () => {
  const m = json('manifest.json');
  assert.deepEqual(m.permissions, ['storage']);
  assert.equal(m.host_permissions, undefined);
  assert.deepEqual(m.content_scripts.map((c) => c.matches), [['https://github.com/*']]);
  assert.equal(m.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});
test('every file the extension names is in the build', () => {
  const m = json('manifest.json');
  const html = ['popup.html', 'welcome.html'].flatMap((f) => [f, ...[...read(f).matchAll(/(?:src|href)="([^"]+)"/g)].map((x) => x[1])]);
  const imports = ['.', 'core'].flatMap((dir) =>
    readdirSync(join(out, dir)).filter((f) => f.endsWith('.js')).flatMap((f) =>
      [...read(join(dir, f)).matchAll(/from '(\.[^']+)'/g)].map((x) => join(dir, x[1]))));
  const named = [m.background.service_worker, m.action.default_popup, ...m.content_scripts[0].js, ...Object.values(m.icons), ...Object.values(m.action.default_icon), ...html, ...imports];
  assert.ok(imports.length > 8);
  for (const f of named) assert.ok(existsSync(join(out, f)), f);
});
test('store texts exist in both languages and fit the store limits', () => {
  for (const lang of ['en', 'el']) {
    const m = json(`_locales/${lang}/messages.json`);
    assert.ok(m.name.message.length <= 75 && m.description.message.length <= 132, lang);
  }
});
test('nothing writes raw HTML into a page', () => {
  for (const f of ['view.js', 'content.js', 'popup.js', 'welcome.js']) assert.doesNotMatch(read(f), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});

test('sends nothing before the person agrees', async () => {
  local.clear();
  assert.equal((await send({ type: 'words' })).agreed, false);
  assert.equal((await ask()).view, undefined);
  assert.equal((await ask({ again: true })).view, undefined);
  assert.equal(calls.length, 0);
  await local.set({ agreed: true });
  assert.equal((await send({ type: 'words' })).agreed, true);
  assert.equal((await ask()).view.verdict, 'clear');
});
test('explains itself once, on install or on the first update', async () => {
  local.clear();
  await installed({ reason: 'chrome_update' });
  assert.deepEqual(opened, []);
  await installed({ reason: 'install' });
  await installed({ reason: 'update' });
  assert.deepEqual(opened, ['welcome.html']);
});

test('answers in the chosen language', async () => {
  assert.equal((await ask()).view.headline, 'No warning signs found');
  await local.set({ lang: 'el' });
  assert.equal((await ask()).view.headline, 'Δεν βρέθηκαν προειδοποιητικά σημάδια');
});
test('remembers a result, and checks anew only when asked', async () => {
  await ask();
  const first = calls.length;
  await ask({ owner: 'DEV' });
  assert.equal(calls.length, first);
  await ask({ again: true });
  assert.equal(calls.length, 2 * first);
});
test('two pages asking at once share one check', async () => {
  await Promise.all([ask(), ask()]);
  assert.equal(calls.filter((u) => u.includes('/search/')).length, 2);
});
test('keeps a bounded number of results', async () => {
  for (let i = 0; i < 230; i++) await session.set({ [`a/r${i}`]: { at: i, until: 0, outcome: {} } });
  await ask();
  assert.equal(session.size(), 200);
});
test('an unfinished check is reused until the limit ends, then repeated', async () => {
  const reset = Math.floor(Date.now() / 1000) + 30;
  const limited = () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(reset) } });
  respond = (url) => (url.includes('repo%3A') ? Response.json({ items: [{ ...meta }] }) : url.includes('/search/') ? limited() : new Response('hello'));
  const r = await ask();
  assert.deepEqual([r.view.verdict, r.retryAt, badge[7]], ['incomplete', reset * 1000, '?']);
  const count = calls.length;
  await ask();
  assert.equal(calls.length, count);
  const { 'dev/tool': saved } = await session.get('dev/tool');
  await session.set({ 'dev/tool': { ...saved, until: Date.now() - 1 } });
  respond = limited;
  const all = await ask();
  assert.ok(calls.length > count);
  assert.deepEqual([all.view.verdict, all.retryAt], ['error', reset * 1000]);
});
test('a network failure is not remembered', async () => {
  respond = () => { throw new TypeError('offline'); };
  assert.equal((await ask()).view.verdict, 'error');
  assert.equal(session.size(), 0);
});
test('the toolbar badge marks trouble only, and clears', async () => {
  await ask();
  assert.equal(badge[7], '');
  respond = (url) => (url.includes('/search/') ? Response.json({ items: [{ ...meta }] }) : new Response('Disable your antivirus first'));
  const r = await ask({ again: true });
  assert.deepEqual([r.view.verdict, badge[7]], ['caution', '!']);
  await send({ type: 'left' });
  assert.equal(badge[7], '');
});
test('details show every text of a full result', async () => {
  class Node {
    kids = [];
    append(...kids) { this.kids.push(...kids); }
    get all() { return `${this.textContent ?? ''} ${this.kids.map((k) => (typeof k === 'string' ? k : k.all)).join(' ')}`; }
  }
  globalThis.document = { createElement: () => new Node() };
  await import(pathToFileURL(join(out, 'view.js')));
  const item = (text) => ({ level: 'weak', text });
  const r = (name) => ({ name, url: `https://github.com/${name}`, stars: '5 stars' });
  const view = {
    verdict: 'warning', reasons: [item('reason one'), item('reason two')], context: [item('context one')], better: r('real/one'), forkOf: r('orig/one'),
    missing: ['part one'], limit: 'limit text', disclaimer: 'disclaimer text',
  };
  const text = globalThis.realrepoView.details(view, { better: 'Better', forkOf: 'Fork', context: 'Context', missing: 'Missing' }).map((n) => n.all).join(' ');
  for (const part of ['reason one', 'reason two', 'context one', 'real/one', 'orig/one', 'part one', 'limit text', 'disclaimer text']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(text, /\[object|undefined/);
});
test('ignores other senders and bad names', async () => {
  assert.equal(listener({ type: 'check' }, { id: 'someone-else' }, () => assert.fail('answered')), false);
  const quiet = console.error;
  console.error = () => {};
  assert.deepEqual(await ask({ repo: '../../user' }), { failed: true });
  console.error = quiet;
  assert.equal(calls.length, 0);
});
