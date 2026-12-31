import { resolve } from 'node:path'
import type { UserConfig } from 'vite'

// V2 only. Resolve private packages from an existing build without altering V1's lock.
export function viewerConfig(debug: boolean): UserConfig {
  const libs = resolve(process.env.ANCHORSCAD_LIBS || '../../chopstitch-wz')
  const packages = 'gryth-ui/packages'
  const settings = packages + '/plugins/settings/src'
  const sources = {
    '@owebeeone/taut-shape': 'glial/node_modules/@owebeeone/taut-shape/dist/index.js',
    'react-dom': 'chopstitch-ui/node_modules/react-dom',
    'react': 'chopstitch-ui/node_modules/react',
    '@grythjs/desktop/responsive': packages + '/desktop/src/responsive/runtime.ts',
    '@grythjs/desktop/responsive-model': packages + '/desktop/src/responsive/model.ts',
    '@grythjs/desktop/layout': packages + '/desktop/src/layoutDocument.ts',
    '@grythjs/desktop': packages + '/desktop/src/index.ts',
    '@grythjs/plugin-api': packages + '/plugin-api/src/index.ts',
    '@grythjs/plugin-settings/Settings': settings + '/Settings.tsx',
    ...Object.fromEntries(['appearance','surfaceTaps','store','grips','settings.css'].map(name =>
      ['@grythjs/plugin-settings/' + name, settings + '/' + name + (name.endsWith('.css') ? '' : '.ts')])),
    '@grythjs/plugin-settings': settings + '/index.ts',
    '@owebeeone/glial-runtime/assistance/grip': 'glial/src/assistance/grip.ts',
    '@owebeeone/glial-runtime/assistance/glade': 'glial/src/assistance/glade.ts',
    '@owebeeone/glial-runtime/assistance': 'glial/src/assistance/index.ts',
    '@owebeeone/glial-runtime/manifest': 'glial/src/manifest.ts',
    '@owebeeone/glial-runtime/grip': 'glial/src/grip/index.ts',
    '@owebeeone/glial-runtime': 'glial/src/index.ts',
    '@owebeeone/glade-decl/assistance': 'glade-decl-ts/src/assistance/index.ts',
    '@owebeeone/glade-decl': 'glade-decl-ts/src/index.ts',
    '@owebeeone/grip-react': 'grip-react/dist/index.mjs',
    '@owebeeone/grip-core': 'grip-core/dist/index.mjs',
  }
  const alias = Object.fromEntries(Object.entries(sources).map(([name,path]) => [name,resolve(libs,path)]))
  const gallery = resolve(process.env.ANCHORSCAD_GALLERY || '../anchorscad-browser/docs')
  return {
    publicDir:'v2-static',
    plugins:[{
      name:'anchorscad-gallery',
      // A Gryth grip is registered once per page. Refreshing modules in place
      // would try to register every grip in the changed file a second time.
      handleHotUpdate({file,server}) {
        if (file.startsWith(resolve('src/v2') + '/') && /\.tsx?$/.test(file)) {
          server.ws.send({type:'full-reload'})
          return []
        }
      },
      configureServer(server) {
        server.middlewares.use((req,_res,next) => {
          const url = req.url || ''
          if (url === '/status.json' || url.startsWith('/output/')) {
            req.url = '/@fs/' + gallery + url
          }
          next()
        })
      }
    }],
    resolve: { alias, dedupe: ['react','react-dom', ...Object.keys(alias)] },
    cacheDir: debug ? 'node_modules/.vite-debug' : 'node_modules/.vite-viewer',
    // Explicit discovery keeps Vite from crawling the assisted entry when
    // starting ordinary development and from loading two React runtimes.
    optimizeDeps: {
      noDiscovery:true,
      include:[
        'react-syntax-highlighter/dist/esm/prism-light',
        'react-syntax-highlighter/dist/esm/languages/prism/python',
        'react-syntax-highlighter/dist/esm/styles/prism/dracula',
        '@owebeeone/taut-shape','react', 'react-dom', 'react-dom/client', 'react/jsx-runtime','react/jsx-dev-runtime'],
    },
    server: {
      host:'127.0.0.1', strictPort:true, cors:false,
      fs:{allow:[process.cwd(),gallery,resolve(libs,'chopstitch-ui/node_modules'),resolve(libs,'taut-shape-ts/dist'), ...['gryth-ui/packages','grip-core/dist','grip-react/dist','glial/src','glade-decl-ts/src'].map(dir=>resolve(libs,dir))]}
    },
    build: {target:'es2022',outDir:'dist/v2-preview',rollupOptions:{input:resolve('v2/index.html')}},
  }
}
