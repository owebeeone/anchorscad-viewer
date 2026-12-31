import { describe, expect, it } from 'vitest';
import { loadTab, TAB_KEY } from './tab';

describe('debug tab identity', () => {
  it('retains the supplier only for an ordinary reload of the same runtime', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
    const first = loadTab(storage, 'navigate', 'one', 0, () => 'supplier-one');
    expect(first.sequence).toBe(1);
    first.enabled = true; storage.setItem(TAB_KEY, JSON.stringify(first));
    const reloaded = loadTab(storage, 'reload', 'one', 0, () => 'unused');
    expect(reloaded.supplier).toBe('supplier-one'); expect(reloaded.sequence).toBe(2);
    const copied = loadTab(storage, 'navigate', 'one', 0, () => 'supplier-two');
    expect(copied.supplier).toBe('supplier-two'); expect(copied.sequence).toBe(1); expect(copied.resume).toBeUndefined();
    const freshSession = loadTab(storage, 'reload', 'other', 0, () => 'supplier-three');
    expect(freshSession.supplier).toBe('supplier-three'); expect(freshSession.sequence).toBe(1);
  });
  it('clears expired reload authority', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } };
    storage.setItem(TAB_KEY, JSON.stringify({ supplier: 's', namespace: 'one', enabled: true, resume: { expires: 10 } }));
    const tab = loadTab(storage, 'reload', 'one', 10, () => 'new');
    expect(tab.enabled).toBe(false);
    expect(tab.resume).toBeUndefined();
  });
});
