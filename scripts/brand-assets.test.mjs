import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const assets = (name) => read(`packages/ui/brand-assets/${name}`);
const geometry = JSON.parse(read('packages/ui/src/brand-geometry.json'));
const svg = (name) => assets(name).toString();
const same = (name, path) => assert.deepEqual(read(path), assets(name));

test('one precision geometry and four exact monochrome fills', () => {
  assert.deepEqual(geometry.palette, {white:'#FFFFFF',black:'#000000',titanium:'#242629',platinum:'#E5E4E2'});
  assert.equal(geometry.emblem.length,1);
  assert.equal(geometry.lettering.length,11);
  assert.notDeepEqual(geometry.emblemMicro,geometry.emblem);
  for (const [variant, color] of Object.entries(geometry.palette)) {
    for (const kind of ['emblem','wordmark']) {
      const content = svg(`${kind}-${variant}.svg`);
      assert.ok(content.includes(`fill="${color}"`));
      assert.ok(content.includes(`d="${geometry.emblem[0]}"`));
      assert.doesNotMatch(content, /<text\b|<image\b|<script\b|<filter\b|<linearGradient\b/);
    }
  }
});

test('black, titanium and platinum app icons have exact colors, dimensions and micro favicons', () => {
  for (const [variant,bg,fg] of [['black','#000000','#E5E4E2'],['titanium','#242629','#E5E4E2'],['platinum','#E5E4E2','#000000']]) {
    const icon=svg(`app-icon-${variant}.svg`);
    assert.ok(icon.includes(`fill="${bg}"`));
    assert.ok(icon.includes(`fill="${fg}"`));
    for (const size of [180,192,512,1024]) {
      const png=assets(`app-icon-${variant}-${size}.png`);
      assert.equal(png.readUInt32BE(16),size);
      assert.equal(png.readUInt32BE(20),size);
    }
    const name=variant==='black'?'favicon':`favicon-${variant}`;
    assert.ok(svg(`${name}.svg`).includes(`d="${geometry.emblemMicro[0]}"`));
    const ico=assets(`${name}.ico`);
    assert.equal(ico.readUInt16LE(2),1);
    assert.equal(ico.readUInt16LE(4),4);
    assert.deepEqual(Array.from({length:4},(_,i)=>ico[6+i*16]).sort((a,b)=>a-b),[16,32,48,64]);
  }
});

test('all six visual app surfaces receive byte-identical canonical assets', () => {
  const variants={web:'black',shop:'platinum',account:'titanium',app:'titanium',admin:'titanium',deals:'black'};
  for (const [app,variant] of Object.entries(variants)) {
    const name=variant==='black'?'favicon':`favicon-${variant}`;
    const isPublic=app==='web'||app==='shop';
    const base=`apps/${app}/${isPublic?'public':'src/app'}`;
    same(`${name}.svg`,`${base}/${isPublic?'favicon.svg':'icon.svg'}`);
    same(`${name}.ico`,`${base}/favicon.ico`);
    same(`app-icon-${variant}-180.png`,`${base}/${isPublic?'apple-touch-icon.png':'apple-icon.png'}`);
    if (isPublic) {same('wordmark-black.svg',`${base}/quincestone-logo.svg`);same(`${name}.svg`,`${base}/quincestone-mark.svg`);}
  }
  const manifest=JSON.parse(read('apps/web/public/site.webmanifest'));
  assert.equal(manifest.theme_color,geometry.palette.black);
  assert.equal(manifest.background_color,geometry.palette.platinum);
  for (const icon of manifest.icons) same(icon.src.slice(1),`apps/web/public${icon.src}`);
  assert.ok(svg('app-icon-maskable.svg').includes('translate(31.5 31.5)'));
  same('social-card.svg','apps/web/public/og/quincestone.svg');
  same('social-card.png','apps/web/public/og/quincestone.png');
});
