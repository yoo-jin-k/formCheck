// 로그인과 회원가입 대화상자를 관리합니다. 계정 상태는 API 클라이언트가 보관하고, 이 모듈은 입력과 안내만 담당합니다.
// 기본 <dialog>의 모달 동작으로 바깥 화면 조작을 막고, Esc로 닫을 수 있게 합니다.

const modes = {
  login: {
    title: '로그인',
    submit: '로그인',
    pending: '로그인하는 중입니다.',
    switchLabel: '계정이 없으면 회원가입',
    passwordAutocomplete: 'current-password',
  },
  signup: {
    title: '회원가입',
    submit: '가입하고 로그인',
    pending: '가입하는 중입니다.',
    switchLabel: '이미 계정이 있으면 로그인',
    passwordAutocomplete: 'new-password',
  },
};

export function mountAuthDialog(dialog, { api }) {
  const get = id => dialog.querySelector(`#${id}`);
  const form = get('auth-form');
  const title = get('auth-title');
  const reason = get('auth-reason');
  const username = get('auth-username');
  const password = get('auth-password');
  const usernameHint = get('auth-username-hint');
  const passwordHint = get('auth-password-hint');
  const status = get('auth-status');
  const submit = get('auth-submit');
  const switchMode = get('auth-switch');
  let mode = 'login';
  let opener = null;
  let pending = false;

  // 가입에서만 아이디 형식과 비밀번호 길이를 브라우저에서 미리 검사합니다.
  // 로그인에서는 검사하지 않아, 규칙 이전에 만든 계정도 서버 확인을 받을 수 있게 합니다.
  function applyMode(next) {
    mode = next;
    const text = modes[mode];
    title.textContent = text.title;
    submit.textContent = text.submit;
    switchMode.textContent = text.switchLabel;
    password.autocomplete = text.passwordAutocomplete;
    const signup = mode === 'signup';
    usernameHint.hidden = passwordHint.hidden = !signup;
    if (signup) {
      username.pattern = '[A-Za-z0-9_]{4,20}';
      password.minLength = 8;
    } else {
      username.removeAttribute('pattern');
      password.removeAttribute('minlength');
    }
    status.textContent = '';
  }

  // reason은 대화상자를 연 이유(예: 저장하려면 로그인 필요)를 보여줍니다.
  function open(message = '') {
    if (dialog.open) return;
    opener = document.activeElement;
    applyMode('login');
    form.reset();
    reason.textContent = message;
    reason.hidden = !message;
    dialog.showModal();
    username.focus();
  }

  // 닫을 때 대화상자를 연 버튼으로 포커스를 돌려줍니다.
  dialog.addEventListener('close', () => {
    password.value = '';
    if (opener?.isConnected) opener.focus();
    opener = null;
  });

  switchMode.addEventListener('click', () => {
    applyMode(mode === 'login' ? 'signup' : 'login');
    username.focus();
  });
  get('auth-cancel').addEventListener('click', () => dialog.close());

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    pending = true;
    submit.disabled = switchMode.disabled = true;
    status.textContent = modes[mode].pending;
    try {
      if (mode === 'signup') await api.signup(username.value, password.value);
      else await api.login(username.value, password.value);
      dialog.close();
    } catch (error) {
      // 서버가 준 한국어 안내를 그대로 보여줍니다. 아이디와 비밀번호 중 무엇이 틀렸는지는 서버가 구분하지 않습니다.
      status.textContent = error.message;
      password.focus();
      password.select();
    } finally {
      pending = false;
      submit.disabled = switchMode.disabled = false;
    }
  });

  return { open };
}
