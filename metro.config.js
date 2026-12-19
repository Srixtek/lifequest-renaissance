const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// V1-10E — expo-sqlite web (wa-sqlite.wasm) + assets audio QA
config.resolver.assetExts.push('wasm', 'ogg', 'lqbackup');

// SharedArrayBuffer for expo-sqlite web during `expo start --web` / dev server
const priorEnhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware) => {
  const chain = typeof priorEnhance === 'function' ? priorEnhance(middleware) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    chain(req, res, next);
  };
};

module.exports = config;