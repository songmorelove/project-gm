import type { Metadata } from 'next';
import SquadPage from './squad-page';
import { networkMeta } from '@/application/players-network-picture';
// The bare address opens the players feed, so its link preview is the network's (21 Dec 2026); the tab title stays.
export const metadata: Metadata = networkMeta('/');
export const dynamic='force-dynamic';
export default function Page(){return <SquadPage/>;}
