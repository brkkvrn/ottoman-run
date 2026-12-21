import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
const packModels = {
  name: 'pack-models',
  setup(builder) {
    builder.onLoad({ filter: /\.glb$/ }, ({ path }) => {
      const raw = read(path);
      const contents = gzipSync(raw, { level: 9 });
      if (!raw.equals(gunzipSync(contents))) throw Error('GLB round trip failed ' + path);
      return { loader: 'binary', contents };
    });
  },
};
const src = (p) => read(p, 'utf8');
const css = ['style', 'palace', 'bedesten', 'career', 'hud', 'honours','atlas']
  .map((name) => src('src/' + name + '.css'))
  .join('\n')
  .replace(
    /fontfile\((.*?)\)/g,
    (_, path) =>
      'url(data:font/woff2;base64,' +
      read('node_modules/@fontsource/' + path + '.woff2').toString('base64') +
      ')',
  );
// Keep a portable single file without passing megabyte data URLs through
// the browser's media stack each time a track starts, seeks or loops.
function soundtrack() {
  const tracks = [
    ['lobby', 'Palace Courtyard Menu'],
    ['fanfare', 'Welcome Fanfare'],
  ];
  return (
    tracks.map(([id]) => '<audio id="' + id + '" loop preload="auto"></audio>').join('') +
    `<script>(function(){
      const attach=(id,encoded)=>{
        let bytes;
        if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
        else {
          const raw=atob(encoded);
          bytes=new Uint8Array(raw.length);
          for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
        }
        document.getElementById(id).src=URL.createObjectURL(new Blob([bytes],{type:"audio/mpeg"}));
      };
      ${tracks.map(([id, file]) => 'attach("' + id + '","' + read('audio/' + file + '.mp3').toString('base64') + '");').join('\n')}
    })();</script>`
  );
}
const notices = ['three', '@fontsource/barlow-condensed', '@fontsource/cinzel']
  .map((pkg) => src('node_modules/' + pkg + '/LICENSE'))
  .join('\n');
for (const [entry, template, out] of [
  ['src/main.js', 'src/page.html', 'index.html'],
  ['model/viewer.js', 'model/viewer.html', 'model/PalaRiza.html'],
]) {
  const js = (
    await build({
      entryPoints: [entry],
      plugins: out === 'index.html' ? [packModels] : [],
      loader: { '.glb': 'binary', '.jpg': 'dataurl', '.mp3': 'binary' },
      bundle: true,
      write: false,
      minify: true,
      format: 'iife',
      target: 'es2020',
      legalComments: 'none',
    })
  ).outputFiles[0].text;
  const fonts = css.match(/@font-face\s*\{[^}]*\}/g).join('\n');
  const html = src(template)
    .replace('<!--fanfare-->', soundtrack)
    .replace('/*style*/', () => (out === 'index.html' ? css : fonts))
    .replace('/*script*/', () => js.replace(/<\/script/gi, '<\\/script'))
    .replace('<!--notice-->', () => {
      const extra =
        out === 'index.html'
          ? src('node_modules/three/LICENSE').replace(
              /Copyright .*/,
              'fflate - Copyright (c) 2020 Arjun Barrett',
            )
          : '';
      return '<!--\n' + notices + extra + '\n-->';
    });
  const code = createHash('sha256').update(html).digest('hex').slice(0, 8);
  write(out, html.replace('<!--build-->', code));
}
