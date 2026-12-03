import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const require = createRequire(new URL('../../artifacts/kannan-mobile/package.json', import.meta.url));
const ts = require('typescript');
const source = readFileSync(new URL('../../artifacts/kannan-mobile/src/lib/api.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json' },
});

function client(fetch) {
  const store = new Map();
  const module = { exports: {} };
  const context = vm.createContext({
    module, exports: module.exports, fetch, Response, FormData, setTimeout,
    process: { env: { EXPO_PUBLIC_DOMAIN: 'catering.example.invalid' } },
    require(name) {
      if (name === 'expo-constants') return { default: {} };
      if (name === 'react-native') return { Platform: { OS: 'ios' } };
      if (name === 'expo-secure-store') return {
        getItemAsync: async (key) => store.get(key) ?? null,
        setItemAsync: async (key, value) => { store.set(key, value); },
        deleteItemAsync: async (key) => { store.delete(key); },
      };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  vm.runInContext(compiled, context);
  return { ...module.exports, store };
}

test('JSON calls retain their existing body, authentication and response behavior', async () => {
  let request;
  const api = client(async (url, init) => { request = { url, init }; return json({ ok: true }); });
  api.setTokens({ access: 'fixture-access', refresh: 'fixture-refresh' });
  assert.equal((await api.api('/admin/settings', { method: 'PATCH', json: { name: 'Fixture' } })).ok, true);
  assert.equal(request.url, 'https://catering.example.invalid/api/admin/settings');
  assert.equal(request.init.headers.Authorization, 'Bearer fixture-access');
  assert.equal(request.init.body, '{"name":"Fixture"}');
});

test('binary exports use the same authenticated request path without parsing them as JSON', async () => {
  const api = client(async (_url, init) => {
    assert.equal(init.headers.Authorization, 'Bearer fixture-access');
    return new Response('%PDF-fixture', { headers: { 'content-type': 'application/pdf' } });
  });
  api.setTokens({ access: 'fixture-access', refresh: 'fixture-refresh' });
  const response = await api.apiResponse('/admin/reports/revenue?format=pdf');
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(await response.text(), '%PDF-fixture');
});

test('an expired export session refreshes and persists the rotated token before retrying', async () => {
  let refreshes = 0;
  const api = client(async (url, init) => {
    if (url.endsWith('/auth/refresh')) {
      refreshes++;
      return json({ accessToken: 'fixture-new-access', refreshToken: 'fixture-new-refresh' });
    }
    if (init.headers.Authorization === 'Bearer fixture-access') return json({ error: 'Expired' }, 401);
    assert.equal(init.headers.Authorization, 'Bearer fixture-new-access');
    return new Response('csv-fixture');
  });
  api.setTokens({ access: 'fixture-access', refresh: 'fixture-refresh' });
  assert.equal(await (await api.apiResponse('/admin/reports/revenue?format=csv')).text(), 'csv-fixture');
  assert.equal(refreshes, 1);
  assert.deepEqual(JSON.parse(api.store.get('kannan.tokens')), {
    access: 'fixture-new-access', refresh: 'fixture-new-refresh',
  });
});

test('permission failures remain explicit instead of producing empty report files', async () => {
  const api = client(async () => json({ error: 'Forbidden' }, 403));
  await assert.rejects(api.apiResponse('/admin/reports/revenue'), (error) =>
    error.status === 403 && error.message === 'Forbidden');
});

test('photo uploads let fetch supply the multipart boundary and retain authentication', async () => {
  const form = new FormData();
  form.append('file', new Blob(['fixture-image'], { type: 'image/png' }), 'fixture.png');
  const api = client(async (_url, init) => {
    assert.equal(init.headers['Content-Type'], undefined);
    assert.equal(init.headers.Authorization, 'Bearer fixture-access');
    assert.equal(init.body, form);
    return json({ url: '/uploads/fixture.png' });
  });
  api.setTokens({ access: 'fixture-access', refresh: 'fixture-refresh' });
  assert.equal((await api.api('/admin/menu/upload', { method: 'POST', body: form })).url, '/uploads/fixture.png');
});

test('login failures do not refresh a previous session or suppress server feedback', async () => {
  let requests = 0;
  const api = client(async () => { requests++; return json({ error: 'Incorrect mobile number or password' }, 401); });
  api.setTokens({ access: 'fixture-access', refresh: 'fixture-refresh' });
  await assert.rejects(api.api('/auth/login', { method: 'POST', json: { phone: 'fixture', password: 'fixture-only' } }),
    (error) => error.status === 401 && error.message === 'Incorrect mobile number or password');
  assert.equal(requests, 1);
});

test('unreachable services report an explicit network error', async () => {
  const api = client(async () => { throw new Error('Offline fixture'); });
  await assert.rejects(api.apiResponse('/admin/dashboard'), (error) =>
    error.status === 0 && error.message.includes('Cannot reach the server'));
});
