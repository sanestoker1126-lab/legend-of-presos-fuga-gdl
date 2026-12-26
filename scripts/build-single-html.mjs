import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';

const rootDir = path.resolve(import.meta.dirname, '..');
const outDir = path.join(rootDir, 'dist-single');
const targetHtml = path.join(rootDir, 'Legend_of_Presos_Fuga_GDL.html');

await build({
  root: rootDir,
  base: './',
  build: {
    outDir,
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'bundle.js',
        assetFileNames: 'bundle.[ext]',
      },
    },
  },
});

const htmlRaw = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
const cssPath = path.join(outDir, 'bundle.css');
const jsPath = path.join(outDir, 'bundle.js');

const cssContent = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
const jsContent = fs.readFileSync(jsPath, 'utf8').replace(/<\/script/gi, '<\\/script');

let standalone = htmlRaw
  .replace(/<script[^>]*src="[^"]*bundle\.js"[^>]*><\/script>\s*/gi, '')
  .replace(/<link[^>]*href="[^"]*bundle\.css"[^>]*>\s*/gi, '');

standalone = standalone.replace(
  '</head>',
  () => `    <style>\n${cssContent}\n    </style>\n  </head>`,
);

standalone = standalone.replace(
  '</body>',
  () => `    <script>\n${jsContent}\n    </script>\n  </body>`,
);

fs.writeFileSync(targetHtml, standalone, 'utf8');
fs.rmSync(outDir, { recursive: true, force: true });

const sizeKb = (fs.statSync(targetHtml).size / 1024).toFixed(1);
console.log(`Generated standalone HTML: ${targetHtml} (${sizeKb} KB)`);
