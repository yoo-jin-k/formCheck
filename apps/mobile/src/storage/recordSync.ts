// 보내지 못한 기록을 서버에 보내고 서버의 기록을 내려받습니다. 한 번에 하나만 실행합니다.
import { importDraft } from '@formcheck/core/workout-records.js';

import type { RecordStore, WorkoutRecord } from './recordStore';

type Api = {
  readonly user: { id: string } | null;
  createWorkout(record: unknown): Promise<unknown>;
  listWorkouts(): Promise<unknown[]>;
};

// done은 모두 처리함, offline은 나중에 다시 시도해야 함, signedOut은 로그인이 풀려 멈춤을 뜻합니다.
export type SyncResult = 'done' | 'offline' | 'signedOut';

// 형식 오류, ID 충돌, 크기 초과는 같은 내용을 다시 보내도 결과가 같습니다.
const permanentErrors = [400, 409, 413];
const deletedOnServer = 410;
const statusOf = (error: unknown) => (error as { status?: number }).status ?? 0;

export function createRecordSync({ store, api }: { store: RecordStore; api: Api }) {
  let running: Promise<SyncResult> | null = null;
  let again = false;

  // 응답을 기다리는 동안 로그아웃하거나 계정을 바꿨으면 이전 계정의 일을 이어 가지 않습니다.
  const isStill = (owner: string) => api.user?.id === owner;

  async function push(owner: string): Promise<SyncResult> {
    for (const record of store.pending(owner)) {
      try {
        // 같은 ID는 서버가 한 번만 저장하므로, 응답을 받지 못해 다시 보내도 겹치지 않습니다.
        await api.createWorkout(importDraft(record));
        store.setState(record.id, owner, 'synced');
      } catch (error) {
        const status = statusOf(error);
        if (status === 401) return 'signedOut';
        // 410은 다른 기기에서 이미 지운 기록입니다. 보낸 기록으로 표시하면 이어지는 내려받기에서 서버 목록에 없으므로 휴대폰에서도 지워집니다.
        if (status === deletedOnServer) store.setState(record.id, owner, 'synced');
        else if (permanentErrors.includes(status)) store.setState(record.id, owner, 'rejected');
        else return 'offline';
      }
      if (!isStill(owner)) return 'signedOut';
    }
    return 'done';
  }

  async function pull(owner: string): Promise<SyncResult> {
    try {
      const records = await api.listWorkouts() as WorkoutRecord[];
      if (!isStill(owner)) return 'signedOut';
      store.mergeServer(owner, records);
      return 'done';
    } catch (error) {
      return statusOf(error) === 401 ? 'signedOut' : 'offline';
    }
  }

  async function syncOnce(): Promise<SyncResult> {
    const owner = api.user?.id;
    if (!owner) return 'signedOut';
    const pushed = await push(owner);
    return pushed === 'done' ? pull(owner) : pushed;
  }

  // 실행 중에 다시 부르면 끝난 뒤 한 번 더 실행해, 그사이 저장한 기록도 빠뜨리지 않습니다.
  function run(): Promise<SyncResult> {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        let result: SyncResult;
        do {
          again = false;
          result = await syncOnce();
        } while (again && result !== 'offline');
        return result;
      } finally {
        running = null;
      }
    })();
    return running;
  }

  return { run };
}
