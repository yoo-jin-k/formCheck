// 브라우저 음성 합성 기능을 감싸는 어댑터입니다. 무엇을 말할지는 voice-cues.js가 정하고, 여기서는 읽기만 합니다.
// 앱으로 옮길 때는 이 파일만 기기 음성 기능으로 바꿉니다.
export function createSpeaker(synth = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  const supported = Boolean(synth && Utterance);

  // 한국어 음성이 있으면 고르고, 없으면 언어만 지정해 기기 기본 음성에 맡깁니다.
  function koreanVoice() {
    return synth.getVoices?.().find(voice => voice.lang?.toLowerCase().startsWith('ko'));
  }

  function utterance(text, volume = 1) {
    const item = new Utterance(text);
    item.lang = 'ko-KR';
    item.rate = 1.05;
    item.volume = volume;
    const voice = koreanVoice();
    if (voice) item.voice = voice;
    return item;
  }

  return {
    supported,
    hasKoreanVoice: () => supported && Boolean(koreanVoice()),
    // 새 안내가 오면 읽던 문장을 끊습니다. 운동 중에는 지난 안내보다 지금 상태가 중요하기 때문입니다.
    speak(text) {
      if (!supported || !text) return;
      synth.cancel();
      synth.speak(utterance(text));
    },
    // 모바일 브라우저는 사용자가 누른 직후에만 음성을 허용하므로, 시작 버튼을 누를 때 소리 없는 문장으로 미리 엽니다.
    unlock() {
      if (supported) synth.speak(utterance(' ', 0));
    },
    stop() {
      if (supported) synth.cancel();
    },
  };
}
