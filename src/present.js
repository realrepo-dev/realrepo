// Turns a check result into display-ready text. Shared by the command line and the browser extension.

import { messages } from './messages.js';

// Repo text is untrusted: drop control, zero-width and text-direction characters.
export const clean = (s) =>
  String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').trim();

export function limitText(lang, resetAt) {
  const t = messages[lang];
  if (!resetAt) return t.error['rate-limit']();
  const time = new Date(resetAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${t.error['rate-limit']()} ${t.ui.retry(time)}`;
}

export const errorText = (lang, code, { detail = '', resetAt = null } = {}) =>
  code === 'rate-limit' ? limitText(lang, resetAt) : messages[lang].error[code](clean(detail));

export function present(result, lang) {
  const t = messages[lang];
  const n = (v) => new Intl.NumberFormat(lang).format(v);
  const pick = (level) => result.findings.filter((f) => f.level === level).map((f) => ({ level, text: clean(t.finding[f.id](f.data, n)) }));
  const link = (r) => r && { name: clean(r.fullName), url: clean(r.url), stars: `${n(r.stars)} ${t.ui.stars}` };
  return {
    name: clean(result.repo.fullName),
    verdict: result.verdict,
    headline: t.verdict[result.verdict],
    reasons: [...pick('strong'), ...pick('weak')],
    context: pick('info'),
    better: link(result.betterKnown),
    forkOf: link(result.forkOf),
    missing: result.incomplete.map((p) => t.part[p]),
    limit: result.resetAt ? limitText(lang, result.resetAt) : '',
    disclaimer: t.ui.disclaimer,
  };
}
