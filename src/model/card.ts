import { z } from 'zod';
import { todayString } from './dates';

const CardStatuses = ['consult', 'rejected', 'inhouse', 'discharged'] as const;
export type CardStatus = (typeof CardStatuses)[number];

export const Dispositions = ['stepdown', 'transfer', 'death'] as const;
type Disposition = (typeof Dispositions)[number];

export const DispositionLabels: Record<Disposition, string> = {
  stepdown: 'Stepped down',
  transfer: 'Transferred',
  death: 'Death',
};

export const StatusLabels: Record<CardStatus, string> = {
  consult: 'Consult',
  rejected: 'Rejected',
  inhouse: 'In-house',
  discharged: 'Discharged',
};

export const StatusRoutes = {
  consult: '/consults',
  rejected: '/consults',
  inhouse: '/inhouse',
  discharged: '/discharged',
} as const satisfies Record<CardStatus, string>;

const TaskSchema = z.object({
  id: z.string(),
  text: z.string().catch(''),
  createdAt: z.number().catch(0),
  completedAt: z.number().nullable().catch(null),
});
export type Task = z.infer<typeof TaskSchema>;

/** Local calendar date, YYYY-MM-DD */
const DateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const PatientCardSchema = z.object({
  id: z.string(),
  status: z.enum(CardStatuses).catch('inhouse'),
  /** Free-text ward + bed or patient ID, used while in Consults */
  location: z.string().catch(''),
  info: z.string().catch(''),
  tasks: z.array(TaskSchema).catch([]),
  bed: z.number().int().nullable().catch(null),
  /** Resolves bed clashes: the latest assignment keeps the bed */
  bedAssignedAt: z.number().nullable().catch(null),
  admissionDate: DateString.nullable().catch(null),
  dischargeDate: DateString.nullable().catch(null),
  dischargedAt: z.number().nullable().catch(null),
  plannedDischarge: z.boolean().catch(false),
  pinned: z.boolean().catch(false),
  disposition: z.enum(Dispositions).nullable().catch(null),
  consultAt: z.number().nullable().catch(null),
  rejectedAt: z.number().nullable().catch(null),
  createdAt: z.number().catch(0),
  /** Decides which copy wins when merging imported cards */
  updatedAt: z.number().catch(0),
});
export type PatientCard = z.infer<typeof PatientCardSchema>;

export function generateId(): string {
  // crypto.randomUUID only exists in secure contexts, e.g. not on a LAN dev server
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newCard(
  status: CardStatus,
  init: Partial<PatientCard> = {}
): PatientCard {
  const now = Date.now();
  const today = todayString();
  const admitted = status === 'inhouse' || status === 'discharged';
  return {
    id: generateId(),
    status,
    location: '',
    info: '',
    tasks: [],
    bed: null,
    bedAssignedAt: null,
    admissionDate: admitted ? today : null,
    dischargeDate: status === 'discharged' ? today : null,
    dischargedAt: status === 'discharged' ? now : null,
    plannedDischarge: false,
    pinned: false,
    disposition: null,
    consultAt: admitted ? null : now,
    rejectedAt: status === 'rejected' ? now : null,
    createdAt: now,
    updatedAt: now,
    ...init,
  };
}

export function cardLabel(card: PatientCard): string {
  switch (card.status) {
    case 'consult':
    case 'rejected':
      return card.location.trim() || 'Consult';
    case 'inhouse':
    case 'discharged':
      return card.bed === null ? 'Bed ?' : `Bed ${card.bed}`;
  }
}

/** First non-empty line of the patient info */
export function cardSnippet(card: PatientCard): string {
  return (
    card.info
      .split('\n')
      .map(l => l.trim())
      .find(l => l.length > 0) ?? ''
  );
}

export function openTasks(card: PatientCard): Task[] {
  return card.tasks.filter(t => t.completedAt === null);
}
