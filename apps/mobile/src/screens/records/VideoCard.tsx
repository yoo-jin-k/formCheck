// 저장한 운동 영상 하나입니다(실시간 운동 녹화 또는 앨범에서 불러와 센 영상의 복사본). 누르면 재생하고, 아래 버튼으로 앨범에 저장하거나 삭제합니다.
import { StyleSheet, View } from 'react-native';

import type { WorkoutVideo } from '../../../modules/pose-camera';
import { AppText, Button, Card, Icon } from '../../components/ui';
import { spacing } from '../../theme';
import { formatDuration, formatSize } from '../../workout/recording';
import { isAlbumVideo } from './useVideos';

// reviewing은 위쪽 재생 영역에서 보고 있는 영상인지입니다. undefined이면 누를 때 전체 화면으로 재생하는 영상입니다.
type Props = {
  video: WorkoutVideo; exporting: boolean; reviewing?: boolean; onPlay: () => void; onDownload: () => void; onDelete: () => void;
};

export default function VideoCard({ video, exporting, reviewing, onPlay, onDownload, onDelete }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.title}>
        <Icon name="video" size={20} />
        <View style={styles.texts}>
          <AppText variant="bodyBold">{isAlbumVideo(video) ? '앨범에서 불러온 영상' : `${video.set}세트 영상`}</AppText>
          <AppText variant="caption" color="textSecondary">{formatDuration(video.seconds)}, {formatSize(video.bytes)}</AppText>
        </View>
      </View>
      <View style={styles.actions}>
        <Button size="S" icon="play" label={reviewing ? '위에서 보는 중' : '재생'} disabled={reviewing} onPress={onPlay} />
        <Button size="S" kind="outline" label={exporting ? '저장하는 중' : '앨범에 저장'} disabled={exporting} onPress={onDownload} />
        <Button size="S" kind="outline" label="삭제" disabled={exporting} onPress={onDelete} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { flexDirection: 'row', gap: spacing.xs },
  texts: { flex: 1 },
  // 큰 글자에서는 버튼이 다음 줄로 내려갑니다.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
