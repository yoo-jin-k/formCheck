// 기기 음성으로 문장을 읽습니다. 무음 모드에서도 들리도록 앱 오디오 설정과 분리된 음성 세션을 씁니다.
import * as Speech from 'expo-speech';

let speaking = false;
const finished = () => { speaking = false; };

// 반복 수처럼 바로 들려야 하는 문장(urgent)은 앞 문장을 끊고 읽습니다.
// 나머지는 다른 문장을 읽는 중이면 버립니다. 늦게 읽으면 이미 지난 반복 이야기가 되기 때문입니다.
export function speak(text: string | null, urgent = true) {
  if (!text || (speaking && !urgent)) return;
  if (speaking) Speech.stop();
  speaking = true;
  Speech.speak(text, { language: 'ko-KR', rate: 1.05, useApplicationAudioSession: false, onDone: finished, onError: finished });
}

export function stopSpeaking() {
  Speech.stop();
  finished();
}
