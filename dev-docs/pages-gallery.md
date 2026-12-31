# Static V2 gallery

Run `npm run build:v2` from the viewer checkout. Use the ordinary production build with a completed Runner directory containing status.json and output. The developer assistance entry is excluded.

```sh
python3 scripts/package-pages.py "$GALLERY" dist/site/anchorscad-browser
python3 -m http.server 5281 --bind 127.0.0.1 --directory dist/site
```

The destination must be new. Visit the local server under /anchorscad-browser/ and verify that navigation reaches v2/, that source links select the correct revision and that Save restores the exact model bytes. Publish the entire destination as the Browser repository's docs directory, including .nojekyll. The root redirect preserves query strings and fragments.

The Runner index stays unchanged. GLB and SCAD paths (and any legacy STL paths) in it are logical names. An embedded map in v2/index.html resolves them to gzip files named by the original SHA-256 digest in packed/. The loader expands each file when requested and shares the original bytes between viewers. Consumers that read the index directly must also use the map for those formats. All other files retain their Runner paths. Ordinary unpacked development galleries need no map.

## Assembly gallery

Use Runner with `--write --no-write-parts --no-gen-stl --gen-glb --gen-3mf` and the desired source, PNG, graph and path options. Use Python OpenSCAD with GLB mesh part metadata. Each printable mesh carries its part name independently from its material and component. Reference meshes carry `printable: false`.

Use GLB for 3D inspection. Each pane selects Main, physical geometry when references exist, or an individual named part for multipart assemblies. Save GLB and Save 3MF download the complete originals. Save STL generates a binary mesh in millimetres for the pane's chosen part or all printable geometry. It ignores display centering, camera transforms, component highlighting and temporary visibility changes. Multiple material meshes are included without a Boolean union. This preserves separate shells but does not repair overlaps or create a single watertight volume.
