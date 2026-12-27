// Pure text analysis of README files. No network, no Node APIs.

const BADGE_HOST = /(?:^|\.)(?:shields\.io|badgen\.net|badge\.fury\.io|codecov\.io|star-history\.com|trendshift\.io)$/i;
// Scripts such as install.ps1 are left out: they are readable source, and honest projects link to them.
const BINARY = /\.(?:exe|msi|msix|zip|rar|7z|dmg|pkg|iso|scr|apk|appimage)(?:$|[?#])/i;
const STORES =
  /(?:^|\.)(?:apps\.apple\.com|play\.google\.com|apps\.microsoft\.com|chromewebstore\.google\.com|addons\.mozilla\.org|npmjs\.com|pypi\.org|crates\.io|hub\.docker\.com|flathub\.org|snapcraft\.io|f-droid\.org|marketplace\.visualstudio\.com)$/i;
const DOWNLOAD_TEXT = /\b(?:download|installer|setup|install (?:now|button))\b|λήψη|κατέβασ|下载|скачать/i;
const INSTALL_TALK = /\b(?:installer|set ?up|downloads?|install(?:ation|s)?)\b/i;
const DESKTOP_TALK = /windows\s*(?:10|11|_10)|\.exe\b|\.msi\b|\.dmg\b|powershell|\bmacos\b/i;

const hostOf = (url) => {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
};

// README text is hostile input, so every pattern here has bounded, non-overlapping
// repeats: matching time stays proportional to the length of the text.
const TARGET = String.raw`\(\s{0,5}<?([^()\s<>]{1,1000})>?(?:\s[^()]{0,300})?\)`;
const IMAGE_LINK = new RegExp(String.raw`\[!\[([^\[\]]{0,300})\]${TARGET}\s{0,5}\]${TARGET}`, 'g');
const TEXT_LINK = new RegExp(String.raw`(?<!!)\[([^\[\]]{0,300})\]${TARGET}`, 'g');
const HTML_TAG = /<[^<>]{1,1000}>/g;
const attribute = (tag, name) => tag.match(new RegExp(String.raw`\b${name}\s{0,5}=\s{0,5}["']([^"']{0,1000})["']`, 'i'))?.[1] ?? '';

export function extractLinks(readme) {
  const links = [];
  const rest = readme.replace(IMAGE_LINK, (_, alt, image, url) => (links.push({ url, text: alt, image }), ' '));
  for (const m of rest.matchAll(TEXT_LINK)) links.push({ url: m[2], text: m[1], image: '' });
  for (const m of rest.matchAll(/<a\s[^<>]{1,1000}>/gi)) {
    const url = attribute(m[0], 'href');
    if (!url) continue;
    const after = rest.slice(m.index + m[0].length, m.index + m[0].length + 2000);
    const end = after.search(/<\/a>/i);
    const inner = end < 0 ? '' : after.slice(0, end);
    const img = inner.match(/<img\s[^<>]{1,1000}>/i)?.[0] ?? '';
    links.push({ url, text: `${attribute(img, 'alt')} ${inner.replace(HTML_TAG, ' ')}`.trim(), image: attribute(img, 'src') });
  }
  return links;
}

/** Where the README sends people who want to download something. */
export function findDownloads(readme, { owner, repo }) {
  const own = `${owner}/${repo}`.toLowerCase();
  const talksInstall = INSTALL_TALK.test(readme) && DESKTOP_TALK.test(readme);
  const outside = new Set();
  const hosts = new Set();
  let releases = false;
  let archiveInRepo = false;

  for (const { url, text, image } of extractLinks(readme)) {
    const absolute = /^https?:\/\//i.test(url);
    if (!absolute) {
      if (!/^(?:#|mailto:)/i.test(url) && BINARY.test(url)) archiveInRepo = true;
      continue;
    }
    const host = hostOf(url);
    const path = url.replace(/^https?:\/\/[^/]+\/?/i, '').toLowerCase();
    if (['github.com', 'www.github.com', 'raw.githubusercontent.com'].includes(host)) {
      if (path.startsWith(`${own}/releases`)) releases = true;
      else if (path.startsWith(`${own}/`) && BINARY.test(url)) archiveInRepo = true;
      continue;
    }
    if (!host || BADGE_HOST.test(host)) continue;
    hosts.add(host);
    if (STORES.test(host)) continue;
    const button = image && !BADGE_HOST.test(hostOf(image)) && talksInstall;
    if (button || DOWNLOAD_TEXT.test(text) || BINARY.test(url)) outside.add(host);
  }
  return { outside: [...outside], hostCount: hosts.size, releases, archiveInRepo };
}

/** Hand-typed badges that claim downloads, installs or ratings. Real ones are computed by the badge service. */
export function findTypedBadges(readme) {
  const found = [];
  const re = /img\.shields\.io\/badge\/(downloads?|installs?|installations?|users|score|rating|reviews?|stars)[-_](\d[^-?)\s"']*)-/gi;
  for (const m of readme.matchAll(re)) {
    let value = m[2];
    try {
      value = decodeURIComponent(value);
    } catch {}
    found.push(`${m[1].toLowerCase()} ${value}`);
  }
  return [...new Set(found)];
}

// "Asks you to turn off your antivirus" in a list of warning signs describes a trick.
// "The installer asks you to turn off your antivirus" is still the trick itself.
const DESCRIBED =
  /(?:^|[|*+\-:,]|\b(?:that|which|who|attackers?|scammers?|malware))\s{0,5}(?:asks?|tells?|urges?|tricks?)\s(?:you|users?|people|victims?)\sto\s$/i;

export function asksToDisableProtection(readme) {
  const re = /\b(?:disable|turn off|deactivate|switch off)\b[^.\n]{0,60}\b(?:anti-?virus|defender|real-?time protection|smartscreen)\b/gi;
  for (const m of readme.matchAll(re)) {
    const line = readme.slice(Math.max(0, m.index - 80), m.index).split('\n').at(-1);
    const refused = /(?:\bnot|\bnever|n['’]t|\bwithout|\bno need to)\b[^.\n]*$/i.test(line.slice(-30));
    if (!refused && !DESCRIBED.test(line)) return true;
  }
  return false;
}

export function hasArchivePassword(readme) {
  return readme
    .split('\n')
    .some((line) => /\b(?:archive|zip|rar|7z|unzip|extract\w*)\b/i.test(line) && /\bpass(?:word)?\b\W{0,6}(?:is\W{0,4})?[:=]\W{0,4}\w{3,}/i.test(line));
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function mentions(readme, fullName) {
  return new RegExp(`(?<![\\w-])${escape(fullName)}(?![\\w-])`, 'i').test(readme);
}

const DISOWN =
  /\b(?:not ours|look-?alikes?|fake|impersonat\w*|impost[eo]rs?|counterfeit|phishing|scams?|malware|malicious|not (?:the )?official|(?:do not|don['’]t|never) (?:download|trust|install))\b/i;

/** True when a README names `fullName` on a line that warns people about it. */
export function disowns(readme, fullName) {
  return readme.split('\n').some((line) => mentions(line, fullName) && DISOWN.test(line));
}

function shingles(text, size = 5) {
  const words = text.toLowerCase().replace(/https?:\/\/\S+/g, ' ').replace(HTML_TAG, ' ').match(/[\p{L}\p{N}]+/gu) ?? [];
  const set = new Set();
  for (let i = 0; i + size <= words.length; i++) set.add(words.slice(i, i + size).join(' '));
  return set;
}

/** Share (0..1) of `text` that also appears in `source`. Too little text gives 0. */
export function copiedShare(text, source) {
  const a = shingles(text);
  const b = shingles(source);
  if (a.size < 60 || b.size < 60) return 0;
  let shared = 0;
  for (const s of a) if (b.has(s)) shared++;
  return shared / a.size;
}
