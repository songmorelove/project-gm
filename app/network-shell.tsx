import { NetworkFrame } from "./network-frame";
import { simEnabled } from "@/application/players-network-sim";

/** The players network's own LinkedIn-style chrome (app/network-frame.tsx); the Thai league pages keep theirs. */
export function NetworkShell({ children, footballData }: { children: React.ReactNode; footballData?: boolean }) {
  return <NetworkFrame footballData={footballData} sim={simEnabled()}>{children}</NetworkFrame>;
}
