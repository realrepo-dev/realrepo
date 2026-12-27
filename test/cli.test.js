import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { trustSystemCertificates } from '../src/certificates.js';
import { run } from '../src/cli.js';
import { messages } from '../src/messages.js';

const meta = {
  full_name: 'dev/tool', name: 'tool', language: 'Go', fork: false, stargazers_count: 1234, forks_count: 99, created_at: '2024-01-01T00:00:00Z', description: 'x', topics: [],
};
function fakeFetch(routes = {}) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, headers: init.headers });
    const path = url.replace('https://api.github.com', '');
    const key = Object.keys(routes).find((k) => path.startsWith(k));
    if (key) return routes[key]();
    if (path === '/repos/dev/tool') return Response.json(meta);
    if (path.startsWith('/users/')) return Response.json({ followers: 40, public_repos: 9, created_at: '2020-01-01T00:00:00Z' });
    if (path.endsWith('/languages')) return Response.json({ Go: 1 });
    if (path.startsWith('/search/')) return Response.json({ items: [meta] });
    return new Response('hello', { status: 200 });
  };
  return { fetch, calls };
}
async function cli(argv, { routes, env = {} } = {}) {
  const { fetch, calls } = fakeFetch(routes);
  let out = '';
  let err = '';
  const code = await run(argv, { env, fetch, now: new Date('2026-12-27'), stdout: { write: (s) => (out += s) }, stderr: { write: (s) => (err += s) } });
  return { code, out, err, calls };
}
const limited = () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798400356' } });

test('both languages cover the same messages', () => {
  const shape = (o) => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? shape(v).map((s) => `${k}.${s}`) : [`${k}:${typeof v}`])).sort();
  assert.deepEqual(shape(messages.el), shape(messages.en));
});
test('clear result in both languages', async () => {
  const en = await cli(['dev/tool', '--lang', 'en']);
  assert.equal(en.code, 0);
  assert.match(en.out, /No warning signs found[\s\S]*does not mean the software is safe/);
  assert.match((await cli(['dev/tool', '--lang', 'el'])).out, /Δεν βρέθηκαν προειδοποιητικά σημάδια/);
});
test('json output', async () => {
  const r = await cli(['https://github.com/dev/tool', '--json']);
  assert.equal(JSON.parse(r.out).verdict, 'clear');
});
test('a pasted git clone line works', async () => assert.equal((await cli(['git', 'clone', 'https://github.com/dev/tool'])).code, 0));
test('name lookup', async () => assert.match((await cli(['tool', '--lang', 'en'])).out, /dev\/tool {2}1,234 stars/));
test('the token goes to the API only', async () => {
  const { calls } = await cli(['dev/tool'], { env: { GITHUB_TOKEN: 'test-token' } });
  assert.ok(calls.some((c) => c.headers.authorization === 'Bearer test-token'));
  assert.ok(calls.filter((c) => c.headers.authorization).every((c) => c.url.startsWith('https://api.github.com/')));
});
test('an ordinary check uses two searches and no hourly request', async () => {
  const { calls } = await cli(['dev/tool']);
  assert.deepEqual(calls.filter((c) => c.url.includes('api.github.com')).map((c) => new URL(c.url).pathname), ['/search/repositories', '/search/repositories']);
});
test('a fork is looked up in full, to learn its original', async () => {
  const fork = { ...meta, fork: true };
  const r = await cli(['dev/tool', '--json'], { routes: {
    '/search/': () => Response.json({ items: [fork] }), '/repos/dev/tool': () => Response.json({ ...fork, source: { ...meta, full_name: 'orig/tool' } }) } });
  assert.equal(JSON.parse(r.out).forkOf.fullName, 'orig/tool');
});
test('only GitHub hosts are contacted', async () => {
  const { calls } = await cli(['dev/tool']);
  assert.deepEqual([...new Set(calls.map((c) => new URL(c.url).host))].sort(), ['api.github.com', 'raw.githubusercontent.com']);
});
test('errors exit with 3 and explain themselves', async () => {
  const notFound = () => new Response('{}', { status: 404 });
  assert.match((await cli(['dev/tool', '--lang', 'en'], { routes: { '/search/': () => new Response('{}', { status: 422 }), '/repos/dev/tool': notFound } })).err, /does not exist/);
  const r = await cli(['dev/tool', '--lang', 'en'], { routes: { '/search/': limited, '/repos/dev/tool': limited } });
  assert.equal(r.code, 3);
  assert.match(r.err, /limit was reached.*Try again after.*GITHUB_TOKEN/);
  assert.match((await cli(['https://githud.com/a/b', '--lang', 'en'])).err, /githud\.com, not to github\.com/);
  for (const bad of [[], ['--nope'], ['dev/tool', '--lang', 'xx']]) assert.equal((await cli(bad)).code, 3);
});
test('the retry time reads cleanly in Greek', async () => {
  const r = await cli(['dev/tool', '--lang', 'el'], { routes: { '/search/': limited, '/repos/dev/tool': limited } });
  assert.match(r.err, /μετά τις \d\d:\d\d\. Όρισε/);
});
test('an unverified connection is explained, not called a network problem', async () => {
  const broken = () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' } }); };
  const r = await cli(['dev/tool', '--lang', 'en'], { routes: { '/search/': broken } });
  assert.equal(r.code, 3);
  assert.match(r.err, /could not be verified.*NODE_USE_SYSTEM_CA/);
});
test('system certificates are added to the default ones, never replace them', () => {
  let set;
  const tls = { getCACertificates: (kind) => (kind === 'system' ? ['b', 'c'] : ['a', 'b']), setDefaultCACertificates: (list) => (set = list) };
  assert.equal(trustSystemCertificates(tls), true);
  assert.deepEqual(set, ['a', 'b', 'c']);
  assert.equal(trustSystemCertificates({}), false);
});
test('a search limit gives an incomplete result, not a clear one', async () => {
  const r = await cli(['dev/tool', '--lang', 'en'], { routes: { '/search/': limited } });
  assert.equal(r.code, 3);
  assert.match(r.out, /could not be completed[\s\S]*projects with the same name/);
});
test('control characters from GitHub never reach the terminal', async () => {
  const evil = { ...meta, description: '\u001b[2J\u202eevil' };
  const r = await cli(['tool'], { routes: { '/search/': () => Response.json({ items: [evil] }) } });
  assert.doesNotMatch(r.out, /[\u001b\u202e]/);
});
test('the installed command starts', async () => {
  const bin = fileURLToPath(new URL('../bin/realrepo.js', import.meta.url));
  const { stdout } = await promisify(execFile)(process.execPath, [bin, '--help', '--lang', 'en']);
  assert.match(stdout, /is this GitHub repo the real one/);
});
