import { createLazyFileRoute } from '@tanstack/react-router';
import { useAtomValue } from 'jotai';
import { Suspense, use, useState } from 'react';
import StyledMarkdown from '../components/markdown/StyledMarkdown';
import Modal from '../components/Modal';
import { cardsAtom, deleteAllCards } from '../state/cards';
import { needRefreshAtom } from '../state/pwa';
import { useSetting, type Settings } from '../state/settings';
import { openTransfer } from '../state/ui';
import { getTransferApiBase } from '../utils/quickTransfer';
import { cn, isPWA } from '../utils/uiUtils';
import { tabs } from './-tabs';

type KeysOfType<T> = {
  [K in keyof Settings]: Settings[K] extends T ? K : never;
}[keyof Settings];

async function cleanReload() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map(r => r.unregister()));
  } finally {
    window.location.href = window.location.origin;
  }
}

const changelogPromise = import('../../CHANGELOG.md?raw').then(module =>
  module.default.replace(/\r\n|\r|\n/g, '\n')
);

function ChangelogText() {
  return <StyledMarkdown>{use(changelogPromise)}</StyledMarkdown>;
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
            fallback={<span className="skeleton block w-full h-32 my-4" />}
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
  settingsKey: KeysOfType<boolean>;
  label: string;
}) {
  const [value, setValue] = useSetting(settingsKey);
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
  const [startupPage, setStartupPage] = useSetting('startupPage');
  return (
    <label className="label inline-flex justify-between items-center gap-4">
      <span className="text-base-content">Startup page</span>
      <select
        className="select select-bordered max-w-40"
        value={startupPage}
        onChange={e =>
          setStartupPage(e.target.value as Settings['startupPage'])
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

/** An optional positive integer; an empty box clears it */
function NumberSetting({
  settingsKey,
  label,
  description,
  unit,
  placeholder = 'Off',
}: {
  settingsKey: KeysOfType<number | null>;
  label: string;
  description: string;
  unit: string;
  placeholder?: string;
}) {
  const [value, setValue] = useSetting(settingsKey);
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

function CapacitySettings() {
  const [physicalBeds] = useSetting('physicalBeds');
  const [bedCapacity] = useSetting('bedCapacity');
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
  const count = useAtomValue(cardsAtom).length;
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full flex flex-col">
      <button
        className="btn btn-error btn-outline"
        disabled={count === 0}
        onClick={() => setOpen(true)}
      >
        Delete all patient data
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <p className="font-semibold">Delete all patient cards?</p>
          <p className="text-sm text-base-content/60 mt-1">
            {count} card{count !== 1 ? 's' : ''} in all tabs will be permanently
            deleted from this device. This cannot be undone.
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

function SettingsPage() {
  const needRefresh = useAtomValue(needRefreshAtom);
  return (
    <div className="flex-1 flex p-4 flex-col gap-2 w-full mt-2 max-w-250 self-center overflow-y-auto *:shrink-0">
      <h1 className="text-4xl font-bold">Kardex</h1>
      <p className="text-xl">ICU patient and bed status tracker</p>
      <p className="text-sm">
        Version {String(import.meta.env.VITE_PACKAGE_VERSION)}
      </p>
      <Changelog />
      <div className="divider" />
      {isPWA() ? (
        <p>Successfully installed as a Progressive Web App.</p>
      ) : (
        <p>
          Install this site as a Progressive Web App for quick access. Select{' '}
          <b>Add to Home Screen</b> in your browser menu to get started.
        </p>
      )}
      <p className="text-sm">
        {needRefresh
          ? '- Update available. Please refresh the page'
          : '- Up to date'}
      </p>
      <p className="text-sm">- Patient data is stored on this device only</p>
      <div className="divider" />
      <div className="flex flex-col gap-8 w-full max-w-100 self-center pb-8">
        <h2 className="text-2xl font-bold">Settings</h2>
        <SettingsToggle settingsKey="isDark" label="Use Dark Mode" />
        <StartupPageSelect />
        <SettingsToggle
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
  component: SettingsPage,
});
