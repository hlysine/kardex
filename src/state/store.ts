import { getDefaultStore } from 'jotai';

/** The app's Jotai store, for reading and writing atoms outside React */
export const store = getDefaultStore();
