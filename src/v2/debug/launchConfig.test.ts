import { describe, expect, it } from 'vitest';
import { launchPorts } from './launchConfig';

describe('debug launch configuration', () => {
  it('uses separate default Glade and UI ports', () => {
    expect(launchPorts({})).toEqual({ glade: 9299, ui: 5280 });
  });
  it('accepts explicit ports and rejects invalid or colliding values', () => {
    expect(launchPorts({ ANCHORSCAD_GLADE_PORT: '9299', ANCHORSCAD_UI_PORT: '5181' })).toEqual({ glade: 9299, ui: 5181 });
    for (const value of ['0', '65536', '1.5', 'abc']) {
      expect(() => launchPorts({ ANCHORSCAD_GLADE_PORT: value })).toThrow();
    }
    expect(() => launchPorts({ ANCHORSCAD_GLADE_PORT: '5280' })).toThrow();
  });
});
