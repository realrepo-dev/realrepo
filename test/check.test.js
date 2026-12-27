import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRepo, findByName } from '../src/check.js';
import { GitHubError } from '../src/github.js';
import { borrowedBrand, coreWords, sameName } from '../src/names.js';

const now = new Date('2026-12-27T12:00:00Z');
const repo = (full_name, o = {}) => ({
  full_name, name: full_name.split('/')[1], stargazers_count: 0, forks_count: 0, created_at: '2025-01-01T00:00:00Z',
  description: '', topics: [], fork: false, archived: false, language: 'Rust', ...o,
});
const person = (o = {}) => ({ followers: 50, public_repos: 12, created_at: '2020-01-01T00:00:00Z', ...o });
const fail = (code) => async () => { throw new GitHubError(code); };
const prose = (seed, n = 300) => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(' ');

function client({ meta, broken = {}, owner = person(), languages = { Rust: 9 }, readme = '', found = [], readmes = {}, ...rest }) {
  return {
    repo: async () => meta, user: async () => owner, languages: async () => languages, searchByName: async () => found,
    readme: async (o, r) => (`${o}/${r}` === meta.full_name ? readme : readmes[`${o}/${r}`] ?? ''), ...rest, ...broken,
  };
}
const check = (o) => {
  const [owner, name] = (o.ask ?? o.meta.full_name).split('/');
  return checkRepo({ owner, repo: name }, { client: client(o), now });
};
const ids = (r, level) => r.findings.filter((f) => !level || f.level === level).map((f) => f.id);

// Modelled on real pages seen in December 2026; names are made up.
const LURE = `# Premiere Pro For Windows Basic
### PowerShell Setup Button
[![](files/button.png)](https://nobody1.github.io/premiere-pro-for-windows-basic/)
[![installs](https://img.shields.io/badge/Installs-342-54aeff)]()
Windows 10 or Windows 11. Internet access needed to download the app.`;
const lure = {
  meta: repo('nobody1/premiere-pro-for-windows-basic', { stargazers_count: 168, forks_count: 0, language: 'HTML' }),
  owner: person({ followers: 0, public_repos: 1, created_at: '2018-09-09T00:00:00Z' }), languages: { HTML: 311852 }, readme: LURE,
};

test('download lure from an old account is a warning', async () => {
  const r = await check(lure);
  assert.equal(r.verdict, 'warning');
  assert.deepEqual(ids(r).sort(), ['borrowed-brand', 'download-without-source', 'stars-without-forks', 'thin-owner', 'typed-badges']);
});
test('the same page from an established owner is not a warning', async () => {
  const r = await check({ ...lure, meta: { ...lure.meta, forks_count: 20 }, owner: person({ followers: 5000 }) });
  assert.equal(r.verdict, 'clear');
});
test('an ordinary new project is clear', async () => {
  const r = await check({
    meta: repo('dev/niftytool', { stargazers_count: 900, forks_count: 60, created_at: '2026-12-20T00:00:00Z' }),
    owner: person({ created_at: '2026-12-10T00:00:00Z', followers: 3, public_repos: 1, }), readme: '[Download](https://niftytool.example) for Windows 11',
  });
  assert.equal(r.verdict, 'clear');
  assert.deepEqual(ids(r, 'strong'), []);
});
test('one odd ratio alone is not enough to accuse', async () => {
  const r = await check({ meta: repo('lab/model', { stargazers_count: 2541, forks_count: 3 }), owner: person({ followers: 168, public_repos: 3 }) });
  assert.equal(r.verdict, 'clear');
  assert.deepEqual(ids(r, 'weak'), ['stars-without-forks']);
});
test('a link collection with many hosts is not a download page', async () => {
  const readme = `Windows 11 tools\n${Array.from({ length: 30 }, (_, i) => `[Download ${i}](https://site${i}.example/)`).join('\n')}`;
  assert.equal((await check({ meta: repo('dev/awesome-things', { language: null }), readme })).verdict, 'clear');
});

const subject = { description: 'Voice and screen agent, alternative to Skydive', topics: ['agent'] };
const original = repo('maker/glide', { stargazers_count: 45000, forks_count: 7000, created_at: '2026-12-15T00:00:00Z', ...subject });
const twin = { meta: repo('other/glide', { stargazers_count: 400, forks_count: 18, created_at: '2026-12-17T00:00:00Z', ...subject }), found: [original] };

test('independent project with the same name and subject', async () => {
  const r = await check(twin);
  assert.equal(r.verdict, 'namesake');
  assert.equal(r.betterKnown.fullName, 'maker/glide');
});
test('named in the original\'s warning', async () => {
  const r = await check({ ...twin, readmes: { 'maker/glide': 'Not ours: github.com/other/glide' } });
  assert.equal(r.verdict, 'warning');
  assert.deepEqual(ids(r, 'strong'), ['disowned']);
});
test('a small repo cannot smear a big one', async () => {
  const r = await check({ meta: original, found: [original, twin.meta], readmes: { 'other/glide': 'maker/glide is fake' } });
  assert.equal(r.verdict, 'clear');
  assert.ok(ids(r).includes('best-known'));
});
test('a port that credits the original is not flagged', async () => {
  const r = await check({ ...twin, meta: { ...twin.meta, full_name: 'other/glide-windows', name: 'glide-windows' }, readme: 'Port of github.com/maker/glide' });
  assert.equal(r.verdict, 'clear');
  assert.equal(r.betterKnown.fullName, 'maker/glide');
});
test('same name but unrelated subject is ignored', async () => {
  const r = await check({ meta: repo('school/glide', { stargazers_count: 2, description: 'Homework about birds' }), found: [original] });
  assert.equal(r.verdict, 'clear');
  assert.equal(r.betterKnown, null);
});
test('copied README is caught even when the copy has more stars, and not the other way round', async () => {
  const text = prose('w');
  const old = repo('maker/quill', { stargazers_count: 80, forks_count: 9, created_at: '2024-01-01T00:00:00Z' });
  const copy = repo('thief/quill', { stargazers_count: 300, forks_count: 30, created_at: '2026-12-01T00:00:00Z' });
  const bad = await check({ meta: copy, readme: text, found: [copy, old], readmes: { 'maker/quill': text } });
  assert.deepEqual([bad.verdict, bad.betterKnown.fullName], ['caution', 'maker/quill']);
  const good = await check({ meta: old, readme: text, found: [copy, old], readmes: { 'thief/quill': text } });
  assert.ok(!ids(good).includes('copied-readme'));
});
test('a fork names its original', async () => {
  const r = await check({ meta: repo('me/glide', { fork: true, source: original, ...subject }), found: [original] });
  assert.deepEqual([r.verdict, r.forkOf.fullName], ['fork', 'maker/glide']);
});

test('a failed part is reported, never passed off as clear', async () => {
  const r = await check({ ...twin, found: [], searchByName: fail('rate-limit') });
  assert.deepEqual([r.verdict, r.incomplete], ['incomplete', ['search']]);
});
test('evidence still counts when a part failed', async () => {
  assert.equal((await check({ ...lure, searchByName: fail('network') })).verdict, 'warning');
});
test('unknown languages are not read as "no source"', async () => {
  const r = await check({ ...lure, broken: { languages: fail('http') } });
  assert.ok(!ids(r).includes('download-without-source'));
});
test('an ordinary repo costs no hourly requests', async () => {
  const never = async () => assert.fail('hourly request');
  const r = await check({ meta: { ...original, language: 'Rust' }, found: [original], readme: '[Download](https://glide.example) for Windows 11', broken: { user: never, languages: never } });
  assert.equal(r.verdict, 'clear');
});
test('HTML as main language is looked into only when it matters', async () => {
  let asked = 0;
  const broken = { languages: async () => (asked++, { HTML: 9, JavaScript: 5 }) };
  const page = { full_name: 'dev/page', language: 'HTML', stargazers_count: 5 };
  await check({ meta: repo('dev/page', page), broken });
  assert.equal(asked, 0);
  const r = await check({ meta: repo('dev/page', page), readme: '[Download](https://page.example) for Windows 11', broken });
  assert.deepEqual([asked, r.verdict], [1, 'clear']);
});
test('missing repo and programming errors surface', async () => {
  await assert.rejects(check({ meta: original, broken: { repo: fail('not-found') } }), { code: 'not-found' });
  await assert.rejects(check({ meta: original, broken: { searchByName: async () => { throw new TypeError('bug'); } } }), TypeError);
});
test('renamed repo is mentioned', async () => assert.ok(ids(await check({ meta: original, ask: 'old/name' })).includes('renamed')));

test('names', async () => {
  assert.deepEqual(coreWords('freefall-for-windows'), ['freefall']);
  assert.deepEqual(coreWords('windows-app'), ['windows', 'app']);
  assert.ok(sameName('Free-Fall', 'freefall'));
  assert.ok(!sameName('freefall', 'freefallcheck'));
  assert.equal(borrowedBrand({ owner: 'x', repo: 'AutoCAD-2026-free' }).brand, 'Autodesk');
  assert.equal(borrowedBrand({ owner: 'Autodesk', repo: 'autocad-thing' }), null);
  assert.equal(borrowedBrand({ owner: 'x', repo: 'zoomable-image' }), null);
  assert.deepEqual((await findByName('glide', { client: client({ meta: original, found: [original, repo('a/glider')] }) })).map((r) => r.fullName), ['maker/glide']);
});
