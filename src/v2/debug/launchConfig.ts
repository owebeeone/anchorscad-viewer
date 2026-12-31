function port(value: string | undefined, fallback: number): number {
  if (value === undefined) { return fallback; }
  if (!/^\d+$/.test(value)) { throw Error('Port must be an integer between 1 and 65535'); }
  const result = Number(value);
  if (!Number.isInteger(result) || result < 1 || result > 65535) { throw Error('Port must be an integer between 1 and 65535'); }
  return result;
}

export function launchPorts(environment: Record<string, string | undefined>) {
  const glade = port(environment.ANCHORSCAD_GLADE_PORT, 9299);
  const ui = port(environment.ANCHORSCAD_UI_PORT, 5280);
  if (glade === ui) { throw Error('Glade and UI ports must differ'); }
  return { glade, ui };
}
