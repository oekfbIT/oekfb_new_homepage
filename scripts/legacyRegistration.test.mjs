import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const load = name => readFile(new URL('../src/network/' + name + '.js', import.meta.url), 'utf8');
const moduleURL = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const { default: ClientController } = await import(moduleURL(
  (await load('ClientController')).replace('"./ApiService"', JSON.stringify(moduleURL(await load('ApiService'))))
));
const { default: AuthService } = await import(moduleURL(await load('AuthService')));

test('the legacy site submits team registrations on the original route', async () => {
  const calls = [];
  const client = Object.create(ClientController.prototype);
  client.apiService = { post: (...args) => calls.push(args) };
  const input = { teamName: 'Example' };
  await client.register(input);
  assert.deepEqual(calls, [['client/homepage/register', input]]);
});

test('legacy player login requests the player role and rejects team sessions', async t => {
  const service = Object.create(AuthService.prototype);
  service.baseURL = 'https://api.example.test';
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true, json: async () => ({ user: { type: 'team' }, token: 'fixture' }),
  }));
  const result = await service.login('test@example.test', 'fixture');
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url, service.baseURL + '/app/auth/login?role=player');
  assert.equal(options.method, 'POST');
  assert.equal(result.success, false);
});
