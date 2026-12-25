// 로그인한 직후, 로그인 전에 이 휴대폰에 저장한 기록을 계정으로 옮길지 묻습니다.
import { Alert } from 'react-native';

import { recordStore, syncRecords } from '../storage/sync';
import { currentUser } from './api';

export function claimRecords() {
  const user = currentUser();
  if (!user) return;
  recordStore.claim(user.id);
  syncRecords();
}

export function offerClaim() {
  const count = recordStore.unowned().length;
  if (!count) return;
  Alert.alert('기록을 계정으로 옮길까요?', `이 휴대폰에만 있는 기록 ${count}개를 계정에 저장해요. 영상은 휴대폰에만 남아요.`, [
    { text: '나중에', style: 'cancel' },
    { text: '옮기기', onPress: claimRecords },
  ]);
}
