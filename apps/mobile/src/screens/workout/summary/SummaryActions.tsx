// 완료 화면의 저장 선택입니다. 영상이 있으면 영상까지 저장할지 함께 고릅니다.
import type { Recordings } from '../../../../modules/pose-camera';
import { AppText, Button, TextLink } from '../../../components/ui';

type Props = {
  // null이면 영상을 마무리하는 중입니다.
  recordings: Recordings | null;
  saving: boolean;
  needsLogin: boolean;
  onSaveAll: () => void;
  onSaveRecord: () => void;
  onDiscard: () => void;
};

export default function SummaryActions({ recordings, saving, needsLogin, onSaveAll, onSaveRecord, onDiscard }: Props) {
  const waiting = saving || recordings === null;
  return (
    <>
      {needsLogin ? <AppText variant="caption" color="textSecondary" center>저장하려면 로그인이 필요해요.</AppText> : null}
      {recordings?.count ? (
        <>
          <Button label={saving ? '영상을 저장하는 중' : '영상과 기록 저장'} onPress={onSaveAll} disabled={waiting} />
          <Button label="기록만 저장" kind="outline" onPress={onSaveRecord} disabled={waiting} />
        </>
      ) : <Button label="기록 저장" onPress={onSaveRecord} disabled={waiting} />}
      {saving ? null : <TextLink label="저장하지 않고 닫기" onPress={onDiscard} />}
    </>
  );
}
