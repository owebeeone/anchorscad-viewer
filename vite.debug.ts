import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Plugin } from 'vite';

/** Installed only by the loopback debug launcher. */
export async function debugPlugin(libs: string, configPath: string): Promise<Plugin> {
  const bridge = join(libs, 'glial-assistance-mcp/src');
  const { assistanceMiddleware } = await import(pathToFileURL(join(bridge, 'middleware.ts')).href);
  const middleware = assistanceMiddleware(configPath);
  return {
    name: 'anchorscad-assistance',
    apply: 'serve',
    config() {
      return {
        resolve: { alias: {
          '@glade/client-ts': join(libs, 'glade/client-ts'),
          '@wire': join(libs, 'taut/corpus'),
          '@assistance': bridge,
        } },
        server: { fs: { allow: [join(libs, 'glade/client-ts/src'), join(libs, 'taut/corpus/glade.ir.json'), join(bridge, 'provider.ts')] } },
      };
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => { void middleware(req, res, next); });
    },
  };
}
