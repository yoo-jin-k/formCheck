// 기록의 주인 구분, 서버로 보내기, 실패 뒤 다시 보내기를 확인합니다.
import './core-alias.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

const { createRecordStore } = await import('../src/storage/recordStore.ts');
const { createRecordSync } = await import('../src/storage/recordSync.ts');

const draft = { exercise: '백스쿼트', source: '실시간 코칭', targetSets: 1, targetReps: 8, sets: [{ count: 8, events: [] }] };
const failure = status => Object.assign(new Error('실패'), { status });

function setup() {
  const values = new Map();
  const store = createRecordStore({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  const server = new Map();
  const api = {
    user: { id: 'a' }, fail: null, onCreate: null,
    async createWorkout(record) {
      api.onCreate?.(record);
      if (api.fail) throw api.fail;
      if (!server.has(record.id)) server.set(record.id, record);
    },
    async listWorkouts() {
      if (api.fail) throw api.fail;
      return [...server.values()];
    },
  };
  return { store, server, api, sync: createRecordSync({ store, api }) };
}

test('로그인 전 기록은 주인이 없고, 옮긴 뒤에만 계정 기록으로 보낸다', async () => {
  const { store, server, sync } = setup();
  const record = store.save(draft, null);
  assert.equal(await sync.run(), 'done');
  assert.equal(server.size, 0);
  assert.deepEqual(store.visible('a').map(item => item.id), [record.id]);
  store.claim('a');
  assert.equal(await sync.run(), 'done');
  assert.deepEqual([...server.keys()], [record.id]);
  assert.equal(store.pending('a').length, 0);
});

test('다른 계정의 기록은 보이지도 보내지지도 않는다', async () => {
  const { store, server, api, sync } = setup();
  store.save(draft, 'a');
  api.user = { id: 'b' };
  assert.equal(store.visible('b').length, 0);
  store.claim('b');
  await sync.run();
  assert.equal(server.size, 0);
  assert.equal(store.pending('a').length, 1);
});

test('연결이 안 되면 휴대폰에 두었다가 다음에 한 번만 저장한다', async () => {
  const { store, server, api, sync } = setup();
  store.save(draft, 'a');
  for (const status of [0, 429, 500]) {
    api.fail = failure(status);
    assert.equal(await sync.run(), 'offline');
    assert.equal(store.pending('a').length, 1);
  }
  api.fail = null;
  assert.equal(await sync.run(), 'done');
  assert.equal(await sync.run(), 'done');
  assert.equal(server.size, 1);
  assert.equal(store.visible('a').length, 1);
});

test('서버가 받지 않은 기록은 남기고 나머지는 계속 보낸다', async () => {
  const { store, server, api, sync } = setup();
  const bad = store.save(draft, 'a');
  const good = store.save(draft, 'a');
  api.onCreate = record => { api.fail = record.id === bad.id ? failure(400) : null; };
  assert.equal(await sync.run(), 'done');
  assert.deepEqual([...server.keys()], [good.id]);
  assert.deepEqual(store.rejected('a').map(item => item.id), [bad.id]);
  assert.equal(store.visible('a').length, 2);
});

test('다른 기기에서 지운 기록(410)은 다시 보내지 않고 휴대폰에서도 지운다', async () => {
  const { store, server, api, sync } = setup();
  const gone = store.save(draft, 'a');
  const kept = store.save(draft, 'a');
  api.onCreate = record => { api.fail = record.id === gone.id ? failure(410) : null; };
  assert.equal(await sync.run(), 'done');
  assert.deepEqual([...server.keys()], [kept.id]);
  assert.deepEqual(store.visible('a').map(item => item.id), [kept.id]);
  assert.equal(store.pending('a').length + store.rejected('a').length, 0);
});

test('로그인이 풀리면 보낼 기록을 그대로 둔다', async () => {
  const { store, api, sync } = setup();
  store.save(draft, 'a');
  api.fail = failure(401);
  assert.equal(await sync.run(), 'signedOut');
  assert.equal(store.pending('a').length, 1);
});

test('보내는 중에 저장한 기록도 이어서 보낸다', async () => {
  const { store, server, api, sync } = setup();
  store.save(draft, 'a');
  api.onCreate = () => {
    api.onCreate = null;
    store.save(draft, 'a');
    sync.run();
  };
  await sync.run();
  assert.equal(server.size, 2);
  assert.equal(store.pending('a').length, 0);
});

test('다른 기기의 저장과 삭제를 반영하고, 로그아웃하면 보낸 기록만 지운다', async () => {
  const { store, server, sync } = setup();
  const mine = store.save(draft, 'a');
  await sync.run();
  server.delete(mine.id);
  server.set('web', { ...draft, id: 'web', day: '2026-12-01', createdAt: '2026-12-01T00:00:00.000Z' });
  await sync.run();
  assert.deepEqual(store.visible('a').map(item => item.id), ['web']);
  const waiting = store.save(draft, 'a');
  const local = store.save(draft, null);
  store.forgetSynced('a');
  assert.deepEqual(store.pending('a').map(item => item.id), [waiting.id]);
  assert.deepEqual(store.unowned().map(item => item.id), [local.id]);
  assert.equal(store.visible('a').length, 2);
});

test('받는 중에 계정이 바뀌면 이전 계정의 기록을 섞지 않는다', async () => {
  const { store, server, api, sync } = setup();
  server.set('old', { ...draft, id: 'old', day: '2026-12-01', createdAt: '2026-12-01T00:00:00.000Z' });
  const list = api.listWorkouts;
  api.listWorkouts = async () => { const items = await list(); api.user = { id: 'b' }; return items; };
  assert.equal(await sync.run(), 'signedOut');
  assert.equal(store.visible('b').length, 0);
});

test('탈퇴하면 그 계정의 기록만 보내지 못한 것까지 지운다', async () => {
  const { store, sync } = setup();
  store.save(draft, 'a');
  await sync.run();
  store.save(draft, 'a');
  const local = store.save(draft, null);
  const other = store.save(draft, 'b');
  store.forgetOwner('a');
  assert.equal(store.pending('a').length, 0);
  assert.deepEqual(store.visible('a').map(item => item.id), [local.id]);
  assert.deepEqual(store.pending('b').map(item => item.id), [other.id]);
});
