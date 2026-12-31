import type { ResumeAuthority } from '@owebeeone/glial-runtime/assistance';

export const TAB_KEY = 'anchorscad.assistance.tab.v1';
export interface AssistanceTab { supplier: string; namespace: string; enabled: boolean; sequence: number; resume?: ResumeAuthority }
type StoragePort = Pick<Storage, 'getItem' | 'removeItem'>;

/** A copied or new navigation cannot inherit the previous tab's authority. */
export function loadTab(storage: StoragePort, navigation: string, namespace: string, now: number, id: () => string): AssistanceTab {
  let prior: AssistanceTab | undefined;
  try { prior = JSON.parse(storage.getItem(TAB_KEY) ?? 'null') ?? undefined; } catch { /* Invalid retained state is discarded. */ }
  storage.removeItem(TAB_KEY);
  const tab = navigation === 'reload' && prior?.enabled === true && prior.namespace === namespace && typeof prior.supplier === 'string'
    ? prior : { supplier: id(), namespace, enabled: false, sequence: 0 };
  tab.sequence = Number.isSafeInteger(tab.sequence) && tab.sequence >= 0 ? tab.sequence + 1 : 1;
  if (tab.resume && tab.resume.expires <= now) { delete tab.resume; tab.enabled = false; }
  // The connection saves it again only after acquiring exclusive ownership.
  return tab;
}

export function holdTab(locks: LockManager, supplier: string): Promise<() => void> {
  return new Promise((resolve, reject) => {
    void locks.request(`anchorscad-assistance:${supplier}`, { ifAvailable: true }, async lock => {
      if (!lock) { reject(Error('Another tab owns this assistance session')); return; }
      await new Promise<void>(release => resolve(release));
    }).catch(reject);
  });
}
