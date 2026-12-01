import crypto from 'crypto';

/**
 * Generates an unguessable 192-bit URL-safe token.
 */
export function generateSecureToken(byteLength = 24): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

/**
 * Hashes a raw token using SHA-256 before storing or querying in DB.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

/**
 * Derives a 32-byte AES key from server environment secrets.
 */
function getEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'benzwell-pos-local-dev-ephemeral-secret-key-2026';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptSmallSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSmallSecret(ciphertext: string): string | null {
  try {
    const parts = ciphertext.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function generateSessionCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const alpha = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `BW-${alpha}-${num}`;
}
