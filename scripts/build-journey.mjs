import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = new URL('../dist/', import.meta.url);
const { album, journeyStopsInOrder } = runInNewContext(
  readFileSync(new URL('album.js', source), 'utf8') + '\n({ album, journeyStopsInOrder })',
);
const escape = (value) => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const days = album.days;
const controls = days.map((day, i) => `<input class="journey-radio" type="radio" id="journey-day-${i}" name="journey-day" aria-label="${escape(day.date)}"${i === 0 ? ' checked' : ''}>`).join('\n');
const labels = days.map((day, i) => `<label for="journey-day-${i}">${escape(day.date)}</label>`).join('\n');
const panels = days.map((day, i) => `<article class="journey-panel" id="journey-panel-${i}">
  <h3>${escape(day.title)}</h3>
  <ol class="timeline">${journeyStopsInOrder(day).map(({ stop, index: stopIndex }) => {
    const text = stop.text ? `<p>${escape(stop.text)}</p>` : '';
    return `<li class="timeline-stop" id="journey-stop-${i}-${stopIndex}" tabindex="-1"><div class="timeline-copy"><h4>${escape(stop.title)}</h4>${text}</div></li>`;
  }).join('\n')}</ol>
</article>`).join('\n');

const markup = `    <section class="section" id="journey">
      <div class="heading"><div><div class="kicker" lang="en">Our Journey</div><h2>旅行日記</h2></div></div>
      <div class="journey-picker" role="group" aria-label="選擇日記日期">
        ${controls}
        <div class="journey-nav">${labels}</div>
        <div class="journey-panels">${panels}</div>
      </div>
    </section>`;
const file = new URL('index.html', source);
const section = /^    <section class="section" id="journey">[\s\S]*?^    <\/section>/m;
const html = readFileSync(file, 'utf8');
if (!section.test(html)) throw new Error('Journey section missing');
writeFileSync(file, html.replace(section, markup));
