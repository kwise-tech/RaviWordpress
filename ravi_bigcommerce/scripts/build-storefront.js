/* eslint-disable @typescript-eslint/no-var-requires */
const esbuild = require('esbuild');
const path = require('path');

const ENTRY = path.resolve(__dirname, '../src/public/storefront/index.ts');
const OUTFILE = path.resolve(__dirname, '../public/storefront/bundle.js');

esbuild
  .build({
    entryPoints: [ENTRY],
    bundle: true,
    minify: true,
    platform: 'browser',
    target: ['es2019'],
    outfile: OUTFILE,
    sourcemap: true,
  })
  .then(() => {
    // eslint-disable-next-line no-console
    console.log('✅ Storefront bundle generated');
  })
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  });
