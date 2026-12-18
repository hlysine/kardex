import { settingsStore } from '../components/SettingsContext';
import {
  cardsReady,
  flushCards,
  getCards,
  mergeCards,
  PatientCardSchema,
  type CardStatus,
  type PatientCard,
} from '../data/cards';
import { z } from 'zod';
import {
  decrypt,
  encrypt,
  EncryptionUnsupportedError,
  isEncryptionSupported,
} from './e2e';

/** Maximum payload accepted by the transfer service (after encryption) */
export const MAX_TRANSFER_BYTES = 50 * 1024 * 1024;

/**
 * Base URL of the quick transfer cloud service (serverless function).
 * Configured via the VITE_TRANSFER_API_URL environment variable.
 * Returns an empty string when not configured.
 */
export function getTransferApiBase(): string {
  return String(import.meta.env.VITE_TRANSFER_API_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
}

/**
 * Link opened by the QR code on the receiving device:
 * /import?id=<server id>#k=<decryption key>
 * The key is in the fragment, which browsers never send to any server.
 */
export function buildImportLink(id: string, key: string): string {
  return `${window.location.origin}/import?id=${encodeURIComponent(id)}#k=${key}`;
}

/** Reads the decryption key from the current URL fragment */
export function readImportKey(): string {
  return new URLSearchParams(window.location.hash.slice(1)).get('k') ?? '';
}

/** A 256-bit key encoded as base64url without padding */
const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Recognises a quick transfer link from any origin (the app may be hosted
 * in several places). Returns null for anything else.
 */
export function parseTransferLink(
  text: string
): { id: string; key: string } | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!/(^|\/)import\/?$/.test(url.pathname)) return null;
  const id = url.searchParams.get('id');
  const key = new URLSearchParams(url.hash.slice(1)).get('k');
  if (!id || !key || !KEY_PATTERN.test(key)) return null;
  return { id, key };
}

const TransferPayloadSchema = z.object({
  app: z.literal('kardex'),
  version: z.literal(1),
  settings: z.string().optional(),
  cards: z.array(z.unknown()),
});

export interface ExportOptions {
  /** Export these cards only */
  cardIds?: string[] | null;
  /** Otherwise, export all cards with these statuses */
  statuses?: CardStatus[];
  includeSettings?: boolean;
}

export function selectCards({ cardIds, statuses }: ExportOptions) {
  const all = getCards();
  if (cardIds) {
    const ids = new Set(cardIds);
    return all.filter(c => ids.has(c.id));
  }
  if (statuses) {
    return all.filter(c => statuses.includes(c.status));
  }
  return all;
}

export function exportData(options: ExportOptions): string {
  const settings = window.localStorage.getItem('siteSettings');
  return JSON.stringify({
    app: 'kardex',
    version: 1,
    ...(options.includeSettings && settings ? { settings } : {}),
    cards: selectCards(options),
  } satisfies z.infer<typeof TransferPayloadSchema>);
}

export interface ImportResult {
  added: number;
  updated: number;
  cards: PatientCard[];
}

/**
 * Imports data previously exported by exportData.
 * Settings (if included) are replaced; cards are merged by ID, keeping the
 * most recently modified version.
 */
export async function importData(json: string): Promise<ImportResult> {
  const parsed = TransferPayloadSchema.safeParse(JSON.parse(json));
  if (!parsed.success) throw new Error('Invalid transfer data.');
  const { settings, cards: rawCards } = parsed.data;
  if (settings) {
    window.localStorage.setItem('siteSettings', settings);
    settingsStore.load();
  }
  const cards: PatientCard[] = [];
  for (const raw of rawCards) {
    const card = PatientCardSchema.safeParse(raw);
    if (card.success) cards.push(card.data);
  }
  await cardsReady;
  const result = mergeCards(cards);
  await flushCards();
  return { ...result, cards };
}

export interface TransferUpload {
  id: string;
  expiresAt: string;
  /** Decryption key; never sent to the server */
  key: string;
}

/**
 * Encrypts and uploads. Throws (without uploading anything) if encryption
 * is unavailable, so raw patient data never reaches the server.
 */
export async function uploadData(plaintext: string): Promise<TransferUpload> {
  const base = getTransferApiBase();
  if (!base) throw new Error('Transfer service is not configured.');
  const { body, key } = await encrypt(plaintext);
  if (new Blob([body]).size > MAX_TRANSFER_BYTES) {
    throw new Error('Too much data to transfer. Try selecting fewer tabs.');
  }
  const res = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body,
  });
  if (!res.ok) throw new Error(`Upload failed (${res.status}).`);
  const { id, expiresAt } = (await res.json()) as {
    id: string;
    expiresAt: string;
  };
  return { id, expiresAt, key };
}

/** Downloads and decrypts a transfer */
export async function downloadData(id: string, key: string): Promise<string> {
  const base = getTransferApiBase();
  if (!base) throw new Error('Transfer service is not configured.');
  if (!key) {
    throw new Error(
      'The link is missing its decryption key. Rescan the QR code or copy the full link.'
    );
  }
  if (!isEncryptionSupported()) throw new EncryptionUnsupportedError();
  const res = await fetch(`${base}/${encodeURIComponent(id)}`);
  if (!res.ok) {
    throw new Error(
      'Could not download the transfer. The link may have expired.'
    );
  }
  return decrypt(await res.text(), key);
}
