import { grok } from '@grythjs/plugin-api';
import { AssistanceSupplier, json, signResumeLineage } from '@owebeeone/glial-runtime/assistance';
import { GripAssistance } from '@owebeeone/glial-runtime/assistance/grip';
import { advertise, bindAssistance } from '@owebeeone/glial-runtime/assistance/glade';
import { GladeClient } from '@glade/client-ts/src/client';
import { loadSchema } from '@glade/client-ts/src/taut/schema';
import ir from '@wire/glade.ir.json';
import { createProvider } from '@assistance/provider';
import type { AssistanceConnection, AssistanceStatus } from './assistanceController';
import { holdTab, loadTab, TAB_KEY, type AssistanceTab } from './tab';

export function createAssistanceValues(): GripAssistance {
  return new GripAssistance(grok, {
    id: () => crypto.randomUUID(),
    exclude: value => value.grip === 'AnchorSCAD.Assistance.Status',
    readonly: value => !['AnchorSCAD.TestView.Count','AnchorSCAD.Scene.scenePart'].includes(value.grip),
  });
}

/** Connect a single opted-in tab through its preallocated assistance route. */
export async function connectAssistance(update: (message: string, offers: AssistanceStatus['offers'], enabled?: boolean) => void, signal: AbortSignal): Promise<AssistanceConnection> {
  const configResponse = await fetch('/__assistance/config', { signal });
  if (!configResponse.ok) { throw Error('Assistance configuration unavailable'); }
  const config = await configResponse.json();
  const storage = typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  const navigation = typeof performance === 'undefined' ? 'unknown' : (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? 'unknown';
  const tab: AssistanceTab = storage ? loadTab(storage, navigation, config.namespace, Date.now(), () => crypto.randomUUID()) : { supplier: crypto.randomUUID(), namespace: config.namespace, enabled: false, sequence: 1 };
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (tab.resume && !locks) { delete tab.resume; tab.enabled = false; }
  const save = () => { storage?.setItem(TAB_KEY, JSON.stringify(tab)); };
  const generation = crypto.randomUUID();
  const routeResponse = await fetch('/__assistance/route', {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ generation }),
  });
  if (!routeResponse.ok) { throw Error('Assistance route unavailable'); }
  const route = await routeResponse.json();
  if (route.namespace !== config.namespace) { throw Error('Assistance restarted. Please enable again.'); }
  const identity = { application: 'anchorscad', workspace: config.namespace, supplier: tab.supplier, generation };
  let release: (() => void) | undefined;
  const values = createAssistanceValues();
  const render = () => {
    const pending = host.pending();
    update(host.isPaired() ? 'Paired — sharing this tab' : pending.length ? 'Pairing requested' : 'Waiting for an agent', pending);
  };
  let preserve = false;
  const host = new AssistanceSupplier(identity, createProvider(values), { now: Date.now, id: () => crypto.randomUUID(), changed: render }, {
    grantDurationMs: config.grantDurationMs, resume: tab.resume, resumeScope: 'anchorscad-assistance-v1',
    saveResume: storage && locks ? authority => { if (!preserve) { tab.resume = authority; save(); } } : undefined,
  });
  const client = new GladeClient(loadSchema(ir as never), crypto.randomUUID());
  let binding: ReturnType<typeof bindAssistance> | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let offDrop: (() => void) | undefined;
  let closed = false;
  const close = (preserveOnReload = false) => {
    if (closed) { return; }
    closed = true;
    preserve = preserveOnReload;
    if (timer) { clearInterval(timer); }
    signal.removeEventListener('abort', abort);
    offDrop?.();
    if (binding) { binding.close(); } else { client.close(); }
    host.enable(false);
    release?.();
    if (!preserve) { storage?.removeItem(TAB_KEY); }
  };
  const abort = () => close();
  try {
    signal.throwIfAborted();
    release = locks ? await holdTab(locks, tab.supplier) : undefined;
    signal.throwIfAborted();
    signal.addEventListener('abort', abort, { once: true });
    tab.enabled = true;
    save();
    await client.connect(route.nodeUrl);
    await client.hello('owner');
    binding = bindAssistance(client, route.share, host);
    await binding.ready;
    host.enable(true);
    const publish = async () => advertise(client, route.directoryShare, {
      version: 1n, identity, share: route.share, label: `AnchorSCAD · ${tab.supplier.slice(0, 6)}`,
      capabilities: json({ version: '1', actions: ['writeValue', 'executeJavaScript'], graph: false, subscriptions: false,
        ...(tab.resume ? { resumeLineage: await signResumeLineage(tab.resume, identity, tab.sequence) } : {}) }),
      expires: BigInt(Date.now() + 30_000),
    });
    await publish();
    signal.throwIfAborted();
    timer = setInterval(() => { void publish().catch(() => { close(); update('Disconnected — enable to pair again', [], false); }); }, 10_000);
    offDrop = client.onDrop(() => { close(); update('Disconnected — enable to pair again', [], false); });
    return { close, accept: token => host.accept(token), decline: token => host.decline(token) };
  } catch (error) {
    close(); throw error;
  }
}
