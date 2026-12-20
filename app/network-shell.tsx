import { NetworkFrame } from "./network-frame";

/** The players network's own LinkedIn-style chrome (app/network-frame.tsx); the Thai league pages keep theirs. */
export function NetworkShell({ children, footballData }: { children: React.ReactNode; footballData?: boolean }) {
  return <NetworkFrame footballData={footballData}>{children}</NetworkFrame>;
}
