/**
 * Gera os arquivos da logo oficial WDOIS a partir de lib/wdois-paths.ts.
 * Uso: npm run logo
 * Saída: public/brand/wdois-*, app/icon.svg e app/apple-icon.png
 */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const src = readFileSync(new URL('../lib/wdois-paths.ts', import.meta.url), 'utf8')
  .replace(/export const (\w+)(: [^=]+)? =/g, 'out.$1 =');
const out = {};
new Function('out', src)(out);
const { letters, tagline, mosaic } = out;

const squares = (list) => list.map(([a, b, c, d, fill]) => `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${fill}" fill-opacity=".92"/>`).join('');
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="WDois"><title>WDois</title>${body}</svg>`;
const logo = (ink, tag) => svg('0 170 1560 480', `<g fill="${ink}">${letters.map(([, d]) => `<path d="${d}"/>`).join('')}<rect x="36" y="515" width="1487" height="9"/></g><path fill="${tag}" d="${tagline}"/>${squares(mosaic)}`);
// ícone: só o mosaico, que continua legível em 16 px (sem os quadrados cinza)
const icon = (round) => svg('0 0 400 400', `<rect width="400" height="400" rx="${round}" fill="#0b0b10"/><g transform="translate(-325 -157.5)">${squares(mosaic.slice(7))}</g>`);

const root = new URL('..', import.meta.url);
const save = (file, data) => { writeFileSync(new URL(file, root), data); console.log(file); };
const png = async (file, s, width) => save(file, await sharp(Buffer.from(s), { density: 300 }).resize({ width }).png().toBuffer());

save('public/brand/wdois-logo-para-fundo-claro.svg', logo('#000000', '#8f8f93'));
save('public/brand/wdois-logo-para-fundo-escuro.svg', logo('#f3efe6', '#b5b1a9'));
save('public/brand/wdois-icone.svg', icon(88));
save('app/icon.svg', icon(88));
await png('public/brand/wdois-logo-para-fundo-claro.png', logo('#000000', '#8f8f93'), 1600);
await png('public/brand/wdois-logo-para-fundo-escuro.png', logo('#f3efe6', '#b5b1a9'), 1600);
await png('public/brand/wdois-icone-512.png', icon(0), 512);
await png('app/apple-icon.png', icon(0), 180);
