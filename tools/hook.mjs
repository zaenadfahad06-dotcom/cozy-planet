import { registerHooks } from 'node:module';
const map = { three: '../vendor/three.module.js', 'astronomy-engine': '../vendor/astronomy.js' };
registerHooks({ resolve: (s, c, n) => map[s] ? n(new URL(map[s], import.meta.url).href, c) : n(s, c) });
