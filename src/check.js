// Collects evidence about a repo and turns it into a verdict.
// Every finding is { id, level, data }. Levels: strong, weak, info.

import { createClient } from './github.js';
import { borrowedBrand, coreWords, sameName, sharedSubject } from './names.js';
import {
  asksToDisableProtection, copiedShare, disowns, findDownloads, findTypedBadges, hasArchivePassword, mentions,
} from './readme.js';

const DAY = 86_400_000;
const NOT_CODE = new Set(['HTML', 'CSS', 'SCSS', 'Less']);
const daysSince = (date, now) => Math.floor((now - new Date(date)) / DAY);

const summary = (r) => ({
  fullName: r.full_name, url: `https://github.com/${r.full_name}`, stars: r.stargazers_count, forks: r.forks_count,
  createdAt: r.created_at, description: r.description ?? '',
});

function isEstablished(owner, now) {
  if (!owner) return false;
  const { followers = 0, public_repos: repos = 0 } = owner;
  return followers >= 1000 || (followers >= 100 && repos >= 10 && daysSince(owner.created_at, now) >= 730);
}

// GitHub's main language already answers "is there source code?", unless it is HTML or CSS:
// then smaller amounts of real code may sit beside it.
const mainLanguage = (meta) => (!meta.language ? {} : NOT_CODE.has(meta.language) ? null : { [meta.language]: 1 });

function languagesMatter(meta, readme) {
  if (mainLanguage(meta)) return false;
  const [owner, repo] = meta.full_name.split('/');
  const dl = findDownloads(readme ?? '', { owner, repo });
  return dl.outside.length > 0 || dl.releases || borrowedBrand({ owner, repo }) !== null;
}

export function ownFindings({ meta, owner, languages, readme }, now) {
  const out = [];
  const add = (level, id, data = {}) => out.push({ id, level, data });
  const [login, name] = meta.full_name.split('/');
  const stars = meta.stargazers_count;
  const forks = meta.forks_count;
  const established = isEstablished(owner, now);
  const noSource = languages != null && Object.keys(languages).every((l) => NOT_CODE.has(l));

  if (readme) {
    const dl = findDownloads(readme, { owner: login, repo: name });
    // A long list of outside hosts means a link collection, not a download page.
    if (noSource && dl.outside.length && dl.hostCount <= 10) {
      add(established ? 'info' : 'strong', 'download-without-source', { hosts: dl.outside });
    } else if (noSource && dl.releases) {
      add('info', 'release-without-source');
    }
    if (dl.archiveInRepo) add('weak', 'archive-in-repo');
    if (asksToDisableProtection(readme)) add('strong', 'disable-protection');
    if (hasArchivePassword(readme)) add('weak', 'archive-password');
  }
  const brand = noSource ? borrowedBrand({ owner: login, repo: name }) : null;
  if (brand) add('weak', 'borrowed-brand', brand);
  if (stars >= 100 && forks / stars < 0.01) add('weak', 'stars-without-forks', { stars, forks });
  if (owner && stars >= 100 && owner.followers <= 30 && owner.public_repos <= 2) {
    add('weak', 'thin-owner', { login, repos: owner.public_repos, followers: owner.followers });
  }

  const badges = findTypedBadges(readme ?? '');
  if (badges.length) add(established ? 'info' : 'weak', 'typed-badges', { badges });

  // Context only: plenty of honest projects are new, and fake ones often use old accounts.
  const age = daysSince(meta.created_at, now);
  if (age <= 30) add('info', 'new-repo', { days: age });
  if (owner && daysSince(owner.created_at, now) <= 60) add('info', 'new-owner', { days: daysSince(owner.created_at, now) });
  if (meta.archived) add('info', 'archived');
  if (established) add('info', 'established-owner', { login, followers: owner.followers });
  return out;
}

export function compareWithNamesake({ meta, readme }, other, otherReadme) {
  const known = other.stargazers_count >= Math.max(50, 5 * meta.stargazers_count);
  const older = new Date(other.created_at) < new Date(meta.created_at);
  const share = older ? copiedShare(readme ?? '', otherReadme ?? '') : 0;
  const disowned = known && disowns(otherReadme ?? '', meta.full_name);
  const credits = mentions(readme ?? '', other.full_name);
  const related = disowned || credits || share >= 0.15 || sharedSubject(meta, other).length >= 2;
  return { repo: summary(other), known, older, copied: share >= 0.5 ? share : 0, disowned, credits, related };
}

export function decide(findings, { twin = null, fork = null, incomplete = [] } = {}) {
  const count = (level) => findings.filter((f) => f.level === level).length;
  const strong = count('strong');
  const weak = count('weak');
  if (findings.some((f) => f.id === 'disowned') || strong >= 2 || (strong && weak >= 2)) return 'warning';
  if (strong || weak >= 2) return 'caution';
  if (twin) return 'namesake';
  if (incomplete.length) return 'incomplete';
  return fork ? 'fork' : 'clear';
}

export async function checkRepo({ owner, repo }, { client = createClient(), now = new Date() } = {}) {
  const meta = await client.repo(owner, repo);
  const [login, name] = meta.full_name.split('/');
  const incomplete = [];
  let resetAt = null;
  const optional = (part, promise) =>
    promise.catch((err) => {
      if (!err.code) throw err;
      incomplete.push(part);
      resetAt ??= err.resetAt ?? null;
      return null;
    });

  const [readme, found] = await Promise.all([
    optional('readme', client.readme(login, name, { thorough: true })),
    optional('search', client.searchByName(coreWords(name).join(' '))),
  ]);
  const languages = languagesMatter(meta, readme) ? await optional('languages', client.languages(login, name)) : mainLanguage(meta);

  const fork = meta.fork ? summary(meta.source ?? meta.parent) : null;
  const namesakes = (found ?? [])
    .filter((r) => r.full_name !== meta.full_name && r.full_name !== fork?.fullName && r.stargazers_count >= 10 && sameName(r.name, name))
    .slice(0, 3);
  const compared = (
    await Promise.all(
      namesakes.map(async (r) => {
        const text = await optional('namesake-readme', client.readme(...r.full_name.split('/')));
        return compareWithNamesake({ meta, readme }, r, text);
      }),
    )
  ).filter((c) => c.related);

  const disowned = compared.find((c) => c.disowned);
  const copied = compared.find((c) => c.copied);
  const known = compared.find((c) => c.known);
  const best = disowned ?? copied ?? known ?? null;
  const related = [];
  if (disowned) related.push({ id: 'disowned', level: 'strong', data: { by: disowned.repo.fullName } });
  if (copied && !fork) {
    related.push({ id: 'copied-readme', level: 'strong', data: { from: copied.repo.fullName, percent: Math.round(copied.copied * 100) } });
  }
  if (best?.credits && !best.disowned) related.push({ id: 'credits-original', level: 'info', data: { to: best.repo.fullName } });
  if (`${owner}/${repo}`.toLowerCase() !== meta.full_name.toLowerCase()) {
    related.push({ id: 'renamed', level: 'info', data: { from: `${owner}/${repo}`, to: meta.full_name } });
  }

  // The account can only soften or add to other signs, so ask about it only when there are some.
  let own = ownFindings({ meta, owner: null, languages, readme }, now);
  const odd = (list) => list.some((f) => f.level !== 'info');
  if (odd([...own, ...related])) {
    const profile = await optional('owner', client.user(login));
    if (profile) own = ownFindings({ meta, owner: profile, languages, readme }, now);
  }
  const findings = [...related, ...own];
  // Reassuring, so say it only when nothing else looks off.
  if (found && !best && !fork && !odd(findings) && meta.stargazers_count >= 50) findings.push({ id: 'best-known', level: 'info', data: { name } });

  const twin = known && !known.credits ? known : null;
  return {
    repo: summary(meta),
    verdict: decide(findings, { twin, fork, incomplete }),
    findings,
    betterKnown: best?.repo ?? null,
    forkOf: fork,
    incomplete: [...new Set(incomplete)],
    resetAt,
  };
}

export async function findByName(name, { client = createClient() } = {}) {
  const items = await client.searchByName(coreWords(name).join(' '));
  return items.filter((r) => sameName(r.name, name)).slice(0, 5).map(summary);
}
