// 저장된 기록 목록입니다. 운동을 저장하고 탭으로 돌아오면 새 기록이 보이도록 화면에 들어올 때마다 다시 읽습니다.
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';

import { listRecords } from './workouts';

export function useRecords() {
  const [records, setRecords] = useState(listRecords);
  useFocusEffect(useCallback(() => setRecords(listRecords()), []));
  return records;
}
