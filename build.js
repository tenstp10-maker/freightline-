// Builds index.html from src/ (template, style, engine, ui). Usage: node build.js
'use strict';
const fs = require('fs');
const path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const out = src('template.html')
  .replace('/*STYLE*/', () => src('style.css').trim())
  .replace('/*ENGINE*/', () => src('engine.js').trim())
  .replace('/*UI*/', () => src('ui.js').trim());
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('Wrote index.html (' + Math.round(out.length / 1024) + ' KB)');
