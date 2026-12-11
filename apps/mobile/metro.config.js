// 앱 번들 설정입니다. 웹과 함께 쓰는 판정 코드(저장소 루트의 src)를 @formcheck/core 이름으로 가져옵니다.
// 판정 코드를 packages/core로 옮기면 coreRoot 경로만 바꾸면 됩니다.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const repoRoot = path.resolve(__dirname, '../..');
const coreRoot = path.join(repoRoot, 'src');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

config.watchFolders = [coreRoot];
config.resolver.extraNodeModules = { '@formcheck/core': coreRoot };

module.exports = config;
