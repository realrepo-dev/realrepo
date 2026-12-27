// Turns whatever the user pasted into { owner, repo } or { name }.

const OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;

export class InputError extends Error {
  constructor(code, detail = '') {
    super(`${code}: ${detail}`);
    this.code = code;
    this.detail = detail;
  }
}

function pair(owner, repo, input) {
  const name = (repo ?? '').replace(/\.git$/i, '');
  if (!OWNER.test(owner ?? '') || !REPO.test(name) || name === '.' || name === '..') {
    throw new InputError('bad-input', input);
  }
  return { owner, repo: name };
}

export function parseTarget(raw) {
  const input = String(raw ?? '').trim();
  const text = input.replace(/^(?:git|gh\s+repo)\s+clone\s+/i, '').trim();
  if (!text) throw new InputError('bad-input', input);

  const ssh = text.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/]([^/]+)\/([^/\s]+)\/?$/i);
  if (ssh) {
    if (ssh[1].toLowerCase() !== 'github.com') throw new InputError('not-github', ssh[1]);
    return pair(ssh[2], ssh[3], input);
  }

  const looksLikeUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^[^/\s]+\.[a-z]{2,}\//i.test(text);
  if (looksLikeUrl) {
    let url;
    try {
      url = new URL(text.includes('://') ? text : `https://${text}`);
    } catch {
      throw new InputError('bad-input', input);
    }
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);
    if (['github.com', 'www.github.com', 'raw.githubusercontent.com', 'codeload.github.com'].includes(host)) {
      return pair(parts[0], parts[1], input);
    }
    // A GitHub Pages site belongs to the account in its host name.
    if (host.endsWith('.github.io') && host.split('.').length === 3) {
      return pair(host.split('.')[0], parts[0] ?? host, input);
    }
    throw new InputError('not-github', host);
  }

  const parts = text.split('/');
  if (parts.length === 2) return pair(parts[0], parts[1], input);
  if (parts.length === 1 && REPO.test(text)) return { name: text };
  throw new InputError('bad-input', input);
}
