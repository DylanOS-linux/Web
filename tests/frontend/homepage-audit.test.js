'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const root = join(__dirname, '../..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const bundle = readFileSync(join(root, 'scripts/index-viqq3O5v.js'), 'utf8');
const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));

function attributes(tag) {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)=(?:"([^"]*)"|'([^']*)')/g), match => [
    match[1].toLowerCase(),
    match[2] ?? match[3],
  ]));
}

test('homepage ships complete social metadata', () => {
  const expected = {
    'og:type': 'website',
    'og:url': 'https://dylanoswebsite.dpdns.org/',
    'og:image': 'https://dylanoswebsite.dpdns.org/images/84654fb6f_Screenshot_6.webp',
  };

  for (const [property, content] of Object.entries(expected)) {
    assert.match(html, new RegExp(`<meta[^>]+property="${property}"[^>]+content="${content}"|<meta[^>]+content="${content}"[^>]+property="${property}"`));
  }
  assert.match(html, /<meta[^>]+name="twitter:image"[^>]+content="https:\/\/dylanoswebsite\.dpdns\.org\/images\/84654fb6f_Screenshot_6\.webp"/);
});

test('homepage headings never skip a level', () => {
  const levels = Array.from(html.matchAll(/<h([1-6])\b/gi), match => Number(match[1]));
  assert.ok(levels.length > 1);
  assert.equal(levels[0], 1);
  for (let index = 1; index < levels.length; index += 1) {
    assert.ok(levels[index] <= levels[index - 1] + 1, `h${levels[index - 1]} is followed by h${levels[index]}`);
  }
});

test('homepage contains no browser-translation residue in either output', () => {
  for (const output of [html, bundle]) {
    assert.doesNotMatch(output, /translated-ltr|<font\b|goog-gt-|in-page-channel-node-id/i);
  }
});

test('homepage images have useful alternatives and stable dimensions', () => {
  const images = Array.from(html.matchAll(/<img\b[^>]*>/gi), match => attributes(match[0]));
  assert.ok(images.length >= 4);
  for (const image of images) {
    assert.ok(image.alt && image.alt.trim(), `${image.src || 'image'} needs useful alt text`);
    assert.ok(Number(image.width) > 0, `${image.src} needs an explicit width`);
    assert.ok(Number(image.height) > 0, `${image.src} needs an explicit height`);
  }
});

test('hero image is a preloaded high-priority WebP in static and hydrated output', () => {
  const heroPath = './images/84654fb6f_Screenshot_6.webp';
  assert.match(html, /<link[^>]+rel="preload"[^>]+as="image"[^>]+href="\.\/images\/84654fb6f_Screenshot_6\.webp"/);
  assert.match(html, /<img[^>]+src="\.\/images\/84654fb6f_Screenshot_6\.webp"[^>]+fetchpriority="high"[^>]+width="1024"[^>]+height="682"/);
  assert.ok(bundle.includes(`src:DM,alt:"Inicio de sesión de DylanOS",width:1024,height:682,fetchPriority:"high"`));
  assert.ok(bundle.includes(`const DM="${heroPath}"`));
});

test('Vercel applies the audit security headers to every route', () => {
  const globalRule = (vercel.headers || []).find(rule => rule.source === '/(.*)');
  assert.ok(globalRule, 'missing global Vercel header rule');
  const headers = Object.fromEntries(globalRule.headers.map(header => [header.key, header.value]));
  assert.equal(headers['X-Frame-Options'], 'SAMEORIGIN');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
});
