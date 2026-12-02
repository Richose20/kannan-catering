// Read-only parity checks adapted to this import's mobile/ and backend/ layout.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const old = '.migration-backup/mobile';
const app = 'artifacts/kannan-mobile';
const backend = 'artifacts/api-server';
const read = (p) => fs.readFileSync(p, 'utf8');
const json = (p) => JSON.parse(read(p));
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
function same(a, b) {
  assert.ok(fs.readFileSync(a).equals(fs.readFileSync(b)), `Changed original: ${a}`);
}
function check(label, fn) {
  try { fn(); console.info(`PASS: ${label}`); }
  catch (error) { console.error(`FAIL: ${label}\n${error.message}`); process.exitCode = 1; }
}

console.info('==== KANNAN MIGRATION SANITY CHECK ====');
const modifiedMobile = new Set(['app/_layout.tsx', 'src/lib/api.ts']);
for (const dir of ['app', 'src', 'assets']) {
  check(`all original ${dir} files preserved byte-for-byte except API wiring`, () => {
    for (const file of files(`${old}/${dir}`)) {
      const rel = path.relative(old, file);
      assert.ok(fs.existsSync(`${app}/${rel}`), `Missing ${rel}`);
      if (!modifiedMobile.has(rel)) same(file, `${app}/${rel}`);
    }
  });
}
check('every original customer tab and native staff route retained', () => {
  for (const file of files(`${old}/app`)) assert.ok(fs.existsSync(file.replace(old, app)));
  assert.ok(files(`${app}/app`).some((f) => f.includes('/(staff)/')));
  same(`${old}/app/(tabs)/index.tsx`, `${app}/app/(tabs)/index.tsx`);
});
check('original app identity and configuration retained with required scaffold additions', () => {
  const source = json(`${old}/app.json`).expo;
  const target = structuredClone(json(`${app}/app.json`).expo);
  assert.equal(target.experiments.typedRoutes, true);
  delete target.experiments;
  assert.ok(target.plugins.some((p) => Array.isArray(p) && p[0] === 'expo-router' && p[1].origin));
  target.plugins = target.plugins
    .filter((p) => p !== './plugins/with-release-api-url.cjs')
    .map((p) => Array.isArray(p) && p[0] === 'expo-router' ? 'expo-router' : p);
  assert.deepEqual(target, source);
  assert.ok(!fs.existsSync(`${app}/app.config.js`) && !fs.existsSync(`${app}/app.config.ts`));
  same(`${old}/eas.json`, `${app}/eas.json`);
});
check('all original runtime package declarations and native versions preserved', () => {
  const source = json(`${old}/package.json`);
  const target = json(`${app}/package.json`);
  for (const [pkg, version] of Object.entries(source.dependencies)) {
    assert.equal(target.dependencies[pkg], version, pkg);
  }
});
check('original font loading, query cache, authentication and session persistence retained', () => {
  const layout = read(`${app}/app/_layout.tsx`)
    .replace("import { setBaseUrl } from '@workspace/api-client-react';\n\nconst domain = process.env.EXPO_PUBLIC_DOMAIN;\nif (domain) setBaseUrl(`https://${domain}`);\n", '');
  assert.equal(layout, read(`${old}/app/_layout.tsx`));
  same(`${old}/src/store/auth.ts`, `${app}/src/store/auth.ts`);
  const originalApi = read(`${old}/src/lib/api.ts`);
  const newApi = read(`${app}/src/lib/api.ts`);
  assert.equal(newApi.split('// SecureStore')[1].split('async function raw')[0], originalApi.split('// SecureStore')[1].split('async function raw')[0]);
  assert.equal(newApi.slice(newApi.indexOf('let refreshing:')), originalApi.slice(originalApi.indexOf('let refreshing:')));
});
check('all backend source, routes, migrations, assets and tests ported', () => {
  const changed = new Set(['src/app.ts', 'src/config.ts', 'src/server.ts', 'src/db/client.ts', 'src/db/schema.ts']);
  for (const dir of ['src', 'assets', 'drizzle', 'seed', 'test', 'uploads']) {
    for (const file of files(`.migration-backup/backend/${dir}`)) {
      const rel = path.relative('.migration-backup/backend', file);
      assert.ok(fs.existsSync(`${backend}/${rel}`), `Missing backend ${rel}`);
      if (!changed.has(rel)) same(file, `${backend}/${rel}`);
    }
  }
  same('.migration-backup/backend/src/db/schema.ts', 'lib/db/src/schema/kannan.ts');
});
check('no server/shared imports leaked into mobile sources', () => {
  for (const dir of ['app', 'src']) {
    for (const file of files(`${app}/${dir}`).filter((f) => /\.tsx?$/.test(f))) {
      assert.ok(!/from\s+['"](?:@workspace\/db|@shared\/|[^'"]*\/shared\/)/.test(read(file)), file);
    }
  }
});
check('static config release guard rejects unsafe URLs and accepts HTTPS', () => {
  const require = createRequire(import.meta.url);
  const { releaseApiUrl } = require(path.resolve(app, 'scripts/check-release-api.cjs'));
  for (const flag of ['EAS_BUILD', 'APK_BUILD', 'EXPO_RELEASE_BUILD']) {
    for (const url of ['', 'http://api.test', 'https://localhost', 'https://127.0.0.1', 'https://10.0.2.2', 'https://example.com', 'https://REPLACE-WITH-YOUR-BACKEND-URL']) {
      assert.throws(() => releaseApiUrl({ [flag]: '1', EXPO_PUBLIC_API_URL: url }));
    }
    assert.equal(releaseApiUrl({ [flag]: '1', EXPO_PUBLIC_API_URL: 'https://api.test/' }), 'https://api.test');
  }
});
console.info(process.exitCode ? 'SANITY CHECK FAILED' : 'ALL CHECKS PASSED');
