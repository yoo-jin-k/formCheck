// 앱 코드가 쓰는 '@formcheck/core/' 별칭을 Node 테스트에서도 저장소의 src 폴더로 연결합니다.
// 별칭을 쓰는 앱 파일을 시험할 때 이 파일을 먼저 불러오고, 시험할 파일은 import()로 나중에 불러옵니다.
// 앱 코드는 확장자 없이 서로 불러오는데 Node는 확장자가 있어야 찾으므로, 앱 파일끼리 부를 때 .ts를 붙입니다.
import { registerHooks } from 'node:module';

const alias = '@formcheck/core/';
const core = new URL('../../../src/', import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(alias)) return next(new URL(specifier.slice(alias.length), core).href, context);
    const fromApp = context.parentURL?.endsWith('.ts') && /^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier);
    return next(fromApp ? `${specifier}.ts` : specifier, context);
  },
});
