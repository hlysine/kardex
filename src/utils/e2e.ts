/**
 * End-to-end encryption for quick transfer: AES-256-GCM with a fresh key per
 * upload. Only the ciphertext is uploaded; the key is shared via the QR code.
 */

const ALGORITHM = 'AES-GCM';
const IV_BYTES = 12;
const ENVELOPE_TAG = 'kardex-e2e';

export class EncryptionUnsupportedError extends Error {
  constructor() {
    super(
      'This browser cannot encrypt data (secure connection or Web Crypto unavailable). Transfer was cancelled and nothing was uploaded.'
    );
  }
}

/** Web Crypto is only available in secure contexts (HTTPS or localhost) */
export function isEncryptionSupported(): boolean {
  return (
    window.isSecureContext &&
    typeof crypto?.getRandomValues === 'function' &&
    typeof crypto.subtle?.encrypt === 'function' &&
    typeof crypto.subtle?.generateKey === 'function'
  );
}

function requireSupport() {
  if (!isEncryptionSupported()) throw new EncryptionUnsupportedError();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  // Chunked: spreading a large array into fromCharCode overflows the stack
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

interface Envelope {
  t: typeof ENVELOPE_TAG;
  v: 1;
  iv: string;
  ct: string;
}

/** `body` is safe to upload; `key` must only travel with the link */
export async function encrypt(
  plaintext: string
): Promise<{ body: string; key: string }> {
  requireSupport();
  const key = await crypto.subtle.generateKey(
    { name: ALGORITHM, length: 256 },
    true,
    ['encrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ct = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  const raw = await crypto.subtle.exportKey('raw', key);
  const envelope: Envelope = {
    t: ENVELOPE_TAG,
    v: 1,
    iv: toBase64Url(iv),
    ct: toBase64Url(new Uint8Array(ct)),
  };
  return {
    body: JSON.stringify(envelope),
    key: toBase64Url(new Uint8Array(raw)),
  };
}

export async function decrypt(body: string, key: string): Promise<string> {
  requireSupport();
  let envelope: Envelope;
  try {
    envelope = JSON.parse(body) as Envelope;
  } catch {
    throw new Error('Transfer data is not encrypted or is corrupted.');
  }
  if (envelope?.t !== ENVELOPE_TAG || envelope.v !== 1) {
    throw new Error('Transfer data is not encrypted or is corrupted.');
  }
  try {
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      fromBase64Url(key),
      ALGORITHM,
      false,
      ['decrypt']
    );
    const plaintext = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv: fromBase64Url(envelope.iv) },
      cryptoKey,
      fromBase64Url(envelope.ct)
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    throw new Error(
      'Could not decrypt the transfer. Rescan the QR code or copy the full link.'
    );
  }
}
