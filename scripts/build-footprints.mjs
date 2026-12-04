import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = new URL('../dist/', import.meta.url);
const album = runInNewContext(readFileSync(new URL('album.js', source), 'utf8') + '\nalbum');
const colors = ['#954c39', '#896323', '#566548', '#436576', '#795775'];
// Original GSI z13 crop before the JPEG was resized. Draw it at its
// original aspect ratio to restore equal scales along both projected axes.
const crop = { left: 1861817, top: 825181, width: 1288, height: 983 };
const mapWidth = 940;
const mapHeight = Number((mapWidth * crop.height / crop.width).toFixed(3));
const originalY = value => Number((value * mapHeight / 500).toFixed(1));
const checkedLocations = new Map([
  ['新宿御苑 東京', [139.71027, 35.68484]],
  ['小石川後楽園 文京区', [139.749167, 35.705556]],
  ['浅草寺 東京', [139.796750, 35.71472]],
  ['東京駅 丸の内駅前広場', [139.766005, 35.681254]],
  ['六義園 文京区', [139.74653, 35.73306]],
  ['上野恩賜公園 東京', [139.77409, 35.71393]],
  ['渋谷スクランブル交差点 東京', [139.70056, 35.65950]],
]);

function project([longitude, latitude]) {
  const world = 256 * 2 ** 13;
  const scale = mapWidth / crop.width;
  const x = (longitude + 180) / 360 * world;
  const y = (1 - Math.asinh(Math.tan(latitude * Math.PI / 180)) / Math.PI) / 2 * world;
  return [Math.round((x - crop.left) * scale), Number(((y - crop.top) * scale).toFixed(1))];
}

// Positions are approximate. Optional offsets separate neighboring pins; the
// connecting tick ends at the fixture's approximate geographic position.
const positions = [
  [[815, 91], [744,203, 765,194], [543,402, 523,426], [548,378, 564,386]],
  [[726,199, 721,170], [460,307], [425,270], [500,341], [92,256]],
  [[684,202, 673,194], [625,232], [419,401], [727,258, 748,276], [718,262, 706,259]],
  [[644,301], [637,279, 615,268], [693,355, 730,349], [695,366, 718,388], [697,321]],
  [[615,132], [828,199], [733,217, 777,234], [727,211, 720,220], [815,91]],
];
const areas = [
  [94,226,'荻窪'], [438,242,'新宿'], [413,446,'澀谷'], [553,465,'六本木'],
  [611,109,'駒込'], [620,187,'文京'], [747,146,'上野'], [837,173,'淺草'],
  [801,277,'秋葉原'], [617,331,'皇居'], [675,350,'東京站'], [731,416,'銀座'],
];
const escape = (value) => String(value).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
);

const visits = album.days.map((day, index) => {
  const stops = day.stops.filter((stop) => stop.map);
  if (stops.length !== positions[index].length) throw new Error('Footprints map positions out of sync for ' + day.date);
  return {
    date: day.date,
    stops: stops.map(({ map: [label, query] }, order) => ({
      id: index + '-' + order, day: index, label, query, position: positions[index][order],
    })),
  };
});

const byPlace = new Map();
for (const { stops } of visits) {
  for (const stop of stops) {
    if (!byPlace.has(stop.query)) byPlace.set(stop.query, []);
    byPlace.get(stop.query).push(stop);
  }
}

const pins = Array.from(byPlace.values(), (stops) => {
  const [{ label, query, position: [priorX, rawY, priorPinX = priorX, rawPinY = rawY] }] = stops;
  const checked = checkedLocations.get(query);
  const [x, y] = checked ? project(checked) : [priorX, originalY(rawY)];
  const pinX = x + priorPinX - priorX;
  const pinY = Number((y + originalY(rawPinY) - originalY(rawY)).toFixed(1));
  const days = stops.map((stop) => stop.day);
  const number = days.length > 1 ? days.map((day) => day + 1).join('·') : String(days[0] + 1);
  const dateLabel = days.map((day) => visits[day].date).join('、');
  const tick = x === pinX && y === pinY ? '' : `<path class="foot-tick" d="M${x} ${y}L${pinX} ${pinY}"/><circle class="foot-anchor" cx="${x}" cy="${y}" r="3"/>`;
  return `<a class="foot-pin" data-days="${days.join(' ')}" data-visits="${stops.map((s) => s.id).join(' ')}" style="--pin:${colors[days[0]]}" href="#foot-place-${stops[0].id}" aria-label="${escape(label + '，' + dateLabel)}"><title>${escape(label + '｜' + dateLabel)}</title>${tick}<circle class="foot-hit" cx="${pinX}" cy="${pinY}" r="21"/><circle class="foot-ring" cx="${pinX}" cy="${pinY}" r="${days.length > 1 ? 17 : 12}"/><text class="foot-number" x="${pinX}" y="${pinY}">${number}</text></a>`;
}).join('\n');

const groups = visits.map(({ date, stops }, day) => `<section class="foot-day" data-day="${day}" style="--day-color:${colors[day]}"><h3><span aria-hidden="true">${day + 1}</span>${escape(date)}</h3><ul>${stops.map((s) => `<li><a data-place="${s.id}" id="foot-place-${s.id}" href="#foot-place-${s.id}">${escape(s.label)}</a></li>`).join('')}</ul></section>`).join('\n');

const markup = `
  <section class="section" id="memories">
    <div class="heading"><div><div class="kicker" lang="en">Our Tokyo Footprints</div><h2>東京足跡</h2></div><p>五日 · ${byPlace.size} 個到訪地點</p></div>
    <div class="foot-filters" id="foot-days" role="group" aria-label="按日期看足跡" hidden>
      <button class="chip" type="button" data-filter="all" aria-pressed="true">全程</button>
      ${visits.map(({ date }, day) => `<button class="chip foot-day-filter" type="button" data-filter="${day}" style="--day-color:${colors[day]}" aria-pressed="false"><span aria-hidden="true">${day + 1}</span>${escape(date)}</button>`).join('\n      ')}
    </div>
    <figure class="foot-figure">
      <div class="foot-tools" id="foot-tools" role="group" aria-label="調整地圖縮放" hidden>
        <button class="chip" type="button" id="foot-zoom-out" aria-label="縮小地圖">−</button>
        <button class="chip" type="button" id="foot-zoom-in" aria-label="放大地圖">＋</button>
        <button class="chip" type="button" id="foot-reset">全圖</button>
      </div>
      <svg class="foot-map" viewBox="0 0 ${mapWidth} ${mapHeight}" width="${mapWidth}" height="${mapHeight}" aria-labelledby="foot-title">
        <title id="foot-title">五日東京足跡，${byPlace.size} 個到訪地點</title>
        <defs>
          <radialGradient id="map-autumn">
            <stop stop-color="#bc815a" stop-opacity=".45"/>
            <stop offset="1" stop-color="#bc815a" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="map-foliage">
            <stop stop-color="#839976" stop-opacity=".65"/>
            <stop offset="1" stop-color="#839976" stop-opacity="0"/>
          </radialGradient>
          <path id="map-maple" d="M0 28-3 13-10 15-9 8-21 2-14-1-17-8-8-4-7-16-2-10 0-24 5-13 10-17 10-5 18-8 16 0 21 3 9 9 11 14 3 13Z"/>
          <path id="map-ginkgo" d="M0 20Q0 11-8 7Q-23 5-23-8Q-20-17-11-17L-6-22Q0-24 5-19Q13-24 18-17Q26-15 23-7Q20 4 9 8Q2 11 0 20Z"/>
        </defs>
        <image href="assets/tokyo-watercolor.webp" width="${mapWidth}" height="${mapHeight}" preserveAspectRatio="none" class="foot-basemap"/>
        <g aria-hidden="true" class="foot-art" pointer-events="none">
          <rect x="13" y="13" width="914" height="691" rx="3" fill="none" stroke="#836c53" stroke-opacity=".38" stroke-width="1.4"/>
          <g transform="translate(58 66)">
            <path d="M-17-18Q73-31 231-10L233 66Q92 78-16 57Z" fill="#f7ecd5" opacity=".86"/>
            <text class="foot-art-title" y="19">東京の秋</text>
            <path d="M1 34Q78 32 160 33" stroke="#a66f4f" stroke-opacity=".72" fill="none"/>
            <text class="foot-art-subtitle" y="53">TOKYO · AUTUMN 2026</text>
            <g transform="translate(181 10) rotate(14)">
              <use href="#map-maple" fill="#a9634e" fill-opacity=".66"/>
              <path d="M0 25 1-17M1 6-12-4M1 9 12 1" stroke="#955644" fill="none"/>
            </g>
            <g transform="translate(216 38) rotate(26) scale(.66)">
              <use href="#map-ginkgo" fill="#c59748" fill-opacity=".78"/>
              <path d="M0 18Q0 0-16-12M0 17 4-16M0 17Q6 0 16-10" stroke="#9f7434" fill="none"/>
            </g>
          </g>
          <g transform="translate(535 460)" fill="none" stroke="#655d49" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
            <ellipse cx="42" cy="6" rx="62" ry="24" fill="url(#map-foliage)" stroke="none"/>
            <path d="M1 10Q10 3 23 1Q47-9 73 2L88 7 90 14Q62 6 46 8Q31 8 2 16Z" fill="#cea87b" fill-opacity=".63"/>
            <path d="M10 10Q20 9 27 13Q15 9 1 16M27 11Q38 2 45 10M43 8Q57-1 66 9M65 7Q77 2 87 12"/>
            <path d="M1 7Q29-6 49-7Q75-7 91 6M12 2V9M27-3V3M42-6V0M59-7V1M75-2V4"/>
            <path d="M13 22Q29 17 46 20M52 18Q72 14 87 16" stroke="#729198"/>
          </g>
          <g transform="translate(583 626)" fill="none" stroke="#9e5c45" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="32" cy="-15" rx="58" ry="41" fill="url(#map-autumn)" stroke="none"/>
            <path fill="#c2785c" fill-opacity=".23" d="M34-94 36-77Q40-37 51-17L64 3H52Q47-12 34-13Q22-12 16 3H5L17-17Q29-43 32-77Z"/>
            <path d="M34-101V-93M29-65H39M26-49 43-50M23-36H46M16-18H52M28-49 45-36 22-35 51-18M41-49 23-36 44-35 17-18"/>
            <path d="M3 4Q33 0 65 5" stroke="#777b5d"/>
          </g>
          <g transform="translate(827 356)" fill="none" stroke="#79594f" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
            <ellipse cx="30" cy="-22" rx="49" ry="45" fill="url(#map-autumn)" stroke="none"/>
            <path d="M29-80 29-66M25-73H33M10-57Q21-58 29-66Q39-57 48-57M6-42Q22-45 29-53Q36-44 52-42M3-25Q18-27 29-36Q41-27 58-25M-3-8Q17-12 29-20Q43-11 63-8" fill="#ae6b54" fill-opacity=".45"/>
            <path d="M15-56V-48M44-56V-47M12-41V-31M46-41V-31M8-24V-15M51-24V-15M4-7V4H55V-7M24 4V-5H34V4"/>
            <path d="M-3 5Q29 1 63 5" stroke="#7a8060"/>
          </g>
          <g transform="translate(70 589)" fill="none" stroke="#7a8766" stroke-linecap="round" opacity=".64">
            <path d="M0 56Q39 7 121-12M34 28Q53 21 57 2M55 15Q72 18 96 7" stroke-width="1.4"/>
            <g transform="translate(55 0) rotate(-40) scale(.62)"><use href="#map-ginkgo" fill="#bb9a55"/></g>
            <g transform="translate(91 5) rotate(82) scale(.58)"><use href="#map-ginkgo" fill="#9b9d60"/></g>
            <g transform="translate(119 -13) rotate(65) scale(.6)"><use href="#map-ginkgo" fill="#c4a45c"/></g>
          </g>
          <g transform="translate(872 644)" stroke="#514f42" stroke-width="2" fill="none">
            <path d="M0 16V-13M-5-5 0-13 5-5"/><text y="-20" text-anchor="middle" stroke="none" fill="#514f42" font-size="17" font-family="Georgia">N</text>
          </g>
        </g>
        <g class="foot-inset">
          <path d="M743 21 909 20 907 166 741 165Z" fill="#f7ebd2" stroke="#97826a" stroke-width="1.5"/>
          <text class="foot-area" x="824" y="58">成田機場</text>
          <text class="foot-inset-note" x="824" y="86">另圖 · 比例不同</text>
        </g>
        ${areas.map(([x,y,label]) => `<text class="foot-area" x="${x}" y="${Math.round(originalY(y))}">${label}</text>`).join('\n        ')}
        ${pins}
      </svg>
      <div class="foot-selection" aria-live="polite">
        <p id="foot-prompt">點選標記查看地點及日期</p>
        <div id="foot-selection" hidden><p class="kicker" id="foot-date"></p><h3 id="foot-selected-place"></h3></div>
      </div>
      <figcaption>數字代表旅程第幾日，標記位置為約略位置。成田機場另圖，比例不同。改繪自<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">日本國土地理院</a>淡色地圖。</figcaption>
    </figure>
    <div class="foot-list" id="foot-list">
      ${groups}
    </div>
  </section>`;

const file = new URL('index.html', source);
const html = readFileSync(file, 'utf8');
const section = /  <section class="section" id="memories">[\s\S]*?  <\/section>\n  <\/main>/;
if (!section.test(html)) throw new Error('Could not locate the footprints section');
writeFileSync(file, html.replace(section, markup.replace(/^\n/, '').trimEnd() + '\n  </main>'));
