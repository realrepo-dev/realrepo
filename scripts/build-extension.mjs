// Puts the extension together in dist/extension: its own files plus the shared rules from src/.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SHARED = ['check', 'github', 'messages', 'names', 'parse', 'present', 'readme'];
const root = fileURLToPath(new URL('..', import.meta.url));

export function build(out) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(`${out}/core`, { recursive: true });
  cpSync(`${root}/extension`, out, { recursive: true });
  for (const name of SHARED) cpSync(`${root}/src/${name}.js`, `${out}/core/${name}.js`);
  const manifest = JSON.parse(readFileSync(`${out}/manifest.json`, 'utf8'));
  manifest.version = JSON.parse(readFileSync(`${root}/package.json`, 'utf8')).version;
  writeFileSync(`${out}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  build(`${root}/dist/extension`);
  console.log('dist/extension is ready');
}
