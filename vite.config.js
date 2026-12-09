import { defineConfig } from 'vite';

// 개발 중 /api 요청을 로컬 백엔드로 넘깁니다. 같은 주소로 요청하므로 CORS 없이 로그인 쿠키를 쓸 수 있습니다.
// 백엔드 주소가 다르면 FORMCHECK_API_URL 환경 변수로 바꿉니다.
export default defineConfig({
  server: {
    proxy: {
      '/api': process.env.FORMCHECK_API_URL ?? 'http://localhost:4000',
    },
  },
});
