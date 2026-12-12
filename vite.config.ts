import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'offline-shell',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order:'post',
      handler(_,bundle) {
        const worker=readFileSync('src/service-worker.js','utf8');
        const hash=createHash('sha256').update(worker);
        const files=['manifest.webmanifest','app.svg','app-192.png','app-512.png'];
        for(const file of files)hash.update(readFileSync('public/'+file));
        for(const file of Object.values(bundle)){
          if(file.fileName.endsWith('.map'))continue;
          hash.update(file.fileName).update(file.type==='chunk'?file.code:file.source);
          files.push(file.fileName);
        }
        this.emitFile({type:'asset',fileName:'sw.js',source:
          `const VERSION='${hash.digest('hex')}', SHELL=${JSON.stringify(files)};\n`+worker});
      }
    }
  }],
  base: './', // Essential for GitHub Pages subpath deployment
});
