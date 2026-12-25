// 카메라 화면 위쪽의 조작 버튼과 상태 표시입니다.
import { Pressable, StyleSheet, View } from 'react-native';

import { voiceLabels } from '../../storage/settings';
import type { VoiceMode } from '../../storage/settings';
import { colors, maxTextScale, radius, size, spacing } from '../../theme';
import { AppText, Icon } from '../ui';
import type { IconName } from '../ui';

type Props = {
  labels: string[];
  // 영상을 녹화하는 중이면 사용자가 알 수 있게 표시합니다.
  recording: boolean;
  voiceMode: VoiceMode;
  onClose: () => void;
  onFlip: () => void;
  onVoicePress: () => void;
};

export default function CameraTopBar({ labels, recording, voiceMode, onClose, onFlip, onVoicePress }: Props) {
  return (
    <View style={styles.bar}>
      <CameraButton icon="close" label="운동 멈추기" onPress={onClose} />
      <View style={styles.chips}>
        {labels.map(label => <CameraChip key={label} label={label} />)}
        {recording ? <CameraChip label="촬영 중" dot /> : null}
      </View>
      <CameraButton icon="flip" label="카메라 앞뒤 바꾸기" onPress={onFlip} />
      <CameraButton
        icon={voiceMode === 'off' ? 'soundOff' : 'sound'}
        label={`음성 안내: ${voiceLabels[voiceMode]}. 눌러서 바꾸기`}
        onPress={onVoicePress}
      />
    </View>
  );
}

function CameraButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      <Icon name={icon} color="inverse" />
    </Pressable>
  );
}

function CameraChip({ label, dot = false }: { label: string; dot?: boolean }) {
  return (
    <View style={styles.chip}>
      {dot ? <View style={styles.dot} /> : null}
      <AppText variant="calloutBold" color="inverse" numberOfLines={1} maxFontSizeMultiplier={maxTextScale.fixed}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.md, paddingTop: spacing.xxs },
  // 좁은 화면에서는 글자를 줄이지 않고 다음 줄로 내립니다. 위 여백은 한 줄일 때 버튼과 세로 가운데를 맞춥니다.
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xxs, paddingTop: (size.touch - size.chip) / 2 },
  button: {
    width: size.touch, height: size.touch, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.cameraControl,
  },
  chip: {
    maxWidth: '100%', minHeight: size.chip, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, paddingHorizontal: spacing.sm, borderRadius: radius.full,
    backgroundColor: colors.cameraControl,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: colors.danger },
});
