import { cardLabel, newCard, type PatientCard } from '../model/card';
import {
  addCard,
  admitConsult,
  deleteCard,
  dischargePatient,
  putCard,
  readmitPatient,
  rejectConsult,
  restoreConsult,
} from './cards';
import { requestCardFocus, showToast } from './ui';

function withUndo(
  id: string,
  action: (id: string) => PatientCard | undefined,
  verb: string
) {
  const prev = action(id);
  if (prev) showToast(`${verb} ${cardLabel(prev)}`, () => putCard(prev));
}

export const admit = (id: string) => withUndo(id, admitConsult, 'Admitted');
export const reject = (id: string) => withUndo(id, rejectConsult, 'Rejected');
export const restore = (id: string) => withUndo(id, restoreConsult, 'Restored');
export const discharge = (id: string) =>
  withUndo(id, dischargePatient, 'Discharged');
export const readmit = (id: string) =>
  withUndo(id, readmitPatient, 'Readmitted');
export const remove = (id: string) => withUndo(id, deleteCard, 'Deleted');

/** Adds a card and focuses its first field once it renders */
export function addAndEdit(card: PatientCard) {
  addCard(card);
  requestCardFocus(card.id, true);
}

/** Adds an in-house patient; with `undo`, offers to take it back */
export function addInhousePatient(bed: number | null, undo = false) {
  const card = newCard('inhouse', {
    bed,
    bedAssignedAt: bed === null ? null : Date.now(),
  });
  addAndEdit(card);
  if (undo) showToast(`Added ${cardLabel(card)}`, () => deleteCard(card.id));
}
