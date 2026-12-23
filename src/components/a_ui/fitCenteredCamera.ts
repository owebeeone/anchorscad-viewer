import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

// Match Python OpenSCAD's PNG camera, with Z vertical.
const previewEye: [number, number, number] = [1, -1, 1];

// Arcball captures local Y-up at construction. Apply world Z-up only when fitting below.
export const previewCamera = { position: previewEye, fov: 50 };

// Use the narrower field of view so tall, narrow panels also fit the sphere.
export function fitCenteredCamera(camera: PerspectiveCamera, radius: number, width: number, height: number, center = new Vector3()) {
    if (![radius, width, height].every(n => Number.isFinite(n) && n > 0)) return false;
    camera.aspect = width / height;
    camera.zoom = 1;
    const halfFov = MathUtils.degToRad(camera.fov / 2);
    const limitingAngle = Math.atan(Math.tan(halfFov) * Math.min(1, camera.aspect));
    const distance = 1.15 * radius / Math.sin(limitingAngle);
    camera.up.set(0, 0, 1);
    camera.position.set(...previewEye).setLength(distance).add(center);
    camera.lookAt(center);
    camera.near = radius / 1000;
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return true;
}
