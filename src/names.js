// Name comparison and the short list of brands that fake repos like to borrow.

const FILLER = new Set(
  'windows win win10 win11 mac macos osx linux android ios app free pro full version latest official download downloads setup installer install portable release basic edition for the x64 x86 64bit crack cracked activated'.split(' '),
);
const GENERIC = new Set(
  `a an and are as at by can for from in into is it its of on or that the this to with without your you our we all any more most
   open source opensource free fast simple easy new best modern lightweight powerful official project tool tools app apps application
   library framework software based using use used run runs works work built build make made support supports github windows macos mac linux
   android ios desktop web python rust javascript typescript java go c cpp mit version latest one no not also like just`.split(/\s+/),
);

const tokens = (name) => name.toLowerCase().split(/[-_.\s]+/).filter(Boolean);
const squash = (name) => tokens(name).join('');

/** "freefall-for-windows" -> ["freefall"] */
export function coreWords(name) {
  const all = tokens(name);
  const core = all.filter((t) => !FILLER.has(t) && !/^20\d\d$/.test(t));
  return core.length ? core : all;
}

export const sameName = (a, b) => squash(a) === squash(b) || coreWords(a).join('') === coreWords(b).join('');

/** Do two repos seem to be about the same thing, going by description and topics? */
export function sharedSubject(a, b) {
  const name = new Set([...tokens(a.name), ...tokens(b.name), squash(a.name), squash(b.name)]);
  const words = (r) =>
    new Set(
      `${r.description ?? ''} ${(r.topics ?? []).join(' ')}`
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu)
        ?.filter((w) => w.length > 2 && !GENERIC.has(w) && !name.has(w)) ?? [],
    );
  const left = words(a);
  return [...words(b)].filter((w) => left.has(w));
}

const BRANDS = [
  ['Adobe', 'adobe.com', /adobe|premiere-?pro|photoshop|after-?effects|lightroom|acrobat/, ['adobe']],
  ['Autodesk', 'autodesk.com', /autodesk|autocad|3ds-?max|\brevit\b/, ['autodesk']],
  ['OpenAI', 'openai.com', /chatgpt|\bopenai\b/, ['openai']],
  ['Anthropic', 'claude.ai', /claude-(?:desktop|app|code)\b/, ['anthropics']],
  ['Docker', 'docker.com', /docker-desktop/, ['docker']],
  ['GitHub', 'desktop.github.com', /github-desktop/, ['desktop', 'github']],
  ['VMware', 'vmware.com', /vmware/, ['vmware']],
  ['Zoom', 'zoom.us', /^zoom(?:-(?:client|meetings?|workplace|desktop|download|app|for|windows))|^zoom$/, ['zoom']],
  ['Epic Games', 'epicgames.com', /epic-?games/, ['epicgames']],
  ['Discord', 'discord.com', /^discord(?:-(?:app|client|desktop|download|for|windows))?$/, ['discord']],
  ['Microsoft', 'microsoft.com', /microsoft-?office|office-?365|ms-?office/, ['microsoft']],
];

/** The company whose product this repo is named after, unless the repo is that company's own. */
export function borrowedBrand({ owner, repo }) {
  const name = tokens(repo).join('-');
  const hit = BRANDS.find(([, , re]) => re.test(name));
  return hit && !hit[3].includes(owner.toLowerCase()) ? { brand: hit[0], site: hit[1] } : null;
}
