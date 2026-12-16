import { createLazyFileRoute } from '@tanstack/react-router';
import { SiteSettings, useSettings } from '../components/SettingsContext';
import { tabs } from './-tabs';
import { cn, isPWA } from '../utils/uiUtils';
import { Suspense, use, useState } from 'react';
import { useNeedRefresh } from '../utils/pwa';
import StyledMarkdown from '../components/markdown/StyledMarkdown';
import Modal from '../components/Modal';
import { getTransferApiBase } from '../utils/quickTransfer';
import { deleteAllCards, useCards } from '../data/cards';
import { openTransfer } from '../data/ui';

async function cleanReload() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    console.log(`Unregistering ${registrations.length} service workers`);
    await Promise.all(
      registrations.map(r => {
        return r.unregister();
      })
    );
  } finally {
    window.location.href = new URL(window.location.href).origin;
  }
}

const changelogPromise = import('../../CHANGELOG.md?raw').then(module =>
  module.default.replace(/\r\n|\r|\n/g, '\n')
);
function ChangelogText() {
  const content = use(changelogPromise);
  return <StyledMarkdown>{content}</StyledMarkdown>;
}

function Changelog() {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full flex flex-col">
      <button className="btn" onClick={() => setOpen(true)}>
        Open changelog
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)} className="max-h-[90%]">
          <div className="flex items-center w-full justify-between">
            <h3 className="font-bold text-lg">Changelog</h3>
            <button
              className="btn btn-sm btn-circle btn-ghost"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </div>
          <Suspense
            fallback={<span className="skeleton block w-full h-32 my-4"></span>}
          >
            <ChangelogText />
          </Suspense>
        </Modal>
      )}
    </div>
  );
}

function SettingsToggle({
  settingsKey,
  label,
}: {
  settingsKey: keyof {
    [T in keyof SiteSettings as SiteSettings[T] extends boolean ? T : never]: T;
  };
  label: string;
}) {
  const [value, setValue] = useSettings(settingsKey);
  return (
    <label className="label inline-flex justify-between items-center">
      <span className="text-base-content">{label}</span>
      <input
        type="checkbox"
        className="toggle"
        checked={value}
        onChange={e => setValue(e.target.checked)}
      />
    </label>
  );
}

function StartupPageSelect() {
  const [startupPage, setStartupPage] = useSettings('startupPage');
  return (
    <label className="label inline-flex justify-between items-center gap-4">
      <span className="text-base-content">Startup page</span>
      <select
        className="select select-bordered max-w-40"
        value={startupPage}
        onChange={e =>
          setStartupPage(e.target.value as SiteSettings['startupPage'])
        }
      >
        {tabs.map(tab => (
          <option key={tab.to} value={tab.to}>
            {tab.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Optional positive integer setting; empty input = off */
function NumberSetting({
  settingsKey,
  label,
  description,
  unit,
  placeholder = 'Off',
}: {
  settingsKey: 'physicalBeds' | 'bedCapacity' | 'purgeDays';
  label: string;
  description: string;
  unit: string;
  /** Shown when empty, e.g. the value that applies instead */
  placeholder?: string;
}) {
  const [value, setValue] = useSettings(settingsKey);
  return (
    <div className="flex flex-col gap-1">
      <label className="label inline-flex justify-between items-center gap-4">
        <span className="text-base-content">{label}</span>
        <label className="input input-bordered w-40 shrink-0">
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder={placeholder}
            value={value ?? ''}
            onChange={e => {
              const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
              setValue(Number.isNaN(n) || n <= 0 ? null : n);
            }}
          />
          <span className="text-base-content/50 text-sm">{unit}</span>
        </label>
      </label>
      <p className="text-sm text-base-content/60">{description}</p>
    </div>
  );
}

/** Each capacity falls back to the other, shown as the placeholder */
function CapacitySettings() {
  const [physicalBeds] = useSettings('physicalBeds');
  const [bedCapacity] = useSettings('bedCapacity');
  return (
    <>
      <NumberSetting
        settingsKey="physicalBeds"
        label="Physical beds"
        unit="beds"
        placeholder={bedCapacity?.toString() ?? 'Off'}
        description="All beds in the unit, including closed ones. Sets the bed map layout. Leave empty to use the operational capacity."
      />
      <NumberSetting
        settingsKey="bedCapacity"
        label="Operational capacity"
        unit="beds"
        placeholder={physicalBeds?.toString() ?? 'Off'}
        description="Beds you can currently admit to, given staffing or rooms out of use. Used for bed status. Leave empty to use the physical beds."
      />
    </>
  );
}

function QuickTransfer() {
  const configured = getTransferApiBase() !== '';
  return (
    <div className="w-full flex flex-col">
      <button
        className={cn('btn', !configured && 'btn-disabled')}
        onClick={() => openTransfer()}
      >
        Quick transfer
      </button>
      <p className="text-sm text-error mt-2">
        Transfer patient cards to another device by scanning a QR code. Single
        cards can be transferred from the card menu.
        {!configured && ' (Unavailable: transfer service not configured.)'}
      </p>
    </div>
  );
}

function DeleteAllData() {
  const cards = useCards();
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full flex flex-col">
      <button
        className={cn('btn btn-error btn-outline')}
        disabled={cards.length === 0}
        onClick={() => setOpen(true)}
      >
        Delete all patient data
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <p className="font-semibold">Delete all patient cards?</p>
          <p className="text-sm text-base-content/60 mt-1">
            {cards.length} card{cards.length !== 1 ? 's' : ''} in all tabs will
            be permanently deleted from this device. This cannot be undone.
          </p>
          <div className="modal-action">
            <button
              className="btn btn-error"
              onClick={() => {
                deleteAllCards();
                setOpen(false);
              }}
            >
              Delete all
            </button>
            <button className="btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ForceUpdate() {
  return (
    <div className="w-full flex flex-col">
      <button className="btn btn-error btn-outline" onClick={cleanReload}>
        Force Update
      </button>
      <p className="text-sm text-error mt-2">
        Make sure you have a stable internet connection before proceeding.
      </p>
    </div>
  );
}

function Settings() {
  const pwa = isPWA();
  const needRefresh = useNeedRefresh();
  return (
    <div className="flex-1 flex p-4 flex-col gap-2 w-full mt-2 max-w-250 self-center overflow-y-auto *:shrink-0">
      <h1 className="text-4xl font-bold">Kardex</h1>
      <p className="text-xl">ICU patient and bed status tracker</p>
      <p className="text-sm">
        Version {String(import.meta.env.VITE_PACKAGE_VERSION)}
      </p>
      <Changelog />
      <div className="divider" />
      {pwa ? (
        <p>Successfully installed as a Progressive Web App.</p>
      ) : (
        <p>
          Install this site as a Progressive Web App for quick access. Select{' '}
          <b>Add to Home Screen</b> in your browser menu to get started.
        </p>
      )}
      {needRefresh ? (
        <p className="text-sm">- Update available. Please refresh the page</p>
      ) : (
        <p className="text-sm">- Up to date</p>
      )}
      <p className="text-sm">- Patient data is stored on this device only</p>
      <div className="divider" />
      <div className="flex flex-col gap-8 w-full max-w-100 self-center pb-8">
        <h2 className="text-2xl font-bold">Settings</h2>
        <SettingsToggle
          key="isDark"
          settingsKey="isDark"
          label="Use Dark Mode"
        />
        <StartupPageSelect />
        <SettingsToggle
          key="showBedMap"
          settingsKey="showBedMap"
          label="Show bed row in In-house"
        />
        <CapacitySettings />
        <NumberSetting
          settingsKey="purgeDays"
          label="Auto-delete after"
          unit="days"
          description="Automatically delete discharged and rejected cards older than this. Leave empty to keep them."
        />
        <QuickTransfer />
        <DeleteAllData />
        <ForceUpdate />
      </div>
    </div>
  );
}

export const Route = createLazyFileRoute('/settings')({
  component: Settings,
});
