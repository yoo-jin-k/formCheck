// 결과 화면 위쪽에 고정한 구간 재생 영역입니다. 아래 목록을 내려 보면서도 고른 반복을 계속 볼 수 있습니다.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { VideoClipView } from '../../../../modules/pose-camera';
import { AppText, Icon } from '../../../components/ui';
import { colors, maxTextScale, radius, size, spacing, useResponsive } from '../../../theme';

type Props = {
  path: string;
  // 영상을 바로 세운 뒤의 크기입니다. 화면에서 같은 비율로 보여 줍니다.
  videoSize: { width: number; height: number };
  clip: { start: number; end: number } | null;
  caption: string;
};

// 화면 높이 중 이 비율까지만 영상에 씁니다. 나머지는 결과 목록이 보이게 남깁니다.
// 글자가 크거나 세로가 짧은 화면에서는 목록이 한 줄도 안 보일 수 있어 더 줄입니다.
const maxHeightRatio = 0.3;
const compactHeightRatio = 0.22;

export default function ClipPlayer({ path, videoSize, clip, caption }: Props) {
  const { width, height, largeText, shortScreen } = useResponsive();
  const [playing, setPlaying] = useState(true);
  const ratio = largeText || shortScreen ? compactHeightRatio : maxHeightRatio;
  const playerHeight = Math.min(height * ratio, (width - spacing.lg * 2) * (videoSize.height / videoSize.width));
  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, { height: playerHeight }]}>
        <VideoClipView path={path} start={clip?.start ?? 0} end={clip?.end ?? 0} playing={playing} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.bar}>
        <AppText variant="calloutBold" style={styles.caption} maxFontSizeMultiplier={maxTextScale.panel}>{caption}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? '일시정지' : '재생'}
          onPress={() => setPlaying(value => !value)}
          style={styles.button}
        >
          <Icon name={playing ? 'pause' : 'play'} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs, gap: spacing.xxs, borderBottomWidth: 1, borderBottomColor: colors.line },
  stage: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.camera },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  caption: { flex: 1 },
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
});
