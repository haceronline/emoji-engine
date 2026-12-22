// The front page of CABALLO MODE is the front page with another name:
//   node scripts/make-caballo.mjs          writes caballo/index.html from index.html
//   node scripts/make-caballo.mjs --check  fails if it is out of date
import fs from 'fs';
const text = 'All horse, all hip hop. Gallop, flip and smash through 7 games in your browser. An edition of Emoji Engine.';
const page = fs.readFileSync('index.html', 'utf8')
    .replace(/(<meta charset[^>]*>)/i, '$1\n    <base href="../">')
    .replace(/<title>.*<\/title>/, '<title>Caballo Mode 🐴 Emoji Engine</title>')
    .replace(/(<meta name="description" content=")[^"]*/, `$1${text}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, '$1Caballo Mode 🐴 Emoji Engine')
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${text}`)
    .replace(/<html([^>]*)>/, '<!-- Made by scripts/make-caballo.mjs from index.html: edit that one. -->\n<html$1>');
if (!page.includes('<base href="../">')) throw new Error('no <meta charset> to put the base after');
if (process.argv.includes('--check')) {
    if (fs.readFileSync('caballo/index.html', 'utf8') !== page) { console.error('caballo/index.html is out of date: node scripts/make-caballo.mjs'); process.exit(1); }
} else { fs.mkdirSync('caballo', { recursive: true }); fs.writeFileSync('caballo/index.html', page); }
