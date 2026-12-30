import esbuild from 'esbuild';

const phaserGlobalPlugin = {
  name: 'phaser-global-shim',
  setup(build) {
    build.onResolve({ filter: /^phaser$/ }, () => ({
      path: 'phaser',
      namespace: 'phaser-global',
    }));
    build.onLoad({ filter: /.*/, namespace: 'phaser-global' }, () => ({
      contents: 'module.exports = globalThis.Phaser;',
      loader: 'js',
    }));
  },
};

await esbuild.build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'dist/bundle.js',
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  plugins: [phaserGlobalPlugin],
});

console.log('Built dist/bundle.js');
