import { expect, it } from 'vitest';
import { Float32BufferAttribute, Mesh, MeshStandardMaterial, Texture } from 'three';
import { applyGlbDepth } from './glbDepth';

function anchor(alpha = 1) {
    const mesh = new Mesh(undefined, new MeshStandardMaterial({ transparent: true, depthWrite: false }));
    mesh.name = 'anchor';
    mesh.userData.printable = false;
    mesh.geometry.setAttribute('color', new Float32BufferAttribute([1,0,0,1, 0,1,0,alpha], 4));
    return mesh;
}

it('restores depth writes for opaque arrows without changing the shared material', () => {
    const mesh = anchor();
    const shared = mesh.material;
    const reset = applyGlbDepth(mesh);
    expect(mesh.material).toMatchObject({ transparent: false, depthWrite: true });
    expect(shared).toMatchObject({ transparent: true, depthWrite: false });
    reset();
    expect(mesh.material).toBe(shared);
});

it('preserves actual opacity, texture alpha and alpha maps', () => {
    const faded = anchor();
    faded.material.opacity = 0.7;
    const textured = anchor();
    textured.material.map = new Texture();
    const other = anchor();
    other.material.alphaMap = new Texture();
    for (const mesh of [anchor(0.5), faded, textured, other]) {
        applyGlbDepth(mesh);
        expect(mesh.material).toMatchObject({ transparent: true, depthWrite: false });
    }
});

it('occludes hidden faces of printable solids with opaque vertex colours', () => {
    const plate = anchor();
    plate.name = 'default';
    plate.userData = {};
    applyGlbDepth(plate);
    expect(plate.material).toMatchObject({ transparent: false, depthWrite: true });
});
