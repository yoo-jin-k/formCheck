// 휴대폰의 기록 목록과, 각 기록이 어느 계정의 것이고 서버에 보냈는지를 관리합니다.
// 저장소를 밖에서 받으므로 기기 없이 테스트할 수 있습니다.
import { listWorkouts, replaceWorkouts, saveWorkout } from '@formcheck/core/workout-records.js';

import type { SetResult } from '../workout/types';

export type WorkoutRecord = {
  id: string;
  day: string;
  createdAt: string;
  exercise: string;
  // 종목 코드(squat, deadlift, bench 등)입니다. 서버에서 받은 기록과 이 앱이 저장한 기록에 있고, 예전 기록에는 없습니다.
  exerciseKey?: string;
  source: string;
  targetSets?: number | null;
  targetReps?: number | null;
  sets: SetResult[];
};

// pending은 아직 보내지 않음, synced는 서버에 있음, rejected는 서버가 형식 문제로 받지 않아 다시 보내도 소용없음을 뜻합니다.
export type SyncState = 'pending' | 'synced' | 'rejected';
type Entry = { owner: string; state: SyncState };
type KeyValueStorage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Draft = Omit<WorkoutRecord, 'id' | 'day' | 'createdAt'>;

const entriesKey = 'formcheck.record-owners.v1';

export function createRecordStore(storage: KeyValueStorage) {
  const listeners = new Set<() => void>();
  let version = 0;

  // 목록에 없는 기록은 로그인 전에 저장해 주인이 없는 기록입니다.
  function readEntries(): Record<string, Entry> {
    try {
      const saved = JSON.parse(storage.getItem(entriesKey) ?? '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  }

  const readRecords = () => listWorkouts(storage) as WorkoutRecord[];

  function changed() {
    version += 1;
    for (const listener of listeners) listener();
  }

  function mark(ids: string[], change: (entry: Entry | undefined) => Entry) {
    const entries = readEntries();
    for (const id of ids) entries[id] = change(entries[id]);
    storage.setItem(entriesKey, JSON.stringify(entries));
    changed();
  }

  function withState(owner: string, state: SyncState): WorkoutRecord[] {
    const entries = readEntries();
    return readRecords().filter(({ id }) => entries[id]?.owner === owner && entries[id].state === state);
  }

  const unowned = () => {
    const entries = readEntries();
    return readRecords().filter(({ id }) => !entries[id]);
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getVersion: () => version,

    // 지금 계정의 기록과 주인이 없는 기록만 보여 줍니다. 다른 계정의 기록은 같은 휴대폰에서도 보이지 않습니다.
    // 최근 날짜가 먼저 오고, 같은 날짜에서는 나중에 저장한 기록이 먼저 옵니다.
    visible(owner: string | null): WorkoutRecord[] {
      const entries = readEntries();
      return readRecords()
        .filter(({ id }) => !entries[id] || entries[id].owner === owner)
        .sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt));
    },
    unowned,
    pending: (owner: string) => withState(owner, 'pending'),
    rejected: (owner: string) => withState(owner, 'rejected'),

    save(draft: Draft, owner: string | null): WorkoutRecord {
      const record = saveWorkout(storage, draft) as WorkoutRecord;
      if (owner) mark([record.id], () => ({ owner, state: 'pending' }));
      else changed();
      return record;
    },

    // 주인이 없는 기록을 계정의 보낼 기록으로 바꿉니다. 이미 주인이 있는 기록은 건드리지 않습니다.
    claim(owner: string) {
      mark(unowned().map(({ id }) => id), () => ({ owner, state: 'pending' }));
    },

    setState(id: string, owner: string, state: SyncState) {
      mark([id], () => ({ owner, state }));
    },

    // 서버 목록을 기준으로 이 계정의 보낸 기록을 바꿉니다. 다른 기기에서 저장하거나 지운 내용이 함께 반영됩니다.
    // 아직 보내지 못한 기록과 다른 주인의 기록은 그대로 둡니다.
    mergeServer(owner: string, server: WorkoutRecord[]) {
      const entries = readEntries();
      const serverIds = new Set(server.map(({ id }) => id));
      const kept = readRecords().filter(({ id }) =>
        !serverIds.has(id) && !(entries[id]?.owner === owner && entries[id].state === 'synced'));
      replaceWorkouts(storage, [...kept, ...server]);
      const keptIds = new Set(kept.map(({ id }) => id));
      const next: Record<string, Entry> = {};
      for (const [id, entry] of Object.entries(entries)) if (keptIds.has(id)) next[id] = entry;
      for (const id of serverIds) next[id] = { owner, state: 'synced' };
      storage.setItem(entriesKey, JSON.stringify(next));
      changed();
    },

    // 로그아웃하면 서버에 있는 기록은 휴대폰에서 지웁니다. 다시 로그인하면 내려받습니다.
    forgetSynced(owner: string) {
      this.mergeServer(owner, []);
    },

    // 탈퇴하면 이 계정의 기록을 보내지 못한 것까지 모두 지웁니다. 주인이 없는 기록과 다른 계정의 기록은 남깁니다.
    forgetOwner(owner: string) {
      const entries = readEntries();
      replaceWorkouts(storage, readRecords().filter(({ id }) => entries[id]?.owner !== owner));
      const next: Record<string, Entry> = {};
      for (const [id, entry] of Object.entries(entries)) if (entry.owner !== owner) next[id] = entry;
      storage.setItem(entriesKey, JSON.stringify(next));
      changed();
    },
  };
}

export type RecordStore = ReturnType<typeof createRecordStore>;
