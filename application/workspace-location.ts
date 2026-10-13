type LocationBrowser = Pick<Window, 'location' | 'history' | 'addEventListener' | 'removeEventListener'>;

// Native hash links are used by the legacy workspace. Publish those changes
// through the supported History API too, so the framework does not restore
// its previous canonical URL on refresh. replaceState adds no history entry.
export function observeWorkspaceLocation(onLocation: (location: string) => void, browser: LocationBrowser = window) {
  const current = () => browser.location.pathname + browser.location.search + browser.location.hash;
  const read = () => onLocation(current());
  const hashChange = () => {
    // Pass application state, not the framework's internal history markers;
    // the framework's public History API integration retains its own state.
    browser.history.replaceState(null, '', current());
    read();
  };
  read();
  browser.addEventListener('hashchange', hashChange);
  browser.addEventListener('popstate', read);
  browser.addEventListener('gm-navigation', read);
  return () => {
    browser.removeEventListener('hashchange', hashChange);
    browser.removeEventListener('popstate', read);
    browser.removeEventListener('gm-navigation', read);
  };
}
