import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { ThreeMFLoader } from 'three-stdlib';

// ThreeMFLoader draws only build items. For preview, also draw AnchorSCAD's
// standalone anchor resources. Leave other references and the download alone.
export function previewArchive(data: ArrayBuffer): ArrayBuffer {
    const files = unzipSync(new Uint8Array(data));
    const path = '3D/3dmodel.model';
    if (!files[path]) { return data; }
    const xml = strFromU8(files[path]);
    if (!xml.includes('anchor')) { return data; }
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const build = doc.querySelector('model > build');
    if (!build) { return data; }
    const referenced = new Set(Array.from(doc.querySelectorAll('item, component'),
        element => element.getAttribute('objectid')));
    const anchors = doc.querySelectorAll('resources > object[type="other"][name="anchor"]');
    let changed = false;
    for (const anchor of Array.from(anchors)) {
        const id = anchor.getAttribute('id');
        if (!id || referenced.has(id)) { continue; }
        const item = doc.createElementNS(build.namespaceURI, 'item');
        item.setAttribute('objectid', id);
        build.appendChild(item);
        changed = true;
    }
    if (!changed) { return data; }
    files[path] = new Uint8Array(strToU8(new XMLSerializer().serializeToString(doc)));
    return zipSync(files, { level: 0 }).buffer as ArrayBuffer;
}

export class PreviewThreeMFLoader extends ThreeMFLoader {
    override parse(data: ArrayBuffer) {
        return super.parse(previewArchive(data));
    }
}
