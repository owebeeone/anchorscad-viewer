# Static V2 gallery

Run `npm run build:v2` from the viewer checkout. Use the ordinary production build with a completed Runner directory containing status.json and output. The developer assistance entry is excluded.

```sh
python3 scripts/package-pages.py "$GALLERY" dist/site/anchorscad-browser
python3 -m http.server 5281 --bind 127.0.0.1 --directory dist/site
```

The destination must be new. Visit the local server under /anchorscad-browser/ and verify that navigation reaches v2/, that source links select the correct revision and that Save restores the exact model bytes. Publish the entire destination as the Browser repository's docs directory, including .nojekyll. The root redirect preserves query strings and fragments.

The Runner index stays unchanged. STL, GLB and SCAD paths in it are logical names. An embedded map in v2/index.html resolves them to gzip files named by the original SHA-256 digest in packed/. The loader expands each file when requested and shares the original bytes between viewers. Consumers that read the index directly must also use the map for those formats. All other files retain their Runner paths. Ordinary unpacked development galleries need no map.
