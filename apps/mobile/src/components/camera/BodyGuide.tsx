// 몸이 들어올 영역을 네 모서리로 보여 줍니다. 카메라 영상 크기에 비례해 커지고 작아집니다.
import { StyleSheet, View } from 'react-native';

import { colors } from '../../theme';

const corner = 28;
const thickness = 3;

export default function BodyGuide() {
  return (
    <View pointerEvents="none" style={styles.frame}>
      <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: thickness, borderLeftWidth: thickness }]} />
      <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: thickness, borderRightWidth: thickness }]} />
      <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: thickness, borderLeftWidth: thickness }]} />
      <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: thickness, borderRightWidth: thickness }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // 위쪽은 영상 위에 겹치는 조작 버튼 높이만큼 비웁니다.
  frame: { position: 'absolute', top: 60, bottom: '4%', left: '8%', right: '8%' },
  corner: { position: 'absolute', width: corner, height: corner, borderColor: colors.inverse },
});
