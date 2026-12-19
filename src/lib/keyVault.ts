import { db } from '@/db/db';
import { updateSettings } from '@/db/repo';
import { useSession } from '@/app/sessionStore';
import { CHECK_PLAINTEXT, deriveKey, encryptString, randomSalt } from './crypto';

/** Active le chiffrement des clés IA par un code (AES-GCM, PBKDF2) et déverrouille la session. */
export async function enableEncryption(code: string): Promise<void> {
  const salt = randomSalt();
  const key = await deriveKey(code, salt);
  const check = await encryptString(key, CHECK_PLAINTEXT);
  for (const p of await db.providers.toArray()) {
    if (!p.apiKey.startsWith('enc:'))
      await db.providers.update(p.id, { apiKey: await encryptString(key, p.apiKey) });
  }
  await updateSettings({ encryption: { salt, check } });
  useSession.getState().unlock(key);
}
