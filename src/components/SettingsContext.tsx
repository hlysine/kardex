import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';

export const SiteSettingsSchema = z.object({
  isDark: z.boolean().default(false).catch(false),
  startupPage: z
    .enum(['/consults', '/inhouse', '/discharged', '/overview'])
    .default('/inhouse')
    .catch('/inhouse'),
  /** Show the bed row / map at the top of In-house */
  showBedMap: z.boolean().default(true).catch(true),
  /** Number of physical beds in the unit; fixes the bed map layout */
  physicalBeds: z
    .number()
    .int()
    .positive()
    .nullable()
    .default(null)
    .catch(null),
  /**
   * Operational (admitting) capacity, after staffing limits, closed rooms
   * etc. Stored under the original key so existing values carry over.
   */
  bedCapacity: z.number().int().positive().nullable().default(null).catch(null),
  /** Auto-delete discharged/rejected cards older than this many days */
  purgeDays: z.number().int().positive().nullable().default(null).catch(null),
});

export type SiteSettings = z.infer<typeof SiteSettingsSchema>;

const initialSettings = SiteSettingsSchema.parse({});

class SyncSubscription {
  private listeners: (() => void)[] = [];

  public subscribe = (listener: () => void) => {
    this.listeners = [...this.listeners, listener];
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  };

  public emitChange() {
    this.listeners.forEach(listener => listener());
  }
}

class SettingsStore {
  private settings: SiteSettings = initialSettings;

  private subscriptions: Record<keyof SiteSettings, SyncSubscription> =
    Object.fromEntries(
      Object.keys(this.settings).map(key => [key, new SyncSubscription()])
    ) as Record<keyof SiteSettings, SyncSubscription>;

  public save() {
    window.localStorage.setItem('siteSettings', JSON.stringify(this.settings));
  }

  public load() {
    const settings = window.localStorage.getItem('siteSettings');
    if (settings) {
      try {
        const json: unknown = JSON.parse(settings);
        this.settings = SiteSettingsSchema.parse(json);
        Object.values(this.subscriptions).forEach(sub => sub.emitChange());
      } catch (e) {
        console.error('Failed to load settings', e);
        this.save();
      }
    }
  }

  public set<const T extends keyof SiteSettings>(
    key: T,
    value: SiteSettings[T]
  ) {
    this.settings[key] = value;
    this.save();
    this.subscriptions[key].emitChange();
  }

  public get<const T extends keyof SiteSettings>(key: T): SiteSettings[T] {
    return this.settings[key];
  }

  public getSubscriber<const T extends keyof SiteSettings>(
    key: T
  ): (listener: () => void) => () => void {
    return this.subscriptions[key].subscribe;
  }
}

// clean up old settings
(() => {
  window.localStorage.removeItem('theme');
  window.localStorage.removeItem('isdark');
  window.localStorage.removeItem('isDark');
  window.localStorage.removeItem('searchQuery');
  window.localStorage.removeItem('tab');
  window.localStorage.removeItem('quickmed-todos');
  window.localStorage.removeItem('todo-text');
  window.localStorage.removeItem('todo-sort');
})();

const settingsStore = new SettingsStore();
settingsStore.load();

export { settingsStore };

export function useSettings<const T extends keyof SiteSettings>(key: T) {
  const getter = useCallback(() => settingsStore.get(key), [key]);
  const setter = useCallback(
    (value: SiteSettings[T]) => settingsStore.set(key, value),
    [key]
  );
  const value = useSyncExternalStore(settingsStore.getSubscriber(key), getter);
  return [value, setter] as const;
}

/**
 * Bed capacities. Each falls back to the other when not set, so a single
 * value works for both.
 * - physical: number of beds in the unit, used for the bed map layout
 * - operational: beds that can currently be admitted to, used for bed status
 */
export function useCapacity() {
  const [physicalBeds] = useSettings('physicalBeds');
  const [bedCapacity] = useSettings('bedCapacity');
  return {
    physical: physicalBeds ?? bedCapacity,
    operational: bedCapacity ?? physicalBeds,
  };
}
