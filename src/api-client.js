// FormCheck 백엔드 API를 호출하고 로그인 상태를 보관합니다. 화면(DOM)에는 의존하지 않습니다.
// 액세스 토큰은 페이지 메모리에만 두고, 리프레시 토큰은 서버가 httpOnly 쿠키로 관리합니다.
// 그래서 페이지 스크립트가 장기 로그인 정보를 읽거나 localStorage에 남기지 않습니다.
// 앱에는 쿠키 대신 sessionStore를 넘깁니다. 리프레시 토큰과 사용자를 휴대폰의 안전한 저장소에 두고 본문으로 주고받습니다.

// 서버 오류와 네트워크 오류를 같은 형식으로 다룹니다. status 0은 서버에 닿지 못한 경우입니다.
// reason은 같은 code 안의 세부 이유입니다. 예: WEAK_PASSWORD의 common, username, pattern
export class ApiError extends Error {
  constructor(status, code, message, reason = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.reason = reason;
  }
}

const networkMessage = '서버에 연결할 수 없습니다. 인터넷 연결이나 서버 실행 상태를 확인해주세요.';

// fetch를 주입받아 테스트에서 가짜 응답으로 동작을 확인할 수 있게 합니다.
export function createApiClient({ fetch = (...args) => globalThis.fetch(...args), baseUrl = '', sessionStore = null } = {}) {
  let accessToken = null;
  // 앱은 서버에 닿지 않아도 지난번 로그인 상태로 시작합니다. 액세스 토큰은 첫 요청이 거절될 때 새로 받습니다.
  let stored = sessionStore?.load() ?? null;
  let user = stored?.user ?? null;
  let refreshing = null;
  const listeners = new Set();

  function setSession(session) {
    const changed = (session?.user?.id ?? null) !== (user?.id ?? null);
    accessToken = session?.accessToken ?? null;
    user = session?.user ?? null;
    if (sessionStore) {
      stored = session ? { refreshToken: session.refreshToken, user: session.user } : null;
      sessionStore.save(stored);
    }
    if (changed) for (const listener of listeners) listener(user);
  }

  async function send(method, path, { body, auth = true, retry = true } = {}) {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (sessionStore) headers['x-client-type'] = 'app';
    if (auth && accessToken) headers.authorization = `Bearer ${accessToken}`;
    let response;
    try {
      // 개발 서버 프록시와 같은 주소로 배포하므로 같은 출처의 쿠키만 보냅니다.
      response = await fetch(baseUrl + path, {
        method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'NETWORK', networkMessage);
    }
    // 액세스 토큰이 만료되면 한 번만 갱신하고 같은 요청을 다시 보냅니다.
    if (response.status === 401 && auth && retry) {
      if (await refresh()) return send(method, path, { body, auth, retry: false });
      // 갱신을 거절당하지 않았는데 실패했다면 서버에 잠시 닿지 못한 것이므로 로그인을 유지합니다.
      if (user) throw new ApiError(0, 'NETWORK', networkMessage);
    }
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      if (response.status === 401 && auth) setSession(null);
      throw new ApiError(response.status, data?.error?.code ?? 'HTTP_ERROR',
        data?.error?.message ?? '요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.', data?.error?.reason ?? null);
    }
    return data;
  }

  // 웹은 쿠키로 보내므로 본문이 없습니다.
  const tokenBody = () => (stored ? { refreshToken: stored.refreshToken } : undefined);

  // 여러 요청이 동시에 401을 받아도 갱신 요청은 하나만 보냅니다.
  // 리프레시 토큰은 한 번 쓰면 교체되므로, 동시에 두 번 보내면 서버가 탈취로 보고 로그인을 끊기 때문입니다.
  // 서버가 거부(401)한 경우에만 로그아웃 상태로 바꾸고, 네트워크 오류에서는 기존 상태를 유지합니다.
  function refresh() {
    refreshing ??= (async () => {
      try {
        setSession(await send('POST', '/api/v1/auth/refresh', { body: tokenBody(), auth: false, retry: false }));
        return true;
      } catch (error) {
        if (error.status === 401) setSession(null);
        return false;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  async function authenticate(path, body) {
    setSession(await send('POST', path, { body, auth: false, retry: false }));
    return user;
  }

  return {
    get user() { return user; },
    // 로그인 상태가 바뀔 때마다 사용자(또는 null)를 전달합니다. 반환한 함수로 구독을 해제합니다.
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    // 페이지를 새로 열었을 때 쿠키로 로그인을 이어갑니다.
    restore: refresh,
    // agreements는 앱 가입에 필수입니다. 웹 가입 화면에는 아직 동의 항목이 없어 생략합니다.
    signup: (username, password, agreements) => authenticate('/api/v1/auth/signup', { username, password, agreements }),
    login: (username, password) => authenticate('/api/v1/auth/login', { username, password }),
    // 서버 응답과 관계없이 이 페이지의 로그인 정보는 지웁니다.
    async logout() {
      try {
        await send('POST', '/api/v1/auth/logout', { body: tokenBody(), auth: false, retry: false });
      } finally {
        setSession(null);
      }
    },
    // 지금 비밀번호를 확인하고 바꿉니다. 서버가 다른 기기의 로그인을 끊고 이 기기에 새 토큰을 줍니다.
    async changePassword(currentPassword, newPassword) {
      setSession(await send('POST', '/api/v1/auth/password', { body: { currentPassword, newPassword } }));
      return user;
    },
    // 지금 기기만 남기고 이 계정의 다른 로그인을 모두 끊습니다.
    // 서버는 이미 발급한 접근 토큰을 이 기기 것까지 모두 막으므로, 바로 새 접근 토큰을 받아 다음 요청이 401을 거치지 않게 합니다.
    async logoutOthers() {
      await send('POST', '/api/v1/auth/logout-others', { body: tokenBody() });
      await refresh();
    },
    // 비밀번호를 다시 확인한 뒤 계정과 서버의 기록을 지웁니다. 성공하면 이 기기의 로그인 정보도 지웁니다.
    async deleteAccount(password) {
      await send('DELETE', '/api/v1/me', { body: { password } });
      setSession(null);
    },
    // 이전 세트 비교에 전체 기록이 필요하므로 마지막 페이지까지 이어서 받습니다.
    async listWorkouts() {
      const items = [];
      let cursor = null;
      do {
        const page = await send('GET', `/api/v1/workouts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
        items.push(...page.items);
        cursor = page.nextCursor;
      } while (cursor);
      return items;
    },
    createWorkout: workout => send('POST', '/api/v1/workouts', { body: workout }),
    updateWorkout: (id, changes) => send('PATCH', `/api/v1/workouts/${encodeURIComponent(id)}`, { body: changes }),
    deleteWorkout: id => send('DELETE', `/api/v1/workouts/${encodeURIComponent(id)}`),
  };
}
