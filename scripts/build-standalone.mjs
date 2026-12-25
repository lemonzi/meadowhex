#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');
fs.mkdirSync(DIST, { recursive: true });

// 1. Bundle ES modules into a single classic browser IIFE via bun
const bundledJs = execFileSync(
  'bun',
  ['build', path.join(PUBLIC, 'js/app.js'), '--bundle', '--format=iife', '--target=browser'],
  { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
).replace(/<\/script/gi, '<\\/script');

// 2. Read HTML, CSS, and icon assets
let html = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(PUBLIC, 'styles.css'), 'utf8');
const svg = fs.readFileSync(path.join(PUBLIC, 'icon.svg'), 'utf8');
const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
const png192Path = path.join(PUBLIC, 'icon-192.png');
const png192DataUri = fs.existsSync(png192Path)
  ? `data:image/png;base64,${fs.readFileSync(png192Path).toString('base64')}`
  : svgDataUri;

// 3. Inline icon data URIs, remove external manifest link, inline CSS & JS
html = html.replace(/href="\.?\/icon\.svg"/g, `href="${svgDataUri}"`);
html = html.replace(/src="\.?\/icon\.svg"/g, `src="${svgDataUri}"`);
html = html.replace(/href="\.?\/icon-192\.png"/g, `href="${png192DataUri}"`);
html = html.replace(/^\s*<link rel="manifest" href="\.?\/manifest\.json">\r?\n?/m, '');
html = html.replace(
  /<link rel="stylesheet" href="\.?\/styles\.css">/,
  `<style>\n${css}\n  </style>`
);
html = html.replace(
  /<script type="module" src="\.?\/js\/app\.js"><\/script>/,
  () => `<script>\n${bundledJs}\n  </script>`
);

const outPath = path.join(DIST, 'meadowhex.html');
fs.writeFileSync(outPath, html, 'utf8');
const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built ${outPath} (${sizeKb} KB)`);
