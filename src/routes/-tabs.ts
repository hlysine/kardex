import { FaBed, FaClipboardList, FaDoorOpen, FaUserMd } from 'react-icons/fa';
import type { IconType } from 'react-icons/lib';
import type { Settings } from '../state/settings';

export interface Tab {
  name: string;
  icon: IconType;
  to: Settings['startupPage'];
}

export const tabs: Tab[] = [
  { name: 'Consults', icon: FaUserMd, to: '/consults' },
  { name: 'In-house', icon: FaBed, to: '/inhouse' },
  { name: 'Discharged', icon: FaDoorOpen, to: '/discharged' },
  { name: 'Overview', icon: FaClipboardList, to: '/overview' },
];
