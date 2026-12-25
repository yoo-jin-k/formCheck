// 로그인과 가입 화면의 입력 규칙과 오류 문구입니다. 서버(schemas/auth.py)와 같은 규칙을 씁니다.
export function usernameError(value: string): string | undefined {
  return /^[a-z0-9_]{4,20}$/.test(value.trim().toLowerCase()) ? undefined : '영문, 숫자, 밑줄로 4~20자를 입력해 주세요.';
}

export function passwordError(value: string): string | undefined {
  if (value.length < 8) return '8자 이상 입력해 주세요.';
  return value.length > 128 ? '128자까지 쓸 수 있어요.' : undefined;
}

// 새 비밀번호(가입, 비밀번호 바꾸기)에만 씁니다. 서버(password_policy.py)가 흔한 비밀번호 목록까지 최종 확인하고,
// 여기서는 입력하는 동안 바로 알려 줄 수 있는 규칙만 봅니다.
export function newPasswordError(value: string, username: string): string | undefined {
  const lengthError = passwordError(value);
  if (lengthError) return lengthError;
  const lowered = value.toLowerCase();
  const id = username.trim().toLowerCase();
  if (id.length >= 4 && lowered.includes(id)) return '아이디가 들어가지 않게 해 주세요.';
  if (new Set(lowered).size < 3) return '같은 글자만 반복하지 말아 주세요.';
  return undefined;
}

const messages: Record<string, string> = {
  INVALID_CREDENTIALS: '아이디나 비밀번호가 맞지 않아요.',
  LOGIN_LOCKED: '여러 번 틀려서 잠시 막았어요. 1분 뒤에 다시 시도해 주세요.',
  RATE_LIMITED: '요청이 많아요. 잠시 뒤에 다시 시도해 주세요.',
  USERNAME_TAKEN: '이미 쓰고 있는 아이디예요. 다른 아이디를 입력해 주세요.',
  VALIDATION_FAILED: '아이디와 비밀번호 형식을 확인해 주세요.',
  PASSWORD_MISMATCH: '비밀번호가 맞지 않아요.',
  SAME_PASSWORD: '지금과 다른 비밀번호를 입력해 주세요.',
  NETWORK: '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
};

const weakReasons: Record<string, string> = {
  common: '너무 흔한 비밀번호예요. 다른 사람이 짐작하기 어렵게 바꿔 주세요.',
  username: '비밀번호에 아이디가 들어가지 않게 해 주세요.',
  pattern: '같은 글자 반복이나 12345678 같은 차례는 쓸 수 없어요.',
};

// unreachable은 입력과 관계없이 서버에 닿지 못했거나 서버에 문제가 있다는 뜻입니다.
export function describeAuthError(error: unknown): { message: string; unreachable: boolean } {
  const { status = 0, code = '', reason = '' } = error as { status?: number; code?: string; reason?: string | null };
  // 쉬운 비밀번호는 서버가 이유 코드(password_policy.py의 REASONS)를 함께 줍니다.
  const weak = code === 'WEAK_PASSWORD' ? weakReasons[reason ?? ''] ?? weakReasons.common : undefined;
  return {
    message: weak ?? messages[code] ?? '서버에 문제가 있어요. 잠시 뒤에 다시 시도해 주세요.',
    unreachable: status === 0 || status >= 500,
  };
}
