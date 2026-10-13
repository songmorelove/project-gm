/** Selection is only a UI hint; callers supply the authorized workspace library. */
export function initialTactic<T extends {id: string; isDefault: boolean}>(plans: T[], href: string): T | null {
  const requested = new URL(href).searchParams.get('lineUp');
  return plans.find(plan => plan.id === requested) ?? plans.find(plan => plan.isDefault) ?? plans[0] ?? null;
}

export function tacticSelectionUrl(href: string, id: string | null): string {
  const url = new URL(href);
  if (id) url.searchParams.set('lineUp', id);
  else url.searchParams.delete('lineUp');
  return url.pathname + url.search + url.hash;
}
