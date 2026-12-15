import { FaBed, FaClipboardList, FaDoorOpen, FaUserMd } from 'react-icons/fa';
import { IconType } from 'react-icons/lib';
import type { SiteSettings } from '../components/SettingsContext';

export interface Tab {
  name: string;
  icon: IconType;
  to: SiteSettings['startupPage'];
}

export const tabs: Tab[] = [
  { name: 'Consults', icon: FaUserMd, to: '/consults' },
  { name: 'In-house', icon: FaBed, to: '/inhouse' },
  { name: 'Discharged', icon: FaDoorOpen, to: '/discharged' },
  { name: 'Overview', icon: FaClipboardList, to: '/overview' },
];
