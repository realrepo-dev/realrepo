import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTarget } from '../src/parse.js';

const expected = { owner: 'some-one', repo: 'my.tool' };
for (const input of [
  'some-one/my.tool', 'https://github.com/some-one/my.tool', 'http://www.github.com/some-one/my.tool/', 'github.com/some-one/my.tool',
  'https://github.com/some-one/my.tool.git', 'https://github.com/some-one/my.tool/releases/tag/v1?x=1#top', 'git@github.com:some-one/my.tool.git',
  'ssh://git@github.com/some-one/my.tool.git', 'git clone https://github.com/some-one/my.tool', 'gh repo clone some-one/my.tool',
  'https://raw.githubusercontent.com/some-one/my.tool/HEAD/install.sh', 'https://some-one.github.io/my.tool/', '  some-one/my.tool  ',
]) {
  test(`reads ${input.trim()}`, () => assert.deepEqual(parseTarget(input), expected));
}

test('a single word is a project name', () => assert.deepEqual(parseTarget('freefall'), { name: 'freefall' }));
test('a Pages site without a path maps to the account site repo', () =>
  assert.deepEqual(parseTarget('https://some-one.github.io'), { owner: 'some-one', repo: 'some-one.github.io' }));

for (const [input, host] of [
  ['https://github.com.evil.example/a/b', 'github.com.evil.example'], ['https://github.com@evil.example/a/b', 'evil.example'],
  ['https://githud.com/a/b', 'githud.com'], ['githud.com/a/b', 'githud.com'], ['git@evil.example:a/b.git', 'evil.example'],
]) {
  test(`rejects look-alike host ${input}`, () => assert.throws(() => parseTarget(input), { code: 'not-github', detail: host }));
}
for (const input of ['', '   ', 'a/b/c', 'a b/c', '../..', 'a/..', '-a/b', 'https://github.com/onlyowner', 'a/b?x=1', undefined]) {
  test(`rejects ${JSON.stringify(input)}`, () => assert.throws(() => parseTarget(input), { code: 'bad-input' }));
}
