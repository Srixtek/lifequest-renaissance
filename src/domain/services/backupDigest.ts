import * as Crypto from 'expo-crypto';

export async function sha256HexUtf8(payload: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, payload);
}