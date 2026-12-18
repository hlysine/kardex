import { atom, useAtom, useAtomValue, type WritableAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { z } from 'zod';
import { store } from './store';

const SettingsSchema = z.object({
  isDark: z.boolean().catch(false),
  startupPage: z
    .enum(['/consults', '/inhouse', '/discharged', '/overview'])
    .catch('/inhouse'),
  showBedMap: z.boolean().catch(true),
  physicalBeds: z.number().int().positive().nullable().catch(null),
  bedCapacity: z.number().int().positive().nullable().catch(null),
  purgeDays: z.number().int().positive().nullable().catch(null),
});

export type Settings = z.infer<typeof SettingsSchema>;
type SettingKey = keyof Settings;

const STORAGE_KEY = 'siteSettings';

/** Parses stored or imported settings, filling invalid or missing values */
export function parseSettings(json: string | null): Settings {
  let value: unknown = {};
  try {
    value = JSON.parse(json ?? '{}');
  } catch {}
  return SettingsSchema.parse(
    typeof value === 'object' && value !== null ? value : {}
  );
}

export const settingsAtom = atomWithStorage<Settings>(
  STORAGE_KEY,
  parseSettings(null),
  {
    getItem: key => parseSettings(localStorage.getItem(key)),
    setItem: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
    removeItem: key => localStorage.removeItem(key),
    subscribe: (key, callback) => {
      const onStorage = (e: StorageEvent) => {
        if (e.storageArea === localStorage && e.key === key) {
          callback(parseSettings(e.newValue));
        }
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    },
  },
  { getOnInit: true }
);

type SettingAtom<K extends SettingKey> = WritableAtom<
  Settings[K],
  [Settings[K]],
  void
>;

function settingAtom<K extends SettingKey>(key: K): SettingAtom<K> {
  return atom(
    get => get(settingsAtom)[key],
    (get, set, value: Settings[K]) =>
      set(settingsAtom, { ...get(settingsAtom), [key]: value })
  );
}

const settingAtoms = Object.fromEntries(
  Object.keys(parseSettings(null)).map(key => [
    key,
    settingAtom(key as SettingKey),
  ])
) as { [K in SettingKey]: SettingAtom<K> };

/** `[value, setValue]` for a single setting */
export function useSetting<K extends SettingKey>(key: K) {
  return useAtom(settingAtoms[key]);
}

export function getSetting<K extends SettingKey>(key: K): Settings[K] {
  return store.get(settingsAtom)[key];
}

/**
 * Each capacity falls back to the other, so setting either one is enough.
 * - physical: all beds in the unit; fixes the bed map layout
 * - operational: beds currently available for admission; used for bed status
 */
const capacityAtom = atom(get => {
  const { physicalBeds, bedCapacity } = get(settingsAtom);
  return {
    physical: physicalBeds ?? bedCapacity,
    operational: bedCapacity ?? physicalBeds,
  };
});

export function useCapacity() {
  return useAtomValue(capacityAtom);
}
