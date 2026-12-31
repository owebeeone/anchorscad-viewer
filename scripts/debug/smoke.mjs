// Run against a freshly started dev:debug instance. No dependency on the MCP host's working directory.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { launchPorts } from '../../src/v2/debug/launchConfig.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const libs = resolve(process.env.ANCHORSCAD_LIBS || '../../chopstitch-wz');
const base = 'http://127.0.0.1:' + launchPorts(process.env).ui;
const gladePort = launchPorts(process.env).glade;
const bridge = join(libs, 'glial-assistance-mcp');
const browser = await chromium.launch();
const page = await browser.newPage();
page.setDefaultTimeout(10_000);
let interrupt = false;
await page.routeWebSocket('ws://127.0.0.1:' + gladePort + '/**', ws => {
  const server = ws.connectToServer();
  server.onMessage(message => {
    if (interrupt) {
      interrupt = false;
      void ws.close();
      void server.close();
    } else { ws.send(message); }
  });
});
page.on('pageerror', error => console.error(error));
const button = name => page.getByRole('button', { name, exact: true });

function startHost() {
  const child = spawn(process.execPath, [
    join(bridge, 'node_modules/tsx/dist/cli.mjs'), '--tsconfig', join(bridge, 'tsconfig.json'),
    join(bridge, 'src/cli.ts'), base + '/__assistance/config', join(libs, 'taut/corpus/glade.ir.json'),
  ], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  async function rpc(method, params = {}) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n');
    const timeout = setTimeout(() => child.kill(), 15_000);
    const line = await lines.next();
    clearTimeout(timeout);
    assert(!line.done, 'MCP process closed or timed out');
    const response = JSON.parse(line.value);
    assert.equal(response.id, id);
    assert(!response.error, response.error?.message);
    return response.result;
  }
  return {
    async init() {
      await rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'viewer-smoke', version: '1' } });
      child.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
      assert((await rpc('tools/list')).tools.some(tool => tool.name === 'executeJavaScript'));
    },
    async call(name, args = {}) {
      return (await rpc('tools/call', { name, arguments: args })).structuredContent;
    },
    close() { child.stdin.end(); child.kill(); },
  };
}

let host = startHost();
async function discover(excluded) {
  for (let i = 0; i < 100; i++) {
    const { sessions } = await host.call('listSessions');
    const found = sessions.find(s => s.identity.application === 'anchorscad' && !excluded.has(s.sessionKey));
    if (found) { return found; }
    await delay(100);
  }
  throw Error('No new session');
}
const counters = result => result.payload.state.values.filter(v => v.grip === 'AnchorSCAD.TestView.Count' && v.role === 'owner');
try {
  await host.init();
  const old = new Set((await host.call('listSessions')).sessions.map(s => s.sessionKey));
  await page.goto(base + '/v2/');
  await page.waitForLoadState('networkidle');
  await button('Close').first().click();
  await button('Open AnchorSCAD menu').click();
  await button('Enable assistance').click();
  await page.keyboard.press('Escape');
  const { sessionKey } = await discover(old);
  const declined = await host.call('requestPairing', { sessionKey });
  assert.equal(declined.status, 'pending');
  assert.notEqual((await host.call('readState', {token: declined.token})).status, 'observed');
  await button('Decline').click();
  assert.equal((await host.call('pairingStatus', {token: declined.token})).status, 'ended');
  const { token } = await host.call('requestPairing', { sessionKey });
  await button('Accept pairing').click();
  assert.equal((await host.call('pairingStatus', {token})).status, 'accepted');
  const before = await host.call('readState', {token});
  assert.equal(before.status, 'observed');
  const values = counters(before);
  console.log('Inspection contexts', values.map(v => v.context));
  assert.equal(values.length, 2);
  assert.notEqual(values[0].context, values[1].context);
  assert(values.every(v => v.writable));
  assert(before.payload.state.values.every(v => !v.writable || v.grip === 'AnchorSCAD.TestView.Count'));
  const { revision, sequence } = before.payload;
  const edit = await host.call('writeValue', { token, ref: values[0].ref, value: 31, expected: { revision, sequence } });
  assert.equal(edit.status, 'applied');
  const edited = await host.call('readState', {token});
  assert.deepEqual(counters(edited).map(v => v.value), [31, 0]);
  const displayed = edited.payload.state.values.find(v =>
    v.grip === values[0].grip && v.ownerContext === values[0].context && v.role === 'destination');
  assert(displayed, 'The first inspection must be visible');
  const js = await host.call('executeJavaScript', {
    token, context: displayed.context, gripKey: displayed.gripKey,
    source: 'document.title = "Inspection " + grip',
    expected: { revision: edited.payload.revision, sequence: edited.payload.sequence },
  });
  assert.equal(js.status, 'applied');
  assert.equal(await page.title(), 'Inspection 31');
  console.log('Consent and scoped edit passed');
  // window.open inherits a copy of sessionStorage, like a duplicated tab.
  const popup = page.waitForEvent('popup');
  await page.evaluate(() => { window.open(location.href); });
  const copy = await popup;
  await copy.waitForSelector('#anchor-open');
  const key = 'anchorscad.assistance.tab.v1';
  assert.equal(await copy.evaluate(k => sessionStorage.getItem(k), key), null);
  const previous = await page.evaluate(k => sessionStorage.getItem(k), key);
  // Simulate a competing reload while the live tab owns the lock.
  await copy.evaluate(([k, v]) => sessionStorage.setItem(k, v), [key, previous]);
  await copy.reload();
  await copy.getByText('Another tab owns this assistance session', {exact: true}).waitFor();
  assert.equal(await copy.evaluate(k => sessionStorage.getItem(k), key), null);
  await copy.close();
  console.log('Copied tab and uncertain ownership passed');
  await page.reload();
  old.add(sessionKey);
  const replacement = await discover(old);
  assert.equal((await host.call('readState', {token})).status, 'observed');
  await page.getByText('Paired — sharing this tab', { exact: true }).first().waitFor();
  assert(await page.locator('#anchor-about .anchor-assistance button').first().isVisible());
  console.log('Verified reload passed');
  await button('Close').first().click();
  await page.setViewportSize({width: 390, height: 740});
  await button('Full screen').click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await button('Stop sharing').click();
  assert(!await page.locator('.anchor-assistance').count());
  assert.notEqual((await host.call('readState', {token})).status, 'observed');
  console.log('Compact full-screen revocation passed');
  await button('Restore').click();
  await page.setViewportSize({width: 1024, height: 768});
  await button('Open AnchorSCAD menu').click();
  await button('Enable assistance').click();
  await page.keyboard.press('Escape');
  old.add(replacement.sessionKey);
  for (const stage of ['config','route','welcome','about']) {
    const candidate = await discover(old);
    old.add(candidate.sessionKey);
    const offer = await host.call('requestPairing', {sessionKey:candidate.sessionKey});
    await button('Accept pairing').click();
    assert.equal((await host.call('pairingStatus', {token: offer.token})).status, 'accepted');
    if (stage === 'about') {
      await button('Open AnchorSCAD menu').click();
      await button('About AnchorSCAD').click();
      await page.locator('#anchor-about').getByText('Stop sharing').click();
    } else {
      const delayed = stage !== 'welcome';
      const path = '**/__assistance/' + stage;
      let resume;
      const gate = new Promise(done => { resume = done; });
      if (delayed) {
        await page.route(path, async route => { await gate; await route.abort().catch(() => {}); });
      }
      const started = delayed ? page.waitForRequest(path) : Promise.resolve();
      await page.reload();
      await started;
      if (!delayed) {
        const successor = await discover(old);
        old.add(successor.sessionKey);
        assert.equal((await host.call('readState', {token:offer.token})).status, 'observed');
        await page.getByText('Paired — sharing this tab',{exact:true}).first().waitFor();
      }
      await page.locator('#anchor-about').getByText('Stop sharing').press('Enter');
      resume();
      if (delayed) { await page.unroute(path); }
    }
    await page.waitForFunction(k => !sessionStorage.getItem(k),key);
    await page.reload();
    await button('Close').first().click();
    await button('Open AnchorSCAD menu').click();
    await button('Enable assistance').click();
    await page.keyboard.press('Escape');
    console.log('Explicit stop passed', stage);
  }
  const next = await discover(old);
  const paired = await host.call('requestPairing', { sessionKey: next.sessionKey });
  await button('Accept pairing').click();
  assert.equal((await host.call('pairingStatus', {token: paired.token})).status, 'accepted');
  host.close();
  host = startHost();
  await host.init();
  assert.equal((await host.call('readState', {token: paired.token})).status, 'refused');
  await button('Stop sharing').click();
  await button('Open AnchorSCAD menu').click();
  await button('Enable assistance').click();
  await page.keyboard.press('Escape');
  old.add(next.sessionKey);
  const fresh = await discover(old);
  const again = await host.call('requestPairing', { sessionKey: fresh.sessionKey });
  assert.equal(again.status, 'pending');
  await button('Accept pairing').click();
  assert.equal((await host.call('pairingStatus', {token: again.token})).status, 'accepted');
  await page.setViewportSize({width:1680,height:940});
  await button('Open Box Cylinder').first().click();
  await page.locator('.inspection img').first().waitFor();
  await button('Open AnchorSCAD menu').click();
  await page.getByText('Viewers',{exact:true}).click();
  await button('GLB').click();
  const panes = page.locator('.scene-pane:visible');
  await panes.first().locator('canvas').waitFor();
  await panes.first().locator('summary').click();
  await button('Duplicate right').click();
  await panes.nth(1).locator('canvas').waitFor();
  for (const pane of [panes.first(),panes.nth(1)]) {
    await pane.getByLabel('Part',{exact:true}).selectOption('default_physical');
    await pane.locator('canvas').waitFor();
  }
  await page.waitForFunction(()=>[...document.querySelectorAll(".scene-pane .scene-zoom button")].every(el=>!el.disabled));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  await delay(250);
  const scenes = await host.call('readState', {token:again.token});
  const parts = scenes.payload.state.values.filter(v=>v.grip === 'AnchorSCAD.Scene.scenePart' && v.role === 'owner');
  assert.equal(parts.length,2);
  assert.notEqual(parts[0].context,parts[1].context);
  assert(parts.every(v=>v.writable && v.value.includes('default_physical')));
  const changed = await host.call('writeValue', {
    token:again.token,ref:parts[0].ref,value:'',
    expected:{revision:scenes.payload.revision,sequence:scenes.payload.sequence},
  });
  assert.equal(changed.status,'applied');
  await page.waitForFunction(()=>[...document.querySelectorAll('.scene-pane select')].filter(el=>el.value==='').length===1);
  assert.deepEqual((await panes.locator('select').evaluateAll(nodes=>nodes.map(n=>n.value))).sort(),['','default_physical']);
  console.log('Two GLBs, independent GRIP edit passed');
  const state = await host.call('readState', {token: again.token});
  const target = counters(state)[0];
  interrupt = true;
  const lost = await host.call('writeValue', {
    token: again.token, ref: target.ref, value: 85,
    expected: { revision: state.payload.revision, sequence: state.payload.sequence },
  });
  assert.notEqual(lost.status, 'applied');
  await page.getByText('Disconnected — enable to pair again', {exact: true}).waitFor();
  await panes.first().getByRole('button',{name:'Zoom in'}).click();
  await panes.first().locator('canvas').waitFor();
  console.log('MCP restart, interrupted write and local viewing passed', lost.status);
} finally {
  host.close();
  await browser.close();
}
