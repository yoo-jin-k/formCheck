// 화면과 음성 문장에 쓰는 한국어 조사 처리입니다. 화면과 저장소에 접근하지 않아 웹과 앱이 함께 씁니다.

// 운동 이름 뒤에 '을'과 '를' 중 맞는 것을 붙입니다. 푸시업처럼 받침으로 끝나면 '을'입니다.
// 한글 음절은 0xAC00부터 28개씩 받침이 바뀌므로, 28로 나눈 나머지가 0이면 받침이 없습니다.
export function withObjectParticle(name = '운동') {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  const hasFinal = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${name}${hasFinal ? '을' : '를'}`;
}
