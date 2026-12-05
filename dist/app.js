'use strict';

const photoDataUrl = document.currentScript?.dataset.photosSrc || 'photos.json';
const byId = (id) => document.getElementById(id);
const lightbox = byId('lightbox');
const gallery = byId('photos');
const filterGroup = byId('filters');
const pageSections = [byId('site-header'), byId('main'), byId('site-footer')];
const configuredShareUrl = document.querySelector('meta[property="og:url"]').content.trim();
let photos = [];
let activeFilter = 'all';
let visibleMedia = [];
let currentMedia = 0;
let lightboxOpener = null;
const photoViewport = byId('lb-media');
let photoView = { scale: 1, x: 0, y: 0 };

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function trackGestures(surface, { pan, pinch, swipe }) {
  const pointers = new Map();
  let start;
  let moved = false;
  let multiTouch = false;

  function measure() {
    const [first, second] = pointers.values();
    if (!second) return { x: first.x, y: first.y, span: 0 };
    return {
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      span: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
    };
  }

  surface.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointers.size === 2 || event.target.closest('video')) return;
    if (!pointers.size) {
      moved = false;
      multiTouch = false;
      start = { x: event.clientX, y: event.clientY };
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.target.setPointerCapture(event.pointerId);
    if (pointers.size === 2) multiTouch = moved = true;
  });
  surface.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    const before = measure();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const after = measure();
    if (!moved && Math.hypot(after.x - start.x, after.y - start.y) > 7) moved = true;
    if (after.span) pinch(after.span / before.span, before, after);
    else if (moved) pan(after.x - before.x, after.y - before.y);
  });
  function finish(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (event.type !== 'pointerup' || pointers.size || multiTouch || !moved || event.pointerType !== 'touch') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) swipe?.(dx > 0 ? -1 : 1);
  }
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(eventName, finish);
  return () => moved;
}

function element(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function image(src, alt, loading = 'lazy') {
  const result = element('img');
  result.src = src;
  result.alt = alt;
  result.loading = loading;
  result.decoding = 'async';
  return result;
}

function button(className, label) {
  const result = element('button', className, label);
  result.type = 'button';
  return result;
}

function mediaTile(entry, collection, index, showLabel = true) {
  const tile = button('tile');
  tile.setAttribute('aria-label', (entry.type === 'video' ? '播放 ' : '放大 ') + entry.label);
  if (entry.fit === 'contain') tile.classList.add('photo-contain');
  if (entry.focus) tile.style.setProperty('--focus', entry.focus);
  if (entry.type === 'video') {
    if (entry.poster) tile.append(image(entry.poster, '', 'lazy'));
    tile.append(element('span', 'play', '▶'));
  } else {
    tile.append(image(entry.src, ''));
  }
  if (showLabel) tile.append(element('span', 'tag', entry.label));
  tile.addEventListener('click', () => openLightbox(collection, index, tile));
  return tile;
}

const filters = [
  ['all', '全部'],
  ...album.days.map((entry, index) => [String(index), 'Day ' + (index + 1), entry.date]),
];
const filterButtons = filters.map(([value, label, date]) => {
  const chip = button('chip', label);
  chip.setAttribute('aria-controls', 'photos');
  if (date) {
    chip.title = date;
    chip.setAttribute('aria-label', label + '，' + date);
  }
  chip.addEventListener('click', () => selectFilter(value));
  filterGroup.append(chip);
  return chip;
});
const galleryCount = element('span', 'count');
galleryCount.setAttribute('role', 'status');
filterGroup.append(galleryCount);

function selectFilter(value) {
  activeFilter = value;
  const matches = photos.filter((item) =>
    activeFilter === 'all' || String(item.day) === activeFilter
  );
  filterButtons.forEach((item, index) => {
    const selected = filters[index][0] === activeFilter;
    item.classList.toggle('active', selected);
    item.setAttribute('aria-pressed', String(selected));
  });

  galleryCount.textContent = matches.length + ' 項';
  gallery.replaceChildren();
  if (matches.length) {
    gallery.append(...matches.map((entry, index) => mediaTile(entry, matches, index)));
    return;
  }
  const message = activeFilter === 'all' ? '暫未收錄相片。' : '這一天暫未收錄相片。';
  gallery.append(element('p', 'empty', message));
}

function renderCollections() {
  const { cover, postcards } = album;
  const coverImage = byId('cover-image');
  if (coverImage.getAttribute('src') !== cover.src) coverImage.src = cover.src;
  coverImage.alt = cover.alt;

  postcards.forEach((entry, index) => {
    const card = element('article', 'postcard');
    const english = element('small', '', entry.english);
    english.lang = 'en';
    card.append(mediaTile(entry, postcards, index, false), element('h3', '', entry.label), english);
    byId('cards').append(card);
  });

}

function setupFootprints() {
  const filters = byId('foot-days');
  const map = document.querySelector('.foot-map');
  const groups = [...byId('foot-list').querySelectorAll('[data-day]')];
  const pins = [...map.querySelectorAll('.foot-pin')];
  const places = [...byId('foot-list').querySelectorAll('[data-place]')];
  const selection = byId('foot-selection');
  const prompt = byId('foot-prompt');
  const zoomIn = byId('foot-zoom-in');
  const zoomOut = byId('foot-zoom-out');
  const reset = byId('foot-reset');
  const { width, height } = map.viewBox.baseVal;
  const view = { scale: 1, x: 0, y: 0 };
  let activeDay = 'all';

  function renderMap() {
    const visibleWidth = width / view.scale;
    const visibleHeight = height / view.scale;
    view.x = clamp(view.x, 0, width - visibleWidth);
    view.y = clamp(view.y, 0, height - visibleHeight);
    map.setAttribute('viewBox', [view.x, view.y, visibleWidth, visibleHeight].join(' '));
    map.toggleAttribute('data-zoomed', view.scale > 1);
    zoomOut.disabled = reset.disabled = view.scale === 1;
    zoomIn.disabled = view.scale === 4;
  }

  function zoomMap(scale, from, to = from) {
    const rect = map.getBoundingClientRect();
    const next = clamp(scale, 1, 4);
    view.x += ((from.x - rect.left) / view.scale - (to.x - rect.left) / next) * width / rect.width;
    view.y += ((from.y - rect.top) / view.scale - (to.y - rect.top) / next) * height / rect.height;
    view.scale = next;
    renderMap();
  }

  function zoomFromCenter(multiplier) {
    const rect = map.getBoundingClientRect();
    zoomMap(view.scale * multiplier, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  }

  const mapWasDragged = trackGestures(map, {
    pan(dx, dy) {
      if (view.scale === 1) return;
      const rect = map.getBoundingClientRect();
      view.x -= dx * width / (rect.width * view.scale);
      view.y -= dy * height / (rect.height * view.scale);
      renderMap();
    },
    pinch(factor, from, to) { zoomMap(view.scale * factor, from, to); },
  });
  zoomIn.addEventListener('click', () => zoomFromCenter(1.5));
  zoomOut.addEventListener('click', () => zoomFromCenter(1 / 1.5));
  reset.addEventListener('click', () => {
    Object.assign(view, { scale: 1, x: 0, y: 0 });
    renderMap();
    zoomIn.focus();
  });
  map.addEventListener('focusin', (event) => {
    const pin = event.target.closest('.foot-pin:focus-visible');
    if (!pin || view.scale === 1) return;
    const ring = pin.querySelector('.foot-ring');
    const x = ring.cx.baseVal.value;
    const y = ring.cy.baseVal.value;
    const halfWidth = width / view.scale / 2;
    const halfHeight = height / view.scale / 2;
    if (Math.abs(x - view.x - halfWidth) < halfWidth - 16 &&
        Math.abs(y - view.y - halfHeight) < halfHeight - 16) return;
    view.x = x - halfWidth;
    view.y = y - halfHeight;
    renderMap();
  });
  renderMap();
  byId('foot-tools').hidden = false;

  function selectPlace(place, dates = [place.dataset.place.split('-')[0]]) {
    const visit = place.dataset.place;
    for (const entry of places) {
      if (entry === place) entry.setAttribute('aria-current', 'location');
      else entry.removeAttribute('aria-current');
    }
    for (const pin of pins) {
      pin.classList.toggle('foot-selected', pin.dataset.visits.split(' ').includes(visit));
    }
    byId('foot-date').textContent = dates.map(day => album.days[Number(day)].date).join('、');
    byId('foot-selected-place').textContent = place.textContent;
    prompt.hidden = true;
    selection.hidden = false;
  }

  for (const filter of filters.querySelectorAll('[data-filter]')) {
    filter.addEventListener('click', () => {
      activeDay = filter.dataset.filter;
      for (const entry of filters.querySelectorAll('[data-filter]')) {
        entry.setAttribute('aria-pressed', String(entry === filter));
      }
      for (const group of groups) group.hidden = activeDay !== 'all' && group.dataset.day !== activeDay;
      for (const pin of pins) {
        const isVisible = activeDay === 'all' || pin.dataset.days.split(' ').includes(activeDay);
        pin.classList.toggle('foot-muted', !isVisible);
        pin.classList.remove('foot-selected');
        pin.setAttribute('tabindex', isVisible ? '0' : '-1');
        if (isVisible) pin.removeAttribute('aria-hidden');
        else pin.setAttribute('aria-hidden', 'true');
      }
      for (const place of places) place.removeAttribute('aria-current');
      selection.hidden = true;
      prompt.hidden = false;
    });
  }

  for (const place of places) {
    place.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectPlace(place);
    });
  }
  for (const pin of pins) {
    pin.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.detail && mapWasDragged()) {
        event.preventDefault();
        return;
      }
      const visits = pin.dataset.visits.split(' ');
      const visit = activeDay === 'all' ? visits[0] : visits.find((id) => id.startsWith(activeDay + '-'));
      const place = places.find((entry) => entry.dataset.place === visit);
      if (place) {
        event.preventDefault();
        selectPlace(place, activeDay === 'all' ? pin.dataset.days.split(' ') : [activeDay]);
      }
    });
  }
  filters.hidden = false;
}

function openLightbox(collection, index, opener) {
  visibleMedia = collection;
  currentMedia = index;
  lightboxOpener = opener;
  lightbox.hidden = false;
  pageSections.forEach((item) => { item.inert = true; });
  document.body.style.overflow = 'hidden';
  renderLightbox();
  byId('close-lb').focus();
}

function renderLightbox() {
  const entry = visibleMedia[currentMedia];
  const target = photoViewport;
  photoView = { scale: 1, x: 0, y: 0 };
  if (entry.type === 'video') {
    const video = element('video');
    video.src = entry.src;
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (entry.poster) video.poster = entry.poster;
    target.replaceChildren(video);
  } else {
    const photo = image(entry.src, entry.label, 'eager');
    photo.draggable = false;
    target.replaceChildren(photo);
  }
  byId('lb-count').textContent = (currentMedia + 1) + ' / ' + visibleMedia.length;
  byId('lb-caption').textContent = entry.label;
  const download = byId('download');
  download.href = entry.src;
  download.download = entry.filename || new URL(entry.src, window.location.href).pathname.split('/').pop();
  byId('previous').hidden = byId('next').hidden = visibleMedia.length < 2;
}

function moveLightbox(step) {
  if (visibleMedia.length < 2) return;
  currentMedia = (currentMedia + step + visibleMedia.length) % visibleMedia.length;
  renderLightbox();
}

function closeLightbox() {
  lightbox.hidden = true;
  byId('lb-media').replaceChildren();
  document.body.style.overflow = '';
  pageSections.forEach((item) => { item.inert = false; });
  lightboxOpener?.focus();
}

byId('close-lb').addEventListener('click', closeLightbox);
byId('previous').addEventListener('click', () => moveLightbox(-1));
byId('next').addEventListener('click', () => moveLightbox(1));
lightbox.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeLightbox();
  if (event.target.tagName !== 'VIDEO') {
    if (event.key === 'ArrowLeft') moveLightbox(-1);
    if (event.key === 'ArrowRight') moveLightbox(1);
  }
  if (event.key !== 'Tab') return;
  const controls = lightbox.querySelectorAll('button:not([hidden]), a, video[controls]');
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
function positionPhoto(scale, x, y) {
  const photo = photoViewport.querySelector('img');
  if (!photo) return;
  const limitX = Math.max(0, (photo.offsetWidth * scale - photoViewport.clientWidth) / 2);
  const limitY = Math.max(0, (photo.offsetHeight * scale - photoViewport.clientHeight) / 2);
  photoView = { scale, x: clamp(x, -limitX, limitX), y: clamp(y, -limitY, limitY) };
  photo.style.transform = `translate(${photoView.x}px,${photoView.y}px) scale(${scale})`;
}

trackGestures(photoViewport, {
  pan(dx, dy) {
    if (photoView.scale > 1) positionPhoto(photoView.scale, photoView.x + dx, photoView.y + dy);
  },
  pinch(factor, from, to) {
    const rect = photoViewport.getBoundingClientRect();
    const scale = clamp(photoView.scale * factor, 1, 4);
    const ratio = scale / photoView.scale;
    const x = from.x - rect.left - rect.width / 2;
    const y = from.y - rect.top - rect.height / 2;
    positionPhoto(scale, x + (photoView.x - x) * ratio + to.x - from.x,
      y + (photoView.y - y) * ratio + to.y - from.y);
  },
  swipe(step) {
    if (photoView.scale === 1) moveLightbox(step);
  },
});

function renderDiaryPhotos() {
  const diary = [];
  for (const stop of document.querySelectorAll('.journey-panel .timeline-stop')) {
    const destination = stop.id.slice('journey-stop-'.length);
    const day = destination.split('-')[0];
    const entries = photos.filter(photo => photo.day === day && photo.destination === destination && photo.featured);
    if (!entries.length) continue;

    const primaryIndex = entries.findIndex(photo => photo.primary === true);
    if (primaryIndex > 0) entries.unshift(...entries.splice(primaryIndex, 1));
    const highlights = entries.slice(0, 3);
    const group = element('div', 'journey-photos');
    group.style.setProperty('--photo-count', highlights.length);
    stop.classList.add('journey-stop-with-photos');
    for (const entry of highlights) {
      const index = diary.push(entry) - 1;
      const thumbnail = button('journey-photo-trigger');
      thumbnail.setAttribute('aria-label', '放大相片：' + entry.label);
      thumbnail.setAttribute('aria-haspopup', 'dialog');
      if (entry.fit === 'contain') thumbnail.classList.add('photo-contain');
      if (entry.focus) thumbnail.style.setProperty('--focus', entry.focus);
      thumbnail.append(image(entry.src, ''));
      thumbnail.addEventListener('click', () => openLightbox(diary, index, thumbnail));
      group.append(thumbnail);
    }
    stop.append(group);
  }
}

// Adjacent strips share an edge. Bending them by progressively different
// angles shows both faces of the sheet without rasterizing the photographs.
function bendBookPage(stage, target, direction, corner, onFinish) {
  const current = stage.firstElementChild;
  // Build the same forward scene in both directions. Backward starts at its
  // last frame and rewinds the earlier leaf over the later view.
  const earlier = (direction > 0 ? current : target).cloneNode(true);
  const later = (direction > 0 ? target : current).cloneNode(true);
  const spread = earlier.classList.contains('is-spread') && later.classList.contains('is-spread');
  const layer = element('div', 'book-turn');
  const underlay = element('div', 'book-turn-underlay');
  const measure = element('div', 'book-turn-source');
  const shadow = element('div', 'book-turn-shadow');
  const mesh = element('div', 'book-turn-mesh');
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  measure.append(earlier);
  underlay.append(later, measure);
  layer.append(underlay, shadow, mesh);
  stage.append(layer);

  const earlierSheets = earlier.querySelectorAll(':scope > .book-page');
  const laterSheets = later.querySelectorAll(':scope > .book-page');
  const sheet = earlierSheets[spread ? 1 : 0] || earlier;
  const reverse = spread ? laterSheets[0] : null;
  const spine = sheet.offsetLeft;
  const width = sheet.offsetWidth;
  const height = sheet.offsetHeight;
  if (spread) {
    const stationary = earlierSheets[0];
    const backing = stationary.cloneNode(true);
    backing.classList.add('book-turn-static');
    backing.style.left = stationary.offsetLeft + 'px';
    backing.style.width = stationary.offsetWidth + 'px';
    backing.style.height = stationary.offsetHeight + 'px';
    underlay.append(backing);
  }

  const count = 15;
  const size = width / count;
  const strips = [];
  const reverseWidth = reverse?.offsetWidth || width;

  function face(source, isBack, index) {
    const mask = element('div', 'book-turn-face' + (isBack ? ' is-back' : ''));
    mask.style.height = height + 'px';
    if (source) {
      const copy = source.cloneNode(true);
      const faceWidth = isBack ? reverseWidth : width;
      const slice = isBack ? count - index - 1 : index;
      copy.classList.add('book-turn-content');
      copy.style.width = faceWidth + 'px';
      copy.style.height = height + 'px';
      copy.style.left = -slice * faceWidth / count + 'px';
      mask.append(copy);
    }
    return mask;
  }
  for (let index = 0; index < count; index++) {
    const strip = element('div', 'book-turn-strip');
    strip.style.width = size + .45 + 'px';
    strip.style.height = height + 'px';
    strip.style.top = sheet.offsetTop + 'px';
    strip.append(face(sheet, false, index), face(reverse, true, index));
    mesh.append(strip);
    strips.push(strip);
  }

  let progress = 0;
  let frame;
  function draw(value) {
    progress = value;
    const phase = direction > 0 ? value : 1 - value;
    const curve = Math.sin(Math.PI * phase);
    let x = spine;
    let y = 0;
    let z = 0;
    for (const [index, strip] of strips.entries()) {
      const part = (index + .5) / count;
      const angle = Math.PI * phase + curve * (part - .35) * 1.9;
      const lift = corner * curve * part * 0.065;
      const run = Math.cos(angle) * Math.sqrt(1 - lift * lift);
      const depth = Math.sin(angle) * Math.sqrt(1 - lift * lift);
      const rise = -lift;
      // Each strip starts where its neighbor ends, independent of direction.
      const matrix = [run, rise, depth, 0, 0, 1, 0, 0, -depth, 0, run, 0, x, y, z, 1];
      strip.style.transform = 'matrix3d(' + matrix.join(',') + ')';
      // A face is only visible while its own side faces the reader.
      strip.dataset.face = run >= 0 ? 'front' : 'back';
      strip.style.setProperty('--front-shade', (curve * (.04 + .32 * (1 - Math.abs(Math.cos(angle))))).toFixed(3));
      strip.style.setProperty('--back-shade', (curve * (.07 + .24 * part)).toFixed(3));
      x += size * run;
      y += size * rise;
      z += size * depth;
    }
    shadow.style.left = Math.min(spine, x) + 'px';
    shadow.style.width = Math.max(24, Math.abs(x - spine)) + 'px';
    shadow.style.opacity = (.58 * curve).toFixed(3);
  }

  function remove() {
    cancelAnimationFrame(frame);
    layer.remove();
  }
  draw(0);
  return {
    draw,
    remove,
    settle(commit) {
      const start = progress;
      const end = commit ? 1 : 0;
      const duration = 230 + 440 * Math.abs(end - start);
      const started = performance.now();
      function tick(now) {
        const elapsed = clamp((now - started) / duration, 0, 1);
        const eased = elapsed * elapsed * (3 - 2 * elapsed);
        draw(start + (end - start) * eased);
        if (elapsed < 1) frame = requestAnimationFrame(tick);
        else {
          remove();
          onFinish(commit);
        }
      }
      frame = requestAnimationFrame(tick);
    },
  };
}

function paginatePhotobook(collection, days, coverSrc, layout) {
  function pairLayout([first, second]) {
    if (!first.ratio || !second.ratio) return null;
    const portraitPair = first.ratio < 1 && second.ratio < 1;
    const landscapePair = first.ratio >= 1 && second.ratio >= 1;
    const modes = portraitPair ? ['columns'] : landscapePair ? ['rows'] : ['rows', 'columns'];
    let best = null;
    for (const mode of modes) {
      const columns = mode === 'columns';
      const width = columns ? (layout.width - 12) / 2 : layout.width;
      const height = (columns ? layout.height : (layout.height - 12) / 2) - 36;
      const images = [first, second].map(({ ratio }) => {
        const w = Math.min(width, height * ratio);
        return { width: w, height: w / ratio };
      });
      const minWidth = Math.min(145, layout.width * .40);
      const minHeight = Math.min(116, layout.height * .37);
      if (images.some(image => image.width < minWidth || image.height < minHeight)) continue;
      const areas = images.map(image => image.width * image.height);
      if (Math.min(...areas) / Math.max(...areas) < .48) continue;
      const score = Math.min(...areas);
      if (!best || score > best.score) best = { mode, score };
    }
    return best?.mode;
  }
  const pages = [];
  const chapters = [];

  for (const [dayIndex, day] of days.entries()) {
    const stops = new Map(journeyStopsInOrder(day).map(({ stop, index }) =>
      [dayIndex + '-' + index, { title: stop.title, photos: [] }]));
    const other = { title: '其他回憶', photos: [] };
    const start = pages.length;

    for (const photo of collection) {
      if (String(photo.day) !== String(dayIndex)) continue;
      (stops.get(photo.destination) ?? other).photos.push(photo);
    }

    let group = [];
    let destination;
    function addPage(photosOnPage, mode = 'single') {
      pages.push({ dayIndex, date: day.date, destination, photos: photosOnPage, mode });
    }

    function flushGroup() {
      for (let offset = 0; offset < group.length;) {
        const mode = offset + 1 < group.length ? pairLayout(group.slice(offset, offset + 2)) : null;
        const size = mode ? 2 : 1;
        addPage(group.slice(offset, offset + size), mode || 'single');
        offset += size;
      }
      group = [];
    }

    for (const location of [...stops.values(), other]) {
      destination = location.title;
      for (const photo of location.photos) {
        const fullPage = photo.src === coverSrc || photo.primary === true || /合照|全家福/.test(photo.label);
        if (fullPage) {
          flushGroup();
          addPage([photo]);
        } else group.push(photo);
      }
      flushGroup();
    }
    if (pages.length > start) chapters.push({ dayIndex, date: day.date, page: start + 1 });
  }
  return { pages, chapters };
}

function setupPhotobook(collection) {
  const panel = byId('photobook');
  const stage = byId('book-stage');
  const controls = byId('book-controls');
  const previous = byId('book-prev');
  const next = byId('book-next');
  const continueButton = byId('book-continue');
  const message = byId('book-message');
  const modes = byId('album-modes');
  const wide = matchMedia('(min-width: 900px) and (orientation: landscape)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // The same source works in the hosted site and in an offline preview.
  const cover = byId('cover-image');
  const coverSrc = collection.find(photo => photo.filename === album.cover.src.split('/').pop())?.src;
  function pageLayout() {
    const size = stage.getBoundingClientRect();
    const width = size.width || Math.min(document.documentElement.clientWidth * .92, 1120);
    const paperHeight = size.height || 300;
    const inset = wide.matches ? 20 : 12;
    return {
      spread: wide.matches,
      paperHeight,
      paperWidth: width,
      width: (width - 2) / (wide.matches ? 2 : 1) - inset * 2,
      height: paperHeight - 2 - inset * 2 - 74,
    };
  }
  let layout = pageLayout();
  let { pages, chapters } = paginatePhotobook(collection, album.days, coverSrc, layout);
  const orderedPhotos = pages.flatMap(page => page.photos);
  const bookIndices = new Map(orderedPhotos.map((photo, index) => [photo, index]));
  const preloaded = new Set();
  const totalPages = () => pages.length;
  let current = 0;
  let selectedPage = 0;
  let turning;
  let bookVisible = false;

  function makeCover() {
    const surface = element('div', 'book-cover');
    surface.append(
      element('p', 'book-cover-team', byId('trip-team').textContent),
      element('h3', '', byId('album-title').textContent),
      image(cover.src, cover.alt, 'lazy'),
      element('p', '', byId('trip-date').textContent),
    );
    if (totalPages()) {
      const open = button('btn', '翻開相簿');
      open.addEventListener('click', () => {
        turnTo(1);
        stage.focus({ preventScroll: true });
      });
      surface.append(open);
    }
    return surface;
  }

  function makePage(number) {
    const page = pages[number - 1];
    const sheet = element('article', 'book-page');
    sheet.dataset.page = number;
    sheet.setAttribute('aria-label', '第 ' + number + ' 頁，' + page.date);
    const header = element('div', 'book-page-head');
    header.append(
      element('p', '', page.date),
      element('h3', '', page.destination),
    );
    const photoLayout = element('div', 'book-photos book-layout-' + page.mode);
    for (const photo of page.photos) {
      const figure = element('figure', 'book-photo');
      const trigger = button('book-photo-trigger');
      const photoImage = image(photo.src, '', 'eager');
      photoImage.draggable = false;
      trigger.setAttribute('aria-label', '放大相片：' + photo.label);
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', () => openLightbox(orderedPhotos, bookIndices.get(photo), trigger));
      trigger.append(photoImage);
      figure.append(trigger, element('figcaption', '', photo.label));
      photoLayout.append(figure);
    }
    sheet.append(header, photoLayout, element('p', 'book-page-number', String(number)));
    return sheet;
  }

  function firstPage(number) {
    return wide.matches && number > 0 ? number - (number + 1) % 2 : number;
  }

  function lastPage(number) {
    return Math.min(totalPages(), number + Number(wide.matches && number > 0));
  }

  function preloadNeighbors() {
    if (!bookVisible || panel.hidden || navigator.connection?.saveData) return;
    const nextPage = lastPage(current) + 1;
    const before = firstPage(current - 1);
    const neighbors = [before, lastPage(before), nextPage, lastPage(nextPage)];
    for (const number of new Set(neighbors)) {
      for (const photo of pages[number - 1]?.photos ?? []) {
        if (preloaded.has(photo.src)) continue;
        preloaded.add(photo.src);
        const preload = new Image();
        preload.fetchPriority = 'low';
        preload.src = photo.src;
      }
    }
  }

  const chapterButtons = chapters.map(chapter => {
    const chip = button('btn', chapter.date);
    chip.setAttribute('aria-controls', 'book-stage');
    chip.addEventListener('click', () => turnTo(chapters.find(item => item.dayIndex === chapter.dayIndex).page));
    byId('book-chapters').append(chip);
    return chip;
  });

  function makeView(number) {
    if (number === 0) return makeCover();
    const spread = element('div', 'book-open' + (wide.matches ? ' is-spread' : ''));
    for (let page = number; page <= lastPage(number); page++) spread.append(makePage(page));
    if (wide.matches && spread.children.length === 1) {
      const blank = element('div', 'book-page');
      blank.setAttribute('aria-hidden', 'true');
      spread.append(blank);
    }
    for (const direction of [-1, 1]) {
      if (direction > 0 && lastPage(number) >= totalPages()) continue;
      const corner = element('span', 'book-corner');
      corner.dataset.direction = direction;
      corner.setAttribute('aria-hidden', 'true');
      spread.append(corner);
    }
    return spread;
  }

  function render(view = makeView(current)) {
    const activeElement = document.activeElement;
    const hadPageFocus = stage.contains(activeElement);
    stage.replaceChildren(view);
    const end = lastPage(current);
    byId('book-count').textContent = current ? (end > current ? current + ' 至 ' + end : current) + ' / ' + totalPages() : '封面 · ' + totalPages() + ' 頁';
    previous.disabled = current === 0;
    next.disabled = end >= totalPages();
    continueButton.hidden = current === 0 || next.disabled;
    chapterButtons.forEach((chip, index) => {
      chip.setAttribute('aria-current', String(pages[selectedPage - 1]?.dayIndex === chapters[index].dayIndex));
    });
    if (hadPageFocus || (activeElement === previous && previous.disabled) ||
        (activeElement === next && next.disabled) || (activeElement === continueButton && continueButton.hidden)) {
      stage.focus({ preventScroll: true });
    }
    preloadNeighbors();
  }

  function commitTurn(number, destination, view) {
    selectedPage = number;
    current = destination;
    render(view);
  }

  function startTurn(number, corner) {
    const destination = firstPage(number);
    const direction = Math.sign(destination - current);
    const view = makeView(destination);
    if (!direction || reducedMotion.matches) {
      commitTurn(number, destination, view);
      return;
    }
    turning = bendBookPage(stage, view, direction, corner, commit => {
      turning = null;
      if (commit) commitTurn(number, destination, view);
    });
    return turning;
  }

  function turnTo(number) {
    if (!turning) startTurn(number, .55)?.settle(true);
  }

  function stepTarget(direction) {
    return direction > 0 ? lastPage(current) + 1 : current - 1;
  }

  function step(direction) {
    const target = stepTarget(direction);
    if (target >= 0 && target <= totalPages()) turnTo(target);
  }

  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  continueButton.addEventListener('click', () => {
    step(1);
    controls.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  byId('gallery').addEventListener('keydown', event => {
    if (panel.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  let gesture;
  let drag;
  let ignoreTap = false;
  stage.addEventListener('pointerdown', event => {
    ignoreTap = false;
    if (!event.isPrimary || turning) return;
    const corner = event.target.closest('.book-corner');
    if (corner && !reducedMotion.matches) {
      const direction = Number(corner.dataset.direction);
      const width = stage.clientWidth / (wide.matches ? 2 : 1);
      const turn = startTurn(stepTarget(direction), .95);
      if (turn) {
        drag = { pointer: event.pointerId, direction, width, origin: event.clientX, progress: .07, turn };
        gesture = null;
        turn.draw(drag.progress);
        stage.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
      return;
    }
    gesture = event.pointerType === 'touch' ? event : null;
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    drag.progress = clamp(.07 + (drag.origin - event.clientX) * drag.direction / drag.width * .9, .025, .96);
    drag.turn.draw(drag.progress);
  });
  function endPointer(event) {
    if (drag?.pointer === event.pointerId) {
      drag.turn.settle(event.type === 'pointerup' && drag.progress > .28);
      drag = null;
      return;
    }
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.clientX;
    const dy = event.clientY - gesture.clientY;
    gesture = null;
    if (event.type === 'pointerup' && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      ignoreTap = true;
      step(dx < 0 ? 1 : -1);
    }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('lostpointercapture', endPointer);
  stage.addEventListener('click', event => {
    if (ignoreTap && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
      ignoreTap = false;
    }
  }, true);
  function cancelTurn() {
    turning?.remove();
    turning = null;
    drag = null;
    gesture = null;
  }
  let resizeFrame;
  function resizeBook() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (panel.hidden) return;
      const measured = pageLayout();
      if (Math.abs(layout.paperWidth - measured.paperWidth) < 1 &&
          Math.abs(layout.paperHeight - measured.paperHeight) < 1 && layout.spread === measured.spread) return;
      const anchor = pages[selectedPage - 1]?.photos[0];
      cancelTurn();
      layout = measured;
      ({ pages, chapters } = paginatePhotobook(collection, album.days, coverSrc, layout));
      selectedPage = anchor ? pages.findIndex(page => page.photos.includes(anchor)) + 1 : 0;
      current = firstPage(selectedPage);
      render();
    });
  }
  window.addEventListener('resize', resizeBook);
  wide.addEventListener('change', resizeBook);
  reducedMotion.addEventListener('change', cancelTurn);

  const bookMode = byId('book-mode');
  const gridMode = byId('grid-mode');
  function setMode(showBook) {
    if (!showBook) cancelTurn();
    panel.hidden = !showBook;
    byId('album-grid').hidden = showBook;
    bookMode.setAttribute('aria-pressed', String(showBook));
    gridMode.setAttribute('aria-pressed', String(!showBook));
    if (showBook) {
      resizeBook();
      preloadNeighbors();
    }
    else selectFilter(activeFilter);
  }
  bookMode.addEventListener('click', () => setMode(true));
  gridMode.addEventListener('click', () => setMode(false));
  byId('open-gallery').addEventListener('click', () => {
    setMode(true);
    byId('gallery-title').focus({ preventScroll: true });
  });

  if (totalPages()) {
    message.hidden = true;
    controls.hidden = false;
  } else {
    message.textContent = '暫未收錄相片。';
  }
  modes.hidden = false;
  render();
  const observer = new IntersectionObserver(([entry]) => {
    bookVisible = entry.isIntersecting;
    if (bookVisible) preloadNeighbors();
  }, { rootMargin: '180px' });
  observer.observe(stage);
}

async function setupPhotos() {
  const embedded = byId('photo-data');
  try {
    const data = embedded ? JSON.parse(embedded.textContent) : await fetch(photoDataUrl).then(response => {
      if (!response.ok) throw new Error('Photo data HTTP ' + response.status);
      return response.json();
    });
    photos = (data.photos ?? []).flatMap(entry => {
      if (!entry || typeof entry.src !== 'string' || typeof entry.label !== 'string' || !entry.label.trim()) return [];
      const src = entry.src.replace(/^\/assets\//, 'assets/');
      const filename = src.split('/').pop();
      if (!/^assets\/(?:[^/\\?#]+\/)*[^/\\?#]+\.(?:avif|jpe?g|png|webp)$/i.test(src) ||
          src.split('/').some(part => /^(?:\.|%2e){1,2}$/i.test(part) || /%2f|%5c/i.test(part))) return [];
      const resolvedSrc = embedded ? data.assets?.[src] : src;
      return resolvedSrc ? [{ ...entry, src: resolvedSrc, filename, day: String(entry.day ?? '') }] : [];
    });
    renderDiaryPhotos();
    setupPhotobook(photos);
    document.documentElement.classList.add('photos-ready');
  } catch (error) {
    console.error('Could not load photographs', error);
    byId('book-message').textContent = '暫時未能載入相片。';
  }
}

function showShareHint(message) {
  const status = byId('share-hint');
  status.textContent = message;
  status.focus();
}

function getShareUrl() {
  if (location.protocol === 'https:') {
    const url = new URL(configuredShareUrl || location.pathname, location.href);
    if (url.origin === location.origin) return url.href;
  }
  showShareHint('相簿目前供預覽，正式上線後即可分享同一條網址。');
  return '';
}

async function shareAlbum() {
  const shareUrl = getShareUrl();
  if (!shareUrl) return;
  try {
    if (navigator.share) {
      await navigator.share({ title: '東京秋日漫遊', text: '一起重溫我們的東京秋日旅程 🍁', url: shareUrl });
    } else {
      await navigator.clipboard.writeText(shareUrl);
      showShareHint('已複製相簿網址。');
    }
  } catch (error) {
    if (error.name !== 'AbortError') showShareHint('可以從網址列複製相簿網址。');
  }
}

document.querySelectorAll('[data-share]').forEach((item) => item.addEventListener('click', shareAlbum));
byId('whatsapp').addEventListener('click', () => {
  const shareUrl = getShareUrl();
  if (!shareUrl) return;
  const message = '東京秋日漫遊 🍁\n' + shareUrl;
  window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
});

renderCollections();
setupPhotos();
setupFootprints();
