import { createAtomValueTap, useGrip } from '@owebeeone/grip-react';
import { defineGrip, grok } from '@grythjs/plugin-api';
import { PANEL } from '../shell/state';
import { ASSISTANCE, STATUS } from '../shell/slots';
import { createAssistanceController, type AssistanceStatus } from './assistanceController';
import { connectAssistance } from './connection';
import { TAB_KEY } from './tab';
import './assistance.css';

const SESSION = defineGrip<AssistanceStatus>('AnchorSCAD.Assistance.Status');
const disabled = 'Assistance disabled';
const session = createAtomValueTap(SESSION, { initial: { enabled: false, message: disabled, offers: [] } });
const controller = createAssistanceController({ connect: connectAssistance, clearResume() {
  try { sessionStorage.removeItem(TAB_KEY); } catch { /* Storage is unavailable. */ }
}, changed: state => session.set(state) });

function AssistanceControls() {
  const state = useGrip(SESSION) ?? session.get();
  return <section aria-label="Assistance">
    {state.enabled ? <Sharing state={state} /> : <p>{state.message}</p>}
    {!state.enabled && <button type="button" onClick={() => { void controller.enable(); }}>Enable assistance</button>}
  </section>;
}

// Lives alongside the desktop so consent and revocation don't depend on sidebar state.
function AssistanceIndicator() {
  const state = useGrip(SESSION) ?? session.get();
  const panel = useGrip(PANEL);
  if (panel === 'menu' || (!state.enabled && state.message === disabled)) { return null; }
  return <section className="anchor-assistance" aria-label="Assistance sharing status">
    <Sharing state={state} />
  </section>;
}

function Sharing({state}: {state: AssistanceStatus}) {
  return <>
    <span role="status">{state.message}</span>
    <button type="button" onClick={controller.stop}>{state.enabled ? 'Stop sharing' : 'Dismiss'}</button>
    {state.offers.map(offer => <div key={offer.token}>
      <p>Allow <b>{offer.consumer}</b> to inspect viewer state, edit supported values and run JavaScript
        with all the privileges of this page?</p>
      <button type="button" onClick={() => controller.accept(offer.token)}>Accept pairing</button>
      <button type="button" onClick={() => controller.decline(offer.token)}>Decline</button>
    </div>)}
  </>;
}

grok.registerTap(session);
grok.registerTap(createAtomValueTap(STATUS, { initial: AssistanceIndicator }));
grok.registerTap(createAtomValueTap(ASSISTANCE, { initial: AssistanceControls }));
window.addEventListener('pagehide', event => {
  if (event.persisted) { controller.stop(); }
  else { controller.unload(); }
});
try {
  const previous = JSON.parse(sessionStorage.getItem(TAB_KEY) ?? 'null');
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (previous?.enabled && navigation?.type === 'reload') { void controller.enable(); }
  else { sessionStorage.removeItem(TAB_KEY); }
} catch { /* Storage unavailable. Never infer consent. */ }
