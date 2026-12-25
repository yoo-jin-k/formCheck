// 가입할 때 동의받는 약관입니다. 서버에는 version(시행일)과 동의 시각이 저장됩니다.
// 약관 원문이 아직 없어 ready가 false이고, 가입 화면에 시험용 계정이라고 알립니다.
// 출시 전에 원문을 만들고 version을 실제 시행일로 바꾼 뒤 ready를 true로 바꿉니다.
export const agreements = { ready: false, version: '2026-12-13' };

export const agreedVersions = () => ({ terms: agreements.version, privacy: agreements.version, over14: true });
