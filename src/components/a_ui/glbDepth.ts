import { Mesh, MeshStandardMaterial, type Object3D } from 'three';

// Some exports mark solid meshes as BLEND. Three.js then skips depth
// writes, so later triangles can cover nearer surfaces in the same draw.
export function applyGlbDepth(scene: Object3D) {
    const restore: Array<() => void> = [];
    scene.traverse(node => {
        if (!(node instanceof Mesh)) { return; }
        const original = node.material;
        if (!(original instanceof MeshStandardMaterial) || !original.transparent ||
            original.opacity !== 1 || original.map || original.alphaMap ||
            ('transmission' in original && original.transmission !== 0)) { return; }
        const colors = node.geometry.getAttribute('color');
        if (colors?.itemSize === 4) {
            for (let i = 0; i < colors.count; i++) {
                if (colors.getW(i) !== 1) { return; }
            }
        }
        // A shared material may also belong to a translucent mesh.
        const opaque = original.clone();
        opaque.transparent = false;
        opaque.depthWrite = true;
        node.material = opaque;
        restore.push(() => {
            node.material = original;
            opaque.dispose();
        });
    });
    return () => {
        for (const reset of restore) { reset(); }
    };
}
