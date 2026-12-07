import { createHash } from 'node:crypto';
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'dist');
const target = resolve(process.argv[2] || '_site');
if (existsSync(target)) throw new Error('Choose a new output directory: ' + target);

const files = ['index.html', 'styles.css', 'album.js', 'app.js', 'photos.json', 'photo-index.html', 'photo-index.json'];
const read = (name) => readFileSync(join(source, name), 'utf8');
const html = read('index.html');
const album = runInNewContext(read('album.js') + '\nalbum');
// Pages CMS stores one editable record per photo. Generate the public JSON at build time.
const recordsDir = join(source, 'photo-records');
const records = readdirSync(recordsDir)
  .filter(name => name.endsWith('.json'))
  .map(name => {
    const entry = JSON.parse(readFileSync(join(recordsDir, name), 'utf8'));
    if (typeof entry.order !== 'number' || !Number.isFinite(entry.order) || entry.order < 0) {
      throw new Error('Set a non-negative numeric order for ' + name);
    }
    return { name, entry };
  })
  .sort((a, b) => a.entry.order - b.entry.order || a.name.localeCompare(b.name));
const photos = records.map(({ entry: { order, ...photo } }) => photo);
const listedPhotos = new Set();
const assets = new Set(['assets/share-cover.jpg', album.cover.src, ...album.postcards.map(card => card.src)]);
for (const match of html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)) assets.add(match[1]);

function localImage(value) {
  if (typeof value !== 'string') throw new Error('Select an image from the photo library.');
  const path = value.replace(/^\/assets\//, 'assets/');
  const file = decodeURIComponent(path);
  if (!/^assets\/photos\/(?:[^/\\?#]+\/)*[^/\\?#]+\.(avif|jpe?g|png|webp)$/i.test(file) ||
      file.split('/').some(part => part === '.' || part === '..')) {
    throw new Error('Select a supported file from the photo library: ' + value);
  }
  return file;
}

// Read the canvas dimensions from the WebP or PNG header. Keep them out
// of the CMS source so replacing a photo always uses the new file dimensions.
function photoRatio(file) {
  if (!existsSync(file) || !/\.(webp|png)$/i.test(file)) return;
  const header = Buffer.alloc(30);
  const fd = openSync(file, 'r');
  const bytes = (() => {
    try { return readSync(fd, header); }
    finally { closeSync(fd); }
  })();
  if (bytes < 30) return;
  if (header.toString('ascii', 12, 16) === 'IHDR') {
    return header.readUInt32BE(16) / header.readUInt32BE(20);
  }
  if (header.toString('ascii', 8, 12) !== 'WEBP') return;
  switch (header.toString('ascii', 12, 16)) {
    case 'VP8X': return (1 + header.readUIntLE(24, 3)) / (1 + header.readUIntLE(27, 3));
    case 'VP8 ': return (header.readUInt16LE(26) & 0x3fff) / (header.readUInt16LE(28) & 0x3fff);
    case 'VP8L': {
      const bits = header.readUInt32LE(21);
      return (1 + (bits & 0x3fff)) / (1 + ((bits >>> 14) & 0x3fff));
    }
  }
}

for (const [index, photo] of photos.entries()) {
  if (typeof photo.label !== 'string' || !photo.label.trim()) {
    throw new Error('Add a caption for photo ' + (index + 1));
  }
  const day = String(photo.day);
  if (!/^[0-4]$/.test(day)) throw new Error('Select a travel date for ' + photo.label);
  if (photo.destination) {
    const [stopDay, stopIndex] = photo.destination.split('-');
    if (stopDay !== day || !/^\d+$/.test(stopIndex) || !album.days[day]?.stops[stopIndex]) {
      throw new Error('Select a destination on the same date for ' + photo.label);
    }
  }
  const image = localImage(photo.src);
  if (listedPhotos.has(image)) throw new Error('This image already has a gallery entry: ' + image);
  listedPhotos.add(image);
  assets.add(image);
  const ratio = photoRatio(join(source, image));
  if (Number.isFinite(ratio) && ratio > 0) photo.ratio = Number(ratio.toFixed(5));
}

let publicHtml = html;
const publishedUrl = process.env.TOKYO_PAGES_URL;
if (publishedUrl) {
  const escapeAttribute = value => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const existingUrl = html.match(/property="og:url" content="([^"]*)"/)[1];
  const site = new URL(existingUrl || publishedUrl);
  if (site.protocol !== 'https:') throw new Error('Use an HTTPS website URL.');
  if (!site.pathname.endsWith('/')) site.pathname += '/';
  publicHtml = html.replace(/(property="og:url" content=")[^"]*"/, (_, start) => start + escapeAttribute(site.href) + '"')
    .replace(/(property="og:image" content=")([^"]*)"/, (_, start, image) =>
      start + escapeAttribute(new URL(image.replaceAll('&amp;', '&') || 'assets/share-cover.jpg', site).href) + '"');
}

const publicPhotos = JSON.stringify({ photos });
const indexPhotos = JSON.stringify({ dates: album.days.map(d => d.date), stops: album.days.map(d => d.stops.map(s => s.title)), photos: photos.map((p,i) => ({ ...p, record: records[i].name, order: records[i].entry.order })) });

// Give each changed file its own URL while retaining the original image URLs.
for (const name of ['styles.css', 'album.js', 'app.js', 'photos.json']) {
  const version = createHash('sha256').update(name === 'photos.json' ? publicPhotos : read(name)).digest('hex').slice(0, 12);
  publicHtml = publicHtml.replace('="' + name + '"', '="' + name + '?v=' + version + '"');
}

const deployFiles = [...files, ...assets];
for (const name of deployFiles) {
  if (name === 'photos.json' || name === 'photo-index.json') continue; // generated above, not a source file
  const file = join(source, name);
  if (!existsSync(file) || !lstatSync(file).isFile()) {
    throw new Error('Missing file: ' + name + '. Restore it or remove the photo entry before deleting its file.');
  }
}
for (const name of deployFiles) {
  const destination = join(target, name);
  mkdirSync(dirname(destination), { recursive: true });
  if (name === 'index.html') writeFileSync(destination, publicHtml);
  else if (name === 'photos.json') writeFileSync(destination, publicPhotos);
  else if (name === 'photo-index.json') writeFileSync(destination, indexPhotos);
  else copyFileSync(join(source, name), destination);
}
console.log('Prepared ' + deployFiles.length + ' files and ' + photos.length + ' gallery entries.');
