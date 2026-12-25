// Rewrites the file list in sw.js after adding or removing files: node tools/offline-list.mjs
import fs from 'node:fs';
process.chdir(new URL('..', import.meta.url).pathname);
const dir = (d) => fs.readdirSync(d).filter((f) => !f.endsWith('.txt')).sort().map((f) => `${d}/${f}`);
const files = ['./', 'manifest.webmanifest', ...['css', 'fonts', 'icons', 'js', 'art'].flatMap(dir)];
let out = '', line = ' ';
for (const f of files) { if (line.length + f.length > 110) { out += `${line}\n`; line = ' '; } line += ` '${f}',`; }
const sw = fs.readFileSync('sw.js', 'utf8');
fs.writeFileSync('sw.js', sw.replace(/FILES = \[.*?\];/s, `FILES = [\n${out}${line}\n];`));
