// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { strFromU8, unzipSync, zipSync } from 'fflate';
import { Mesh, FrontSide } from 'three';
import { previewArchive, PreviewThreeMFLoader } from './PreviewThreeMFLoader';

const path = '3D/3dmodel.model';
function file(resources: string) {
    return zipSync({ [path]: new Uint8Array(new TextEncoder().encode(
        `<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
            <resources><object id="1" type="model"/>${resources}</resources>
            <build><item objectid="1"/></build>
        </model>`)) }).buffer as ArrayBuffer;
}
const anchor = '<object id="2" name="anchor" type="other"/>';
it('shows only standalone anchor references in the preview and preserves the original', () => {
    const source = file(anchor + '<object id="3" name="mock" type="other"/>');
    const preview = previewArchive(source);
    const xml = strFromU8(unzipSync(new Uint8Array(preview))[path]);
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    expect(Array.from(doc.querySelectorAll('build item'), item => item.getAttribute('objectid')))
        .toEqual(['1', '2']);
    expect(previewArchive(preview)).toBe(preview);
    expect(strFromU8(unzipSync(new Uint8Array(source))[path])).not.toContain('item objectid="2"');
});
it('leaves physical models and already referenced geometry alone', () => {
    for (const resources of ['', anchor + '<object id="4"><components><component objectid="2"/></components></object>']) {
        const source = file(resources);
        expect(previewArchive(source)).toBe(source);
    }
});

it('draws the native anchor with opaque depth writes and outward faces', () => {
    const mesh = `<mesh><vertices><vertex x="0" y="0" z="0"/>
        <vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices>
        <triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh>`;
    const bytes = (text: string) => new Uint8Array(new TextEncoder().encode(text));
    const buffer = zipSync({
        '_rels/.rels': bytes('<Relationships><Relationship Target="/3D/3dmodel.model" Id="r1" Type="model"/></Relationships>'),
        [path]: bytes(`<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
            <resources><object id="1" type="model">${mesh}</object>
            <object id="2" name="anchor" type="other">${mesh}</object></resources>
            <build><item objectid="1"/></build></model>`),
    });
    const scene = new PreviewThreeMFLoader().parse(buffer.buffer as ArrayBuffer);
    expect(scene.children).toHaveLength(2);
    const arrows: Mesh[] = [];
    scene.children[1].traverse(node => {
        if (node instanceof Mesh) { arrows.push(node); }
    });
    expect(arrows).toHaveLength(1);
    expect(arrows[0].material).toMatchObject({
        transparent: false, depthWrite: true, depthTest: true, side: FrontSide,
    });
    expect(Array.from(arrows[0].geometry.index!.array)).toEqual([0, 1, 2]);
});
