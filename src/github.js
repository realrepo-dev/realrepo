// The only module that touches the network. It talks to api.github.com and
// raw.githubusercontent.com, and only ever reads text and metadata.

const API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';
const README_NAMES = ['README.md', 'readme.md', 'Readme.md', 'README.rst', '.github/README.md', 'docs/README.md'];
const MAX_README = 200_000;

export class GitHubError extends Error {
  constructor(code, { resetAt = null, status = null } = {}) {
    super(code);
    this.code = code; // not-found | rate-limit | bad-token | certificate | network | http
    this.resetAt = resetAt;
    this.status = status;
  }
}

// Without a token GitHub allows 60 API requests an hour, but searches have their own
// limit of 10 a minute. So searches come first, and the hourly budget is kept for
// repos that already look odd.
// In a browser leave `headers` empty: any extra one doubles every request with a permission check.
export function createClient({ token = '', headers: extra = {}, fetch = globalThis.fetch, timeoutMs = 15_000 } = {}) {

  async function request(url, headers) {
    try {
      return await fetch(url, { headers, credentials: 'omit', signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      throw new GitHubError(/CERT|SIGNATURE|ISSUER/.test(err.cause?.code ?? '') ? 'certificate' : 'network');
    }
  }

  async function body(response, kind) {
    try {
      return await response[kind]();
    } catch {
      throw new GitHubError('network');
    }
  }

  async function api(path, accept = 'application/vnd.github+json') {
    const headers = { accept, ...extra };
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await request(API + path, headers);
    if (res.ok) return res;
    const { status } = res;
    if (status === 404 || status === 451) throw new GitHubError('not-found', { status });
    if (status === 401) throw new GitHubError('bad-token', { status });
    const retryAfter = Number(res.headers.get('retry-after'));
    if (status === 429 || (status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || retryAfter))) {
      const reset = Number(res.headers.get('x-ratelimit-reset'));
      const resetAt = retryAfter ? new Date(Date.now() + retryAfter * 1000) : reset ? new Date(reset * 1000) : null;
      throw new GitHubError('rate-limit', { status, resetAt });
    }
    throw new GitHubError('http', { status });
  }

  const json = async (path) => body(await api(path), 'json');

  return {
    async repo(owner, repo) {
      let limited = null;
      try {
        const q = encodeURIComponent(`repo:${owner}/${repo} fork:true`);
        const { items = [] } = await json(`/search/repositories?q=${q}`);
        const hit = items.find((r) => r.full_name.toLowerCase() === `${owner}/${repo}`.toLowerCase());
        // Search does not say what a fork was forked from.
        if (hit && !hit.fork) return hit;
      } catch (err) {
        if (err.code === 'rate-limit') limited = err;
        else if (err.code !== 'http') throw err;
      }
      try {
        return await json(`/repos/${owner}/${repo}`);
      } catch (err) {
        // The search limit ends within a minute, the hourly one may not.
        throw err.code === 'rate-limit' && limited ? limited : err;
      }
    },
    user: (login) => json(`/users/${login}`),
    languages: (owner, repo) => json(`/repos/${owner}/${repo}/languages`),
    async searchByName(words) {
      const q = encodeURIComponent(`${words} in:name`);
      return (await json(`/search/repositories?q=${q}&sort=stars&order=desc&per_page=30`)).items ?? [];
    },
    // The raw host does not count against the API limit, so try it first.
    async readme(owner, repo, { thorough = false } = {}) {
      for (const name of README_NAMES) {
        const res = await request(`${RAW}/${owner}/${repo}/HEAD/${name}`, {});
        if (res.ok) return (await body(res, 'text')).slice(0, MAX_README);
        if (res.status !== 404) throw new GitHubError(res.status === 429 ? 'rate-limit' : 'http', { status: res.status });
      }
      if (!thorough) return '';
      try {
        const res = await api(`/repos/${owner}/${repo}/readme`, 'application/vnd.github.raw+json');
        return (await body(res, 'text')).slice(0, MAX_README);
      } catch (err) {
        if (err.code === 'not-found') return '';
        throw err;
      }
    },
  };
}
