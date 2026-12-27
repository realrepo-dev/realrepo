import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  asksToDisableProtection, copiedShare, disowns, extractLinks, findDownloads, findTypedBadges, hasArchivePassword, mentions,
} from '../src/readme.js';

const me = { owner: 'acme', repo: 'tool' };

test('extracts text links, image buttons and html links', () => {
  const links = extractLinks('[docs](https://a.example/d "t") [![Get](btn.png)](https://b.example/) <a href="https://c.example"><img src="x.png" alt="Download"></a> ![pic](https://d.example/p.png)');
  assert.deepEqual(links.map((l) => l.url).sort(), ['https://a.example/d', 'https://b.example/', 'https://c.example']);
  assert.equal(links.find((l) => l.url === 'https://c.example').text, 'Download');
});

test('finds an unlabelled download button to a Pages site', () => {
  const d = findDownloads('# Tool for Windows 11\n### PowerShell Setup Button\n[![](files/button.png)](https://acme.github.io/tool/)', me);
  assert.deepEqual(d.outside, ['acme.github.io']);
});
test('a web demo picture is not a download', () =>
  assert.deepEqual(findDownloads('# Shader demo\n[![Demo](demo.gif)](https://acme.github.io/tool/)', me).outside, []));
test('badges, stores and own releases are not outside downloads', () => {
  const d = findDownloads(
    'Install on Windows 11\n[![Downloads](https://img.shields.io/x)](https://img.shields.io/y) [Download](https://apps.apple.com/app/1) [Download](https://github.com/acme/tool/releases/latest)', me);
  assert.deepEqual([d.outside, d.releases, d.archiveInRepo], [[], true, false]);
});
test('sees an archive kept inside the repo', () => {
  assert.equal(findDownloads('[Get it](https://github.com/acme/tool/raw/main/docs/tool_v2.zip)', me).archiveInRepo, true);
  assert.equal(findDownloads('[Get it](docs/tool_v2.zip)', me).archiveInRepo, true);
  assert.equal(findDownloads('[Guide](docs/zip.md)', me).archiveInRepo, false);
  assert.equal(findDownloads('[Script](https://github.com/acme/tool/blob/main/install.ps1)', me).archiveInRepo, false);
});

test('finds hand-typed numbers, ignores computed badges', () => {
  assert.deepEqual(
    findTypedBadges('https://img.shields.io/badge/DOWNLOADS-1027-6366f1?x https://img.shields.io/badge/SCORE-5.0%2F5-f59e0b https://img.shields.io/github/stars/a/b https://img.shields.io/badge/license-MIT-blue'),
    ['downloads 1027', 'score 5.0/5']);
  assert.deepEqual(findTypedBadges('https://img.shields.io/badge/score-%E0%A4%A-red'), []);
});

test('disable-protection needs an actual instruction', () => {
  assert.equal(asksToDisableProtection('1. Disable your antivirus before running'), true);
  assert.equal(asksToDisableProtection('Turn off Windows Defender real-time protection'), true);
  assert.equal(asksToDisableProtection('Never disable your antivirus.'), false);
  assert.equal(asksToDisableProtection('You do not need to disable Windows Defender'), false);
  assert.equal(asksToDisableProtection('Disable telemetry. Works with any antivirus'), false);
  assert.equal(asksToDisableProtection('| Strong signs |\n| Asks you to turn off your antivirus | |'), false);
  assert.equal(asksToDisableProtection('- Tells users to disable Windows Defender'), false);
  assert.equal(asksToDisableProtection('Beware of repos that ask you to disable your antivirus.'), false);
  assert.equal(asksToDisableProtection('The installer asks you to turn off your antivirus'), true);
  assert.equal(asksToDisableProtection('- Asks you to turn off your antivirus\n\n1. Turn off your antivirus'), true);
});
test('archive password', () => {
  assert.equal(hasArchivePassword('Archive password: 2026'), true);
  assert.equal(hasArchivePassword('Extract the zip (password: `github`)'), true);
  assert.equal(hasArchivePassword('Supports password protected zip files'), false);
  assert.equal(hasArchivePassword('db password: secret'), false);
});

test('disowns needs the name and the warning on one line', () => {
  assert.equal(disowns('> Not ours: tool.example and look-alike repos such as github.com/bad/tool. Do not trust them.', 'bad/tool'), true);
  assert.equal(disowns('Thanks to bad/tool!\nDo not download from elsewhere.', 'bad/tool'), false);
  assert.equal(disowns('Fake: github.com/bad/tool-two', 'bad/tool'), false);
});
test('mentions respects name boundaries', () => {
  assert.equal(mentions('see github.com/Acme/Tool.', 'acme/tool'), true);
  assert.equal(mentions('see github.com/acme/toolbox', 'acme/tool'), false);
});
test('copiedShare', () => {
  const words = (p, n) => Array.from({ length: n }, (_, i) => `${p}${i}`).join(' ');
  assert.equal(copiedShare(words('a', 200), words('a', 200)), 1);
  assert.equal(copiedShare(words('a', 200), words('b', 200)), 0);
  assert.equal(copiedShare(words('a', 20), words('a', 20)), 0, 'too short to judge');
});
test('hostile input does not hang the patterns', () => {
  const parsers = [
    extractLinks, (s) => findDownloads(s, me), findTypedBadges, asksToDisableProtection, hasArchivePassword,
    (s) => disowns(s, 'acme/tool'), (s) => copiedShare(s, s),
  ];
  const pieces = [
    '[![', '[![a](b', '[', '[](', '![', '<', '<a ', '<a href="x">', '<a href="x"', '<img ', '(', ' ', 'disable ', 'zip password ',
    'https://', 'windows ', 'acme/tool ', 'img.shields.io/badge/downloads-1',
  ];
  for (const piece of pieces) {
    const text = piece.repeat(Math.floor(200_000 / piece.length));
    parsers.forEach((parse, i) => {
      const start = performance.now();
      parse(text);
      const ms = performance.now() - start;
      assert.ok(ms < 1500, `parser ${i} took ${Math.round(ms)} ms on ${JSON.stringify(piece)}`);
    });
  }
});
test('our own README does not look like a trick', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const name of ['README.md', 'README.el.md']) {
    const text = await readFile(new URL(`../${name}`, import.meta.url), 'utf8');
    assert.equal(asksToDisableProtection(text), false, name);
    assert.equal(hasArchivePassword(text), false, name);
    assert.deepEqual(findTypedBadges(text), [], name);
    assert.deepEqual(findDownloads(text, { owner: 'realrepo-dev', repo: 'realrepo' }).outside, [], name);
  }
});
