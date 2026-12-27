import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { checkRepo, findByName } from './check.js';
import { createClient } from './github.js';
import { LANGS, messages } from './messages.js';
import { parseTarget } from './parse.js';
import { clean, errorText, limitText, present } from './present.js';

const EXIT = { clear: 0, fork: 0, caution: 1, namesake: 1, warning: 2, incomplete: 3 };
const STYLE = { warning: '1;31', caution: '1;33', namesake: '1;33', incomplete: '1;33', fork: '1;36', clear: '1;32' };
const MARK = { strong: ['x', '31'], weak: ['!', '33'], info: ['-', '2'] };

const systemLang = () => (Intl.DateTimeFormat().resolvedOptions().locale.startsWith('el') ? 'el' : 'en');

export function formatReport(result, { lang, paint }) {
  const { ui } = messages[lang];
  const view = present(result, lang);
  const lines = ['', `  ${paint('1', view.name)}`, '', `  ${paint(STYLE[view.verdict], view.headline)}`];
  const list = (title, items) => {
    if (items.length) lines.push('', `  ${title}:`, ...items.map((i) => `  ${paint(MARK[i.level][1], MARK[i.level][0])} ${i.text}`));
  };
  const project = (title, r) => {
    if (r) lines.push('', `  ${title}:`, `    ${paint('1', r.name)}  ${r.stars}`, `    ${r.url}`);
  };
  list(ui.why, view.reasons);
  project(ui.better, view.better);
  project(ui.forkOf, view.forkOf);
  list(ui.context, view.context);
  if (view.missing.length) lines.push('', `  ${ui.missing}: ${view.missing.join(', ')}`);
  lines.push('', `  ${paint('2', view.disclaimer)}`, '');
  return lines.join('\n');
}

export async function run(argv, { env = process.env, stdout = process.stdout, stderr = process.stderr, fetch, now } = {}) {
  let values = {};
  let positionals = [];
  let usage = '';
  try {
    ({ values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' }, lang: { type: 'string' }, 'no-color': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
      },
    }));
    if (values.lang && !LANGS.includes(values.lang)) usage = `--lang: ${LANGS.join(' | ')}`;
  } catch (err) {
    usage = err.message;
  }
  const lang = LANGS.includes(values.lang) ? values.lang : systemLang();
  const t = messages[lang];
  const out = (s) => stdout.write(`${s}\n`);

  if (usage) {
    stderr.write(`${clean(usage)}\n\n${t.help}\n`);
    return 3;
  }
  if (values.version) {
    out(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
    return 0;
  }
  if (values.help) {
    out(t.help);
    return 0;
  }
  if (positionals.length === 0) {
    stderr.write(`${t.help}\n`);
    return 3;
  }

  const color = stdout.isTTY && !values['no-color'] && !env.NO_COLOR;
  const paint = (code, s) => (color ? `\u001b[${code}m${s}\u001b[0m` : s);
  const tokenHint = env.GITHUB_TOKEN ? '' : ` ${t.ui.token}`;

  try {
    // Joining lets people paste a whole "git clone <url>" line.
    const target = parseTarget(positionals.join(' '));
    const client = createClient({ token: env.GITHUB_TOKEN, headers: { 'user-agent': 'realrepo-cli', 'x-github-api-version': '2022-11-28' }, ...(fetch && { fetch }) });

    if (target.name) {
      const found = await findByName(target.name, { client });
      if (values.json) out(JSON.stringify({ name: target.name, repos: found }, null, 2));
      else if (!found.length) out(t.ui.nameNone(clean(target.name)));
      else {
        out(`\n  ${t.ui.nameTitle(clean(target.name))}:\n`);
        for (const r of found) {
          out(`  ${paint('1', clean(r.fullName))}  ${new Intl.NumberFormat(lang).format(r.stars)} ${t.ui.stars}, ${r.createdAt.slice(0, 10)}`);
          if (r.description) out(`    ${clean(r.description).slice(0, 100)}`);
        }
        out(`\n  ${t.ui.nameHint}\n  realrepo ${clean(found[0].fullName)}\n`);
      }
      return 0;
    }

    const result = await checkRepo(target, { client, ...(now && { now }) });
    out(values.json ? JSON.stringify(result, null, 2) : formatReport(result, { lang, paint }));
    if (result.resetAt && !values.json) out(`  ${limitText(lang, result.resetAt)}${tokenHint}\n`);
    return EXIT[result.verdict];
  } catch (err) {
    if (!t.error[err.code]) throw err;
    const text = errorText(lang, err.code, err) + (err.code === 'rate-limit' ? tokenHint : '');
    if (values.json) out(JSON.stringify({ error: err.code, message: text }, null, 2));
    else stderr.write(`${text}\n`);
    return 3;
  }
}
