import {
  admitConsult,
  cardLabel,
  deleteCard,
  dischargePatient,
  putCard,
  readmitPatient,
  rejectConsult,
  restoreConsult,
  type PatientCard,
} from './cards';
import { showToast } from './ui';

function withUndo(
  id: string,
  action: (id: string) => PatientCard | undefined,
  message: (card: PatientCard) => string
) {
  const prev = action(id);
  if (!prev) return;
  showToast(message(prev), () => putCard(prev));
}

export const admit = (id: string) =>
  withUndo(id, admitConsult, c => `Admitted ${cardLabel(c)}`);

export const reject = (id: string) =>
  withUndo(id, rejectConsult, c => `Rejected ${cardLabel(c)}`);

export const restore = (id: string) =>
  withUndo(id, restoreConsult, c => `Restored ${cardLabel(c)}`);

export const discharge = (id: string) =>
  withUndo(id, dischargePatient, c => `Discharged ${cardLabel(c)}`);

export const readmit = (id: string) =>
  withUndo(id, readmitPatient, c => `Readmitted ${cardLabel(c)}`);

export const remove = (id: string) =>
  withUndo(id, deleteCard, c => `Deleted ${cardLabel(c)}`);
