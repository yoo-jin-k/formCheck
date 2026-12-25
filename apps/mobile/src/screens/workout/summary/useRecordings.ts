// 완료 화면에서 저장을 기다리는 운동 영상입니다.
import { useEffect, useState } from 'react';

import { getRecordings, keepRecordings } from '../../../../modules/pose-camera';
import type { Recordings } from '../../../../modules/pose-camera';

export function useRecordings(finished: boolean) {
  // null이면 녹화 파일을 마무리하는 중입니다.
  const [recordings, setRecordings] = useState<Recordings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!finished) return undefined;
    let current = true;
    getRecordings().catch(() => ({ count: 0, bytes: 0 })).then(next => { if (current) setRecordings(next); });
    return () => { current = false; };
  }, [finished]);

  // 기록에 딸린 영상으로 저장했으면 true입니다.
  // origins는 세트 번호별 판정 시작 시각입니다(session.ts). 기록 화면에서 반복 구간을 영상 위에 표시하는 데 씁니다.
  async function keepVideos(recordId: string, origins: Record<number, number>): Promise<boolean> {
    setSaving(true);
    try {
      await keepRecordings(recordId, origins);
      return true;
    } catch {
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { recordings, saving, keepVideos };
}
