import { z } from 'zod';
import {
  PatientCardSchema,
  type CardStatus,
  type PatientCard,
} from '../model/card';
import { flushWrites } from '../state/cardDb';
import { cardsReady, getCards, mergeCards } from '../state/cards';
import { parseSettings, settingsAtom } from '../state/settings';
import { store } from '../state/store';
import {
  decrypt,
  encrypt,
  EncryptionUnsupportedError,
  isEncryptionSupported,
} from './e2e';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Transfer service base URL from VITE_TRANSFER_API_URL; empty if unset */
export function getTransferApiBase(): string {
  return String(import.meta.env.VITE_TRANSFER_API_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
}

/**
 * The link encoded in the QR code. The key is in the fragment, which browsers
 * never send to a server.
 */
export function buildImportLink(id: string, key: string): string {
  return `${window.location.origin}/import?id=${encodeURIComponent(id)}#k=${key}`;
}

export function readImportKey(): string {
  return new URLSearchParams(window.location.hash.slice(1)).get('k') ?? '';
}

/** base64url, unpadded, of a 256-bit key */
const KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Recognises a transfer link from any origin, since the app may be hosted in
 * several places. Returns null for anything else.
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

const PayloadSchema = z.object({
  app: z.literal('kardex'),
  version: z.literal(1),
  settings: z.string().optional(),
  cards: z.array(z.unknown()),
});

export interface ExportOptions {
  /** Takes precedence over `statuses` */
  cardIds?: string[] | null;
  statuses?: CardStatus[];
  includeSettings?: boolean;
}

export function selectCards({ cardIds, statuses }: ExportOptions) {
  const cards = getCards();
  if (cardIds) {
    const ids = new Set(cardIds);
    return cards.filter(c => ids.has(c.id));
  }
  if (statuses) return cards.filter(c => statuses.includes(c.status));
  return cards;
}

export function exportData(options: ExportOptions): string {
  return JSON.stringify({
    app: 'kardex',
    version: 1,
    ...(options.includeSettings
      ? { settings: JSON.stringify(store.get(settingsAtom)) }
      : {}),
    cards: selectCards(options),
  } satisfies z.infer<typeof PayloadSchema>);
}

/** Replaces settings if included and merges cards, newest edit winning */
export async function importData(json: string) {
  const parsed = PayloadSchema.safeParse(JSON.parse(json));
  if (!parsed.success) throw new Error('Invalid transfer data.');
  const { settings, cards: rawCards } = parsed.data;
  if (settings) store.set(settingsAtom, parseSettings(settings));
  const cards: PatientCard[] = [];
  for (const raw of rawCards) {
    const card = PatientCardSchema.safeParse(raw);
    if (card.success) cards.push(card.data);
  }
  await cardsReady;
  const result = mergeCards(cards);
  await flushWrites();
  return { ...result, cards };
}

export interface TransferUpload {
  id: string;
  expiresAt: string;
  key: string;
}

/** Throws before any request is made if the data can't be encrypted */
export async function uploadData(plaintext: string): Promise<TransferUpload> {
  const base = getTransferApiBase();
  if (!base) throw new Error('Transfer service is not configured.');
  const { body, key } = await encrypt(plaintext);
  if (new Blob([body]).size > MAX_UPLOAD_BYTES) {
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
