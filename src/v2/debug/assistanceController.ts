export interface AssistanceStatus {
  enabled: boolean;
  message: string;
  offers: { token: string; consumer: string }[];
}
export interface AssistanceConnection {
  close(preserveOnReload?: boolean): void;
  accept(token: string): void;
  decline(token: string): void;
}

/** Owns one optional debug session; late connection attempts cannot revive it. */
export function createAssistanceController(ports: {
  connect(update: (message: string, offers: AssistanceStatus['offers'], enabled?: boolean) => void, signal: AbortSignal): Promise<AssistanceConnection>;
  clearResume?(): void;
  changed(state: AssistanceStatus): void;
}) {
  let pending: AbortController | undefined;
  let serial = 0, connection: AssistanceConnection | undefined;
  let current: AssistanceStatus = { enabled: false, message: 'Assistance disabled', offers: [] };
  const publish = (state: AssistanceStatus) => { current = state; ports.changed(state); };
  function stop() {
    // A reload may still be fetching config, before a connection owns the grant.
    serial++;
    ports.clearResume?.();
    pending?.abort();
    connection?.close();
    connection = undefined;
    publish({ enabled: false, message: 'Assistance disabled', offers: [] });
  }
  return {
    state: () => current,
    async enable() {
      if (current.enabled) { return; }
      const attempt = ++serial;
      publish({ enabled: true, message: 'Connecting assistance…', offers: [] });
      const abort = new AbortController();
      pending = abort;
      try {
        const opened = await ports.connect((message, offers, enabled = true) => {
          if (serial === attempt) {
            if (!enabled) { serial++; connection = undefined; }
            publish({ enabled, message, offers });
          }
        }, abort.signal);
        if (serial !== attempt) { opened.close(); return; }
        connection = opened;
        pending = undefined;
        if (current.message === 'Connecting assistance…') {
          publish({ enabled: true, message: 'Waiting for an agent', offers: [] });
        }
      } catch (error) {
        if (serial === attempt) {
          publish({ enabled: false, message: error instanceof Error ? error.message : 'Assistance unavailable', offers: [] });
        }
      }
    },
    stop,
    unload() { serial++; pending?.abort(); connection?.close(true); connection = undefined; },
    accept(token: string) { connection?.accept(token); },
    decline(token: string) { connection?.decline(token); },
  };
}
