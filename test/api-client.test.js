import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, createApiClient } from '../src/api-client.js';

// 경로별로 준비한 응답을 순서대로 돌려주는 가짜 fetch입니다. 보낸 요청은 calls에 남깁니다.
function fakeFetch(routes) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    const key = `${options.method} ${url.split('?')[0]}`;
    const queue = routes[key];
    if (!queue?.length) throw new Error(`준비하지 않은 요청: ${key}`);
    const next = queue.shift();
    if (next instanceof Error) throw next;
    const [status, body] = next;
    return { ok: status >= 200 && status < 300, status, text: async () => body === undefined ? '' : JSON.stringify(body) };
  };
  return { fetch, calls };
}

const session = (token, username = 'admin') => [200, { user: { id: 'user-1', username }, accessToken: token, expiresIn: 900 }];

test('login keeps the access token in memory and notifies subscribers', async () => {
  const { fetch, calls } = fakeFetch({
    'POST /api/v1/auth/login': [session('token-a')],
    'GET /api/v1/workouts': [[200, { items: [{ id: 'w1' }], nextCursor: null }]],
  });
  const api = createApiClient({ fetch });
  const seen = [];
  api.subscribe(user => seen.push(user?.username ?? null));
  assert.equal((await api.login('admin', '1234')).username, 'admin');
  assert.deepEqual(seen, ['admin']);
  await api.listWorkouts();
  assert.equal(calls[1].headers.authorization, 'Bearer token-a');
  assert.equal(calls[1].credentials, 'same-origin');
});

test('an expired access token is refreshed once and the request is retried', async () => {
  const { fetch, calls } = fakeFetch({
    'POST /api/v1/auth/login': [session('old')],
    'GET /api/v1/workouts': [[401, { error: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } }],
      [200, { items: [], nextCursor: null }]],
    'POST /api/v1/auth/refresh': [session('new')],
  });
  const api = createApiClient({ fetch });
  await api.login('admin', '1234');
  assert.deepEqual(await api.listWorkouts(), []);
  assert.equal(calls.at(-1).headers.authorization, 'Bearer new');
});

test('concurrent 401 responses share a single refresh request', async () => {
  const unauthorized = [401, { error: { code: 'UNAUTHORIZED', message: '' } }];
  const { fetch, calls } = fakeFetch({
    'DELETE /api/v1/workouts/a': [unauthorized, [204]],
    'DELETE /api/v1/workouts/b': [unauthorized, [204]],
    'POST /api/v1/auth/refresh': [session('new')],
  });
  const api = createApiClient({ fetch });
  await Promise.all([api.deleteWorkout('a'), api.deleteWorkout('b')]);
  assert.equal(calls.filter(call => call.url.endsWith('/refresh')).length, 1);
});

test('a rejected refresh logs out and surfaces a 401 error', async () => {
  const { fetch } = fakeFetch({
    'POST /api/v1/auth/login': [session('old')],
    'GET /api/v1/workouts': [[401, { error: { code: 'UNAUTHORIZED', message: '로그인이 필요합니다.' } }]],
    'POST /api/v1/auth/refresh': [[401, { error: { code: 'SESSION_EXPIRED', message: '로그인이 만료되었습니다.' } }]],
  });
  const api = createApiClient({ fetch });
  await api.login('admin', '1234');
  await assert.rejects(api.listWorkouts(), error => error instanceof ApiError && error.status === 401);
  assert.equal(api.user, null);
});

test('network failures keep the login and give a readable message', async () => {
  const { fetch } = fakeFetch({
    'POST /api/v1/auth/login': [session('token')],
    'GET /api/v1/workouts': [new TypeError('fetch failed')],
  });
  const api = createApiClient({ fetch });
  await api.login('admin', '1234');
  await assert.rejects(api.listWorkouts(), error => error.status === 0 && /서버에 연결할 수 없습니다/.test(error.message));
  assert.equal(api.user.username, 'admin');
});

test('server error messages are passed through for the login form', async () => {
  const { fetch } = fakeFetch({
    'POST /api/v1/auth/login': [[401, { error: { code: 'INVALID_CREDENTIALS', message: '아이디 또는 비밀번호가 올바르지 않습니다.' } }]],
  });
  const api = createApiClient({ fetch });
  await assert.rejects(api.login('admin', 'wrong'), { code: 'INVALID_CREDENTIALS', message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
});

test('listWorkouts follows the cursor until the last page', async () => {
  const { fetch, calls } = fakeFetch({
    'GET /api/v1/workouts': [[200, { items: [{ id: '1' }], nextCursor: 'next' }], [200, { items: [{ id: '2' }], nextCursor: null }]],
  });
  const api = createApiClient({ fetch });
  assert.deepEqual((await api.listWorkouts()).map(item => item.id), ['1', '2']);
  assert.match(calls[1].url, /\?cursor=next$/);
});

test('logout clears the local session even if the server is unreachable', async () => {
  const { fetch } = fakeFetch({
    'POST /api/v1/auth/login': [session('token')],
    'POST /api/v1/auth/logout': [new TypeError('offline')],
  });
  const api = createApiClient({ fetch });
  await api.login('admin', '1234');
  await assert.rejects(api.logout());
  assert.equal(api.user, null);
});
