const { createHash } = require('node:crypto');

module.exports = {
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_alg, data) => createHash('sha256').update(data, 'utf8').digest('hex'),
};