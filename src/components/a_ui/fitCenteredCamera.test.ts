import { expect, it, vi } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { ArcballControls } from 'three-stdlib';
import { applyProps } from '@react-three/fiber';
import { fitCenteredCamera, previewCamera } from './fitCenteredCamera';

it.each([[228, 400], [960, 540], [400, 400]])('fits a washer in a %i by %i panel on first and repeat visits', (w, h) => {
    const camera = new PerspectiveCamera(50);
    const radius = Math.hypot(25, 25, 2);
    expect(fitCenteredCamera(camera, radius, w, h)).toBe(true);
    const initial = camera.position.clone();
    for (const x of [-25, 25]) for (const y of [-25, 25]) for (const z of [-2, 2]) {
        const projected = new Vector3(x, y, z).project(camera);
        expect(Math.max(...projected.toArray().map(Math.abs))).toBeLessThan(1);
    }
    camera.position.set(2, 2, 2);
    camera.zoom = 8;
    fitCenteredCamera(camera, radius, w, h);
    expect(camera.position.equals(initial)).toBe(true);
    expect(camera.zoom).toBe(1);
});

it('waits for geometry and a measured panel', () => {
    const camera = new PerspectiveCamera();
    expect(fitCenteredCamera(camera, 0, 500, 400)).toBe(false);
    expect(fitCenteredCamera(camera, 20, 0, 400)).toBe(false);
    expect(camera.position.length()).toBe(0);
});

it.each([[0, 0, 0], [16, -9, 27]])('matches the PNG orientation at center (%i, %i, %i)', (x, y, z) => {
    const center = new Vector3(x, y, z);
    const camera = new PerspectiveCamera(50);
    fitCenteredCamera(camera, 10, 800, 600, center);
    const direction = camera.getWorldDirection(new Vector3());
    expect(direction.distanceTo(new Vector3(-1, 1, -1).normalize())).toBeLessThan(1e-10);
    expect(center.clone().project(camera).x).toBeCloseTo(0);
    expect(center.clone().project(camera).y).toBeCloseTo(0);
    expect(center.clone().add(new Vector3(0, 0, 1)).project(camera).y).toBeGreaterThan(0);
});

it('keeps small mouse drags smooth after fitting the PNG view', () => {
    const win = Object.assign(new EventTarget(), { devicePixelRatio: 1 });
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', {});
    const canvas = Object.assign(new EventTarget(), {
        style: {},
        getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 600, width: 800, height: 600 }),
    });
    const camera = new PerspectiveCamera();
    applyProps(camera, previewCamera);
    const controls = new ArcballControls(camera);
    try {
        controls.connect(canvas as unknown as HTMLElement);
        fitCenteredCamera(camera, 20, 800, 600);
        controls.update();
        const pointer = (type: string, x: number) => Object.assign(new Event(type), {
            pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: 300,
        });
        canvas.dispatchEvent(pointer('pointerdown', 400));
        for (let x = 401; x <= 410; x++) {
            const before = camera.quaternion.clone();
            win.dispatchEvent(pointer('pointermove', x));
            controls.update();
            const angle = before.angleTo(camera.quaternion);
            expect(angle).toBeGreaterThan(0.0001);
            expect(angle).toBeLessThan(0.02);
        }
    } finally {
        controls.dispose();
        vi.unstubAllGlobals();
    }
});
