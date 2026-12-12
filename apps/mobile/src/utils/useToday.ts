// 오늘 날짜입니다. 앱을 켜 둔 채 자정이 지나도, 화면에 다시 들어오거나 앱으로 돌아오면 새 날짜로 바꿉니다.
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    const refresh = () => setToday(current => {
      const now = new Date();
      return now.toDateString() === current.toDateString() ? current : now;
    });
    refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => subscription.remove();
  }, []));
  return today;
}
