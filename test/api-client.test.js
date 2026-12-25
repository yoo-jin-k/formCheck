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

// 앱이 휴대폰에 로그인 정보를 보관할 때 쓰는 저장소를 흉내 냅니다.
function memoryStore(saved = null) {
  return { saved, load() { return this.saved; }, save(value) { this.saved = value; } };
}

test('app sessions send the stored refresh token in the body and keep the rotated one', async () => {
  const store = memoryStore({ refreshToken: 'old-refresh', user: { id: 'user-1', username: 'admin' } });
  const { fetch, calls } = fakeFetch({
    'GET /api/v1/workouts': [[401, { error: { code: 'UNAUTHORIZED', message: '' } }], [200, { items: [], nextCursor: null }]],
    'POST /api/v1/auth/refresh': [[200, { user: { id: 'user-1', username: 'admin' }, accessToken: 'a', refreshToken: 'new-refresh' }]],
    'POST /api/v1/auth/logout': [[204]],
  });
  const api = createApiClient({ fetch, sessionStore: store });
  // 서버에 묻기 전에도 지난번 로그인 상태를 알 수 있어야 합니다.
  assert.equal(api.user.username, 'admin');
  await api.listWorkouts();
  assert.equal(JSON.parse(calls[1].body).refreshToken, 'old-refresh');
  assert.ok(calls.every(call => call.headers['x-client-type'] === 'app'));
  assert.equal(store.saved.refreshToken, 'new-refresh');
  await api.logout();
  assert.equal(JSON.parse(calls.at(-1).body).refreshToken, 'new-refresh');
  assert.equal(store.saved, null);
});

test('a refresh that cannot reach the server keeps the app signed in', async () => {
  const store = memoryStore({ refreshToken: 'r', user: { id: 'user-1', username: 'admin' } });
  const { fetch } = fakeFetch({
    'GET /api/v1/workouts': [[401, { error: { code: 'UNAUTHORIZED', message: '' } }]],
    'POST /api/v1/auth/refresh': [new TypeError('offline')],
  });
  const api = createApiClient({ fetch, sessionStore: store });
  await assert.rejects(api.listWorkouts(), { status: 0 });
  assert.equal(api.user.username, 'admin');
  assert.equal(store.saved.refreshToken, 'r');
});

test('signup sends the agreed versions', async () => {
  const { fetch, calls } = fakeFetch({ 'POST /api/v1/auth/signup': [session('a')] });
  const agreements = { terms: '2026-12-13', privacy: '2026-12-13', over14: true };
  await createApiClient({ fetch }).signup('admin', '12345678', agreements);
  assert.deepEqual(JSON.parse(calls[0].body), { username: 'admin', password: '12345678', agreements });
});

test('changePassword keeps the new refresh token and a wrong current password keeps the login', async () => {
  const store = memoryStore({ refreshToken: 'old-refresh', user: { id: 'user-1', username: 'admin' } });
  const appSession = [200, { user: { id: 'user-1', username: 'admin' }, accessToken: 'a2', refreshToken: 'new-refresh' }];
  const { fetch, calls } = fakeFetch({
    'POST /api/v1/auth/refresh': [[200, { user: { id: 'user-1', username: 'admin' }, accessToken: 'a1', refreshToken: 'r1' }]],
    'POST /api/v1/auth/password': [
      [401, { error: { code: 'UNAUTHORIZED', message: '' } }],
      [403, { error: { code: 'PASSWORD_MISMATCH', message: '비밀번호가 올바르지 않습니다.' } }],
      appSession,
    ],
  });
  const api = createApiClient({ fetch, sessionStore: store });
  // 앱을 막 연 뒤라 액세스 토큰이 없으면 한 번 갱신하고 다시 보냅니다.
  await assert.rejects(api.changePassword('wrong-one', 'new-steady-43'), { code: 'PASSWORD_MISMATCH', reason: null });
  assert.equal(api.user.username, 'admin');
  assert.equal(store.saved.refreshToken, 'r1');
  await api.changePassword('lift-steady-42', 'new-steady-43');
  assert.deepEqual(JSON.parse(calls.at(-1).body), { currentPassword: 'lift-steady-42', newPassword: 'new-steady-43' });
  assert.equal(calls.at(-1).headers.authorization, 'Bearer a1');
  assert.equal(store.saved.refreshToken, 'new-refresh');
});

test('logoutOthers sends this device token and deleteAccount clears the session', async () => {
  const store = memoryStore({ refreshToken: 'mine', user: { id: 'user-1', username: 'admin' } });
  const { fetch, calls } = fakeFetch({
    'POST /api/v1/auth/login': [[200, { user: { id: 'user-1', username: 'admin' }, accessToken: 'a', refreshToken: 'mine' }]],
    'POST /api/v1/auth/logout-others': [[204]],
    'POST /api/v1/auth/refresh': [[200, { user: { id: 'user-1', username: 'admin' }, accessToken: 'b', refreshToken: 'mine-2' }]],
    'DELETE /api/v1/me': [[403, { error: { code: 'PASSWORD_MISMATCH', message: '' } }], [204]],
  });
  const api = createApiClient({ fetch, sessionStore: store });
  await api.login('admin', 'lift-steady-42');
  await api.logoutOthers();
  const sent = calls.find(call => call.url.endsWith('/logout-others'));
  assert.deepEqual(JSON.parse(sent.body), { refreshToken: 'mine' });
  assert.equal(sent.headers.authorization, 'Bearer a');
  // 서버가 이 기기의 접근 토큰도 막으므로 바로 새 토큰을 받아 둡니다.
  assert.ok(calls.at(-1).url.endsWith('/auth/refresh'));
  assert.equal(store.saved.refreshToken, 'mine-2');
  await assert.rejects(api.deleteAccount('nope'), { code: 'PASSWORD_MISMATCH' });
  assert.equal(api.user.username, 'admin');
  await api.deleteAccount('lift-steady-42');
  assert.equal(calls.at(-1).headers.authorization, 'Bearer b');
  assert.deepEqual(JSON.parse(calls.at(-1).body), { password: 'lift-steady-42' });
  assert.equal(api.user, null);
  assert.equal(store.saved, null);
});

test('the detailed reason of an error reaches the form', async () => {
  const { fetch } = fakeFetch({
    'POST /api/v1/auth/signup': [[400, { error: { code: 'WEAK_PASSWORD', message: '너무 흔한 비밀번호입니다.', reason: 'common' } }]],
  });
  await assert.rejects(createApiClient({ fetch }).signup('admin', 'password123'),
    { status: 400, code: 'WEAK_PASSWORD', reason: 'common', message: '너무 흔한 비밀번호입니다.' });
});
