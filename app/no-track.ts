/** Whether this browser is left out of the visit counts: localStorage 'gm-no-track' (usage-tracker.tsx reads it too).
 *  For useSyncExternalStore, so it is only read once the page is in the browser. */
export const readNoTrack = () => { try { return localStorage.getItem("gm-no-track") === "1"; } catch { return false; } };
export const subscribeNoTrack = (fn: () => void) => { addEventListener("gm-no-track", fn); addEventListener("storage", fn); return () => { removeEventListener("gm-no-track", fn); removeEventListener("storage", fn); }; };
export const setNoTrack = (on: boolean) => { try { if (on) localStorage.setItem("gm-no-track", "1"); else localStorage.removeItem("gm-no-track"); dispatchEvent(new Event("gm-no-track")); } catch { /* storage blocked */ } };
