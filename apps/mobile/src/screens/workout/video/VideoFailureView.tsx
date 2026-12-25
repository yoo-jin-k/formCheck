// 영상을 고르지 않았거나 분석하지 못했을 때의 화면입니다.
import { PageTitle, StepScreen, TopBar } from '../../../components/layout';
import { Button, NoticeCard, TextLink } from '../../../components/ui';

type Props = { message: string; onPickAnother: () => void; onClose: () => void };

export default function VideoFailureView({ message, onPickAnother, onClose }: Props) {
  return (
    <StepScreen
      header={<TopBar leading="close" onLeadingPress={onClose} />}
      footer={(
        <>
          <Button label="다른 영상 고르기" onPress={onPickAnother} />
          <TextLink label="카메라로 돌아가기" onPress={onClose} />
        </>
      )}
    >
      <PageTitle title="영상으로 세지 못했어요" />
      <NoticeCard title={message} description="영상은 3분 이하, 몸 전체가 보이게 고정해서 찍은 것이 가장 잘 세져요." />
    </StepScreen>
  );
}
