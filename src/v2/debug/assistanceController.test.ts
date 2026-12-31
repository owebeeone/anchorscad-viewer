import { describe, expect, it } from 'vitest';
import { createAssistanceController } from './assistanceController';

describe('assistance controls', () => {
  it('stays disabled until requested and stops a connected session', async () => {
    let opens = 0, closes = 0, accepted = '';
    const controller = createAssistanceController({
      connect: async () => { opens++; return { close: () => { closes++; }, accept: token => { accepted = token; }, decline: () => {} }; },
      changed: () => {},
    });
    expect(opens).toBe(0);
    await controller.enable();
    expect(controller.state().enabled).toBe(true);
    controller.accept('offer');
    expect(accepted).toBe('offer');
    controller.stop();
    expect(closes).toBe(1);
    expect(controller.state().enabled).toBe(false);
  });

  it('closes a late connection after stop', async () => {
    let resolve!: (value: { close(): void; accept(token: string): void; decline(token: string): void }) => void;
    let closes = 0;
    let signal: AbortSignal | undefined;
    const controller = createAssistanceController({
      connect: (_, abort) => new Promise(r => { signal = abort; resolve = r; }),
      changed: () => {},
    });
    const pending = controller.enable();
    controller.stop();
    expect(signal?.aborted).toBe(true);
    resolve({ close: () => { closes++; }, accept: () => {}, decline: () => {} });
    await pending;
    expect(closes).toBe(1);
    expect(controller.state().enabled).toBe(false);
  });

  it('distinguishes a reload teardown from an explicit stop', async () => {
    let preserved = false;
    const controller = createAssistanceController({
      connect: async () => ({ close: preserve => { preserved = preserve === true; }, accept: () => {}, decline: () => {} }),
      changed: () => {},
    });
    await controller.enable();
    controller.unload();
    expect(preserved).toBe(true);
  });

  it('returns to a disabled state after a connection drop', async () => {
    let update!: (message: string, offers: [], enabled?: boolean) => void;
    const controller = createAssistanceController({
      connect: async changed => { update = changed; return { close: () => {}, accept: () => {}, decline: () => {} }; },
      changed: () => {},
    });
    await controller.enable();
    update('Disconnected', [], false);
    expect(controller.state().enabled).toBe(false);
    expect(controller.state().message).toBe('Disconnected');
  });
});
