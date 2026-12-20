import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
const src = (p) => read(p, 'utf8');
const css = src('src/style.css').replace(
  /fontfile\((.*?)\)/g,
  (_, path) =>
    'url(data:font/woff2;base64,' +
    read('node_modules/@fontsource/' + path + '.woff2').toString('base64') +
    ')',
);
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
  write(
    out,
    src(template)
      .replace(
        '<!--fanfare-->',
        () =>
          '<audio id="fanfare" loop preload="auto" src="data:audio/mpeg;base64,' +
          read('audio/Welcome Fanfare.mp3').toString('base64') +
          '"></audio><audio id="lobby" loop preload="auto" src="data:audio/mpeg;base64,' +
          read('audio/Palace Courtyard Menu.mp3').toString('base64') +
          '"></audio>',
      )
      .replace('/*style*/', () => (out === 'index.html' ? css : fonts))
      .replace('/*script*/', () => js.replace(/<\/script/gi, '<\\/script'))
      .replace('<!--notice-->', () => '<!--\n' + notices + '\n-->'),
  );
}
