// The pages of CABALLO MODE:
//   caballo/index.html        the page that holds the modules and the radio (Shell.js)
//   caballo/play/index.html   PLAY, the front page of the engine with another name
//
//   node scripts/make-caballo.mjs          writes both, the second one from index.html
//   node scripts/make-caballo.mjs --check  fails if they are out of date
import fs from 'fs';
const title = 'Modo Caballo 🐴 Emoji Engine', text = 'Puro caballo, puro hip hop. Un mundo abierto en Ciudad Constitución: haz ejercicio, haz dinero, produce tu beat y GANA EL JUEGO. Una edición de Emoji Engine.';
const source = fs.readFileSync('index.html', 'utf8'), icon = /<link rel="icon"[^>]*>/.exec(source)[0];
const play = source
    .replace(/(<meta charset[^>]*>)/i, '$1\n    <base href="../../">')
    .replace(/ *<script src="src\/editor\/[^\n]*\n/, '')                         // a finished game carries no editor
    .replace(/<title>.*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${text}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${text}`)
    .replace(/(<html[^>]*\blang=")en/, '$1es')
    .replace(/<html([^>]*)>/, '<!-- Made by scripts/make-caballo.mjs from index.html: edit that one. -->\n<html$1>');
const shell = `<!DOCTYPE html>
<!-- Made by scripts/make-caballo.mjs: edit that one. -->
<html lang="es" data-edition="caballo">

<head>
    <meta charset="utf-8" />
    <base href="../">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0">

    <title>${title}</title>
    <meta name="description" content="${text}">
    <meta name="theme-color" content="#0a0622">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${text}">
    ${icon}
    <link rel="prefetch" href="me/">
    <link rel="stylesheet" href="src/caballo/caballo.css">
    <style>
        html, body { margin: 0; height: 100%; overflow: hidden; background: linear-gradient(#070422, #701868); font-family: system-ui, sans-serif; }
        body > iframe { position: fixed; inset: 0; width: 100%; height: 100%; border: 0; background: #0a0622; }
        #cs-bar { position: fixed; z-index: 1300; left: 0; right: 0; top: 0; height: 3px; pointer-events: none; opacity: 0; transition: opacity .25s; background: linear-gradient(90deg, #ff3d8b, #19d3c5, #ffc21a, #ff3d8b); background-size: 200% 100%; box-shadow: 0 0 12px #ff3d8b; }
        #cs-bar.on { opacity: 1; animation: cs-bar 1s linear infinite; }
        @keyframes cs-bar { to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { #cs-bar.on { animation: none; } }
    </style>
    <script src="src/caballo/Shell.js"></script>
    <script src="src/caballo/Radio.js"></script>
</head>

<body>
</body>

</html>
`;
if (!play.includes('<base href="../../">')) throw new Error('no <meta charset> to put the base after');
const pages = { 'caballo/index.html': shell, 'caballo/play/index.html': play };
for (const [file, page] of Object.entries(pages)) {
    if (process.argv.includes('--check')) {
        if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== page) { console.error(`${file} is out of date: node scripts/make-caballo.mjs`); process.exit(1); }
    } else { fs.mkdirSync(file.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(file, page); }
}
