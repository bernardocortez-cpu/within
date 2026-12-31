// Markup of the home page. Everything readable is in the HTML; src/site.js only moves it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { home, REPO } from './home-texts.mjs';
const data = name => JSON.parse(readFileSync(join(import.meta.dirname, 'src/data', `${name}.json`), 'utf8'));
const hypno = data('hypno'), route = data('route');
const routePath = `M${route.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`;
const bar = (name, value, color, text) => `<li><span>${name}</span><i style="--v:${value}%;--c:${color}"></i><b>${text}</b></li>`;

// The battery of the Energy screen, drawn as in the app (src/components/energy/battery.tsx) at 52%.
const battery = (value, num) => {
  const cw = 211, ch = 100, front = 6 + cw * value / 100, b = 10, light = '#FFE3A1', mid = '#F4A91F', deep = '#B86F05';
  const surface = `${front - b} 6C${front + b * .35} 26 ${front + b * .35} 86 ${front - b} 106`, liquid = `M-200 6L${surface}H-200Z`;
  const stops = list => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
  const down = (id, list) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(list)}</linearGradient>`;
  return `<svg class="battery" viewBox="0 0 236 132" aria-hidden="true"><defs>
<radialGradient id="b-cast">${stops([[0, mid, .42], [1, mid, 0]])}</radialGradient>
${down('b-rim', [[0, '#fff'], [.45, '#fff', .45], [.8, '#fff', .4], [1, '#fff', .95]])}${down('b-well', [[0, '#1E1830', .2], [.3, '#1E1830', .05], [1, '#1E1830', .02]])}
${down('b-liquid', [[0, light], [.3, mid], [.74, mid], [1, deep]])}${down('b-shine', [[0, '#fff', .75], [1, '#fff', .04]])}${down('b-metal', [[0, '#fff'], [.5, '#C9C3D2'], [1, '#EEEAF3']])}
<linearGradient id="b-depth" gradientUnits="userSpaceOnUse" x1="6" x2="${front}" y1="0" y2="0">${stops([[0, deep, .55], [.4, deep, 0], [1, light, .3]])}</linearGradient>
<clipPath id="b-cavity"><rect x="6" y="6" width="${cw}" height="${ch}" rx="26"/></clipPath></defs>
<ellipse cx="111.5" cy="117" rx="103" ry="14" fill="url(#b-cast)"/><path d="M220 35h7a7 7 0 0 1 7 7v28a7 7 0 0 1-7 7h-7Z" fill="url(#b-metal)" stroke="#2A2233" stroke-opacity=".12"/>
<rect x=".5" y=".5" width="222" height="111" rx="32" fill="url(#b-rim)" stroke="#2A2233" stroke-opacity=".14"/><rect x="6" y="6" width="${cw}" height="${ch}" rx="26" fill="url(#b-well)"/>
<g clip-path="url(#b-cavity)">${[25, 50, 75].map(q => `<path d="M${6 + cw * q / 100} 24v64" stroke="#2A2233" stroke-opacity=".14" stroke-width="2" stroke-linecap="round"/>`).join('')}
<g class="liquid"><path d="${liquid}" fill="url(#b-liquid)"/><path d="${liquid}" fill="url(#b-depth)"/><path d="M${surface}" fill="none" stroke="${light}" stroke-opacity=".9" stroke-width="2.5"/>${[[.12, .72, 3], [.2, .52, 1.5], [.66, .8, 2.5], [.78, .6, 1.5], [.9, .76, 3.5], [.4, .86, 2]].map(([x, y, r]) => `<circle cx="${(6 + (front - 6) * x).toFixed(1)}" cy="${6 + ch * y}" r="${r}" fill="#fff" opacity=".28"/>`).join('')}</g></g>
<rect x="17" y="11" width="189" height="24" rx="12" fill="url(#b-shine)"/><path d="M32 101h159" stroke="#fff" stroke-opacity=".45" stroke-width="2.5" stroke-linecap="round"/><rect x="6" y="6" width="${cw}" height="${ch}" rx="26" fill="none" stroke="#1E1830" stroke-opacity=".1"/>
<path transform="translate(58 46) scale(.04)" fill="#2A2233" d="M315.27 33 96 304h128l-31.51 173.23a2.36 2.36 0 0 0 4.22 1.82L416 208H288l31.66-173.25a2.45 2.45 0 0 0-4.39-1.75Z"/>
<text x="120" y="71.5" text-anchor="middle" fill="#2A2233">${num(value).replaceAll('span', 'tspan')}<tspan class="unit" dx="1">%</tspan></text></svg>`;
};
// The gauge of the Strain screen (src/components/body/linear-gauge.tsx).
const gauge = (value, min, max) => `<svg class="gauge" viewBox="0 0 300 48" aria-hidden="true"><path d="M0 13h${min * 3}v12H0Z" fill="#3AA7E8"/><path d="M${min * 3} 13h${(max - min) * 3}v12h-${(max - min) * 3}Z" fill="#2FB872"/><path d="M${max * 3} 13H300v12H${max * 3}Z" fill="#E5484D"/>
<g class="needle" style="--from:${-value * 3 + 8}px" fill="#2FB872" stroke="none"><path d="M${value * 3} 12l-7-11h14Z"/><path d="M${value * 3 - 1} 13h2v12h-2Z" fill="#11131a"/></g>
${[0, 25, 50, 75, 100].map(t => `<path d="M${Math.min(299.5, Math.max(.5, t * 3))} 28v6" stroke="#626977"/><text x="${t * 3}" y="46" text-anchor="${t ? t === 100 ? 'end' : 'middle' : 'start'}">${t}</text>`).join('')}</svg>`;
// The wheel of the Cycle screen (src/components/cycle/wheel.tsx): one capsule per day, strong up to today.
const PHASES = { menstrual: '#F16F86', follicular: '#4C9BE8', ovulation: '#7C66FF', luteal: '#F5B247' };
const wheel = (m, today, days = 28) => {
  const at = (r, i) => { const a = (i + .5) / days * 2 * Math.PI; return [122 + r * Math.sin(a), 122 - r * Math.cos(a)].map(v => +v.toFixed(2)); };
  const phase = d => d <= 5 ? 'menstrual' : d < 14 ? 'follicular' : d === 14 ? 'ovulation' : 'luteal';
  return `<div class="wheel" data-days="${days}" aria-hidden="true"><svg viewBox="0 0 244 244"><circle cx="122" cy="122" r="82" fill="#fff" fill-opacity=".62"/>${Array.from({ length: days }, (_, i) => { const [x1, y1] = at(92, i), [x2, y2] = at(116, i); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${PHASES[phase(i + 1)]}"${i < today ? ' class="past"' : ''}/>`; }).join('')}<g class="today" style="transform:rotate(${(today - .5) * 360 / days}deg)"><circle cx="122" cy="18" r="8" fill="#fff" stroke="#2B1F27" stroke-width="2"/></g></svg><p><span>${m.day}</span><b>${today}</b><em data-phases="${m.phases.join('|')}">${m.phases[1]}</em></p></div>`;
};
// The Recovery screen comes apart until only the code behind it is left. The code is copied from recoveryScore in the
// app (src/features/body/scores.ts); each of its four parts matches one card of the screen.
const PARTS = [
  { v: 40, c: '#35D07F', card: 'hrv', line: '[hrv ? clamp(50 + 250 * (i.hrv! / hrv.baseline - 1)) : null, 0.4],' },
  { v: 25, c: '#FF7C90', card: 'rhr', line: '[rhr ? clamp(50 - 400 * (i.restingHr! / rhr.baseline - 1)) : null, 0.25],' },
  { v: 25, c: '#A99BFF', card: 'asleep', line: '[i.sleepScore, 0.25],' },
  { v: 10, c: '#5FB0FA', card: 'breath', line: '[resp ? clamp(50 - 200 * (i.respRate! / resp.baseline - 1)) : null, 0.1],' },
];
const BEFORE = ['const parts: [number | null, number][] = ['], AFTER = ['];', 'const used = parts.filter((p): p is [number, number] => p[0] != null);', 'const total = used.reduce((a, [, w]) => a + w, 0);', 'return clampPercent(used.reduce((a, [v, w]) => a + v * w, 0) / total);'];
export const GITHUB_MARK = '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>';
const source = (o, esc) => `<section class="open"><div class="pin">
<h2>${o.h}</h2>
<div class="told"><h3>${o.sub}</h3><p>${o.p}</p><a class="git" href="${REPO}">${GITHUB_MARK}${o.cta}</a></div>
<div class="xray" aria-hidden="true"><div class="tilt"><div class="stack">
<div class="body"><div class="screen"><p class="file">scores.ts</p><pre>${BEFORE.map(l => `<span>${esc(l)}</span>`).join('')}${PARTS.map(p => `<span class="hit" style="--c:${p.c}">${esc(p.line)}</span>`).join('')}${AFTER.map(l => `<span>${esc(l)}</span>`).join('')}</pre></div></div>
<div class="plate fog"></div><div class="plate shot"><time class="clock">07:40</time></div>
<div class="cards"><i class="piece advice"></i>${PARTS.map(p => `<i class="piece ${p.card}" data-card="${p.card}"></i>`).join('')}<i class="piece ring"></i></div>
</div></div></div>
<ul class="sum">${PARTS.map((p, n) => `<li style="--c:${p.c}"><i data-slot="${p.card}"></i><p><b><span>${p.v}</span>%</b>${o.parts[n]}</p></li>`).join('')}</ul>
</div></section>`;

const widgets = (w, num) => ({
  sleep: `<div class="card dusk"><div class="row"><p class="big">7<small>h</small> ${num(9)}<small>min</small></p><p class="side">23:05<br>06:36</p></div>
<svg class="hypno" viewBox="0 0 335 144" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="hy" x1="0" y1="0" x2="0" y2="144" gradientUnits="userSpaceOnUse">${hypno.stops.map(s => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join('')}</linearGradient></defs><path d="${hypno.path}" fill="url(#hy)"/></svg>
<ul class="keys"><li style="--c:#FFC24D">${w.awake}</li><li style="--c:#FF7C90">${w.rem}</li><li style="--c:#A99BFF">${w.light}</li><li style="--c:#6C4DF5">${w.deep}</li></ul></div>`,
  recovery: `<div class="card"><svg class="pulse" viewBox="0 0 300 70" aria-hidden="true"><path pathLength="100" d="M2 40h50l8-11 8 11h16l7-30 10 54 8-24h28l8-11 8 11h24l7-30 10 54 8-24h28l8-11 8 11h44"/></svg>
<dl><div><dt>${w.hrv}</dt><dd>${num(62)} <small>ms</small></dd></div><div><dt>${w.rest}</dt><dd>${num(54)} <small>bpm</small></dd></div></dl></div>`,
  nutrition: `<div class="card"><p class="big">${num(1207)}<small>kcal</small></p><ul class="bars">${bar(w.protein, 70, '#F36C82', '91 g')}${bar(w.carbs, 50, '#4AA3F0', '136 g')}${bar(w.fat, 49, '#F2C94C', '32 g')}</ul></div>`,
  stress: `<div class="card"><p>${w.battery}</p>${battery(52, num)}</div>`,
  strain: `<div class="card"><p>${w.ideal} <b>30–60%</b></p><p class="big">${num(45)}<small>%</small></p>${gauge(45, 30, 60)}<p class="note">${w.inRange}</p></div>`,
});

export function homeBody(lang, { path, extra, langs, esc }) {
  const t = home[lang], m = t.more, num = value => `<span data-n="${value}">${value.toLocaleString(lang)}</span>`, w = widgets(t.w, num);
  return `<a class="skip" href="#more">${t.skip}</a>
<header class="top"><a href="${path(lang, '')}" aria-label="Within"><img src="/wordmark.svg" alt="Within" width="104" height="28"></a><nav><a href="${path(lang, 'support')}">${t.help}</a><a href="${path(lang, 'privacy')}">${extra[lang].privacy}</a><a class="git" href="${REPO}">${GITHUB_MARK}<span>GitHub</span></a></nav></header>
<main>
<section class="day" id="day"><div class="stage">
<canvas class="sky" aria-hidden="true"></canvas>
<div class="hero"><h1>${t.h1[0]}<br>${t.h1[1]}</h1><p>${t.lead}</p><p class="soon"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M17.05 12.54c-.03-2.7 2.2-4 2.3-4.06-1.25-1.83-3.2-2.08-3.9-2.11-1.66-.17-3.24.98-4.08.98-.84 0-2.14-.96-3.52-.93-1.81.03-3.48 1.05-4.41 2.67-1.88 3.26-.48 8.1 1.35 10.75.9 1.3 1.97 2.75 3.37 2.7 1.35-.05 1.86-.87 3.5-.87 1.63 0 2.1.87 3.52.84 1.45-.02 2.37-1.32 3.26-2.62 1.03-1.5 1.45-2.96 1.48-3.03-.03-.02-2.84-1.1-2.87-4.32ZM14.36 4.6c.74-.9 1.25-2.15 1.11-3.4-1.07.05-2.37.72-3.14 1.61-.69.8-1.3 2.07-1.13 3.3 1.2.09 2.41-.61 3.16-1.51Z"/></svg>${t.soon}</p></div>
<div class="phone" aria-hidden="true"><div class="device"><div class="screens">${['home', ...t.day.map(d => d.id)].map((id, i) => `<img src="/img/${id}.webp" alt="" width="780" height="1696" data-s="${id}"${i > 1 ? ' loading="lazy"' : ''}>`).join('')}<time class="clock">05:20</time><b class="glare"></b></div></div></div>
<canvas class="ground" aria-hidden="true"></canvas>
<div class="walker" aria-hidden="true"><div class="hop">${['sleep', 'ready', 'run', 'jump', 'thinking', 'win'].map((p, i) => `<img src="/img/m-${p}.webp" alt="" width="96" height="96" data-m="${p}"${i ? '' : ' class="on"'}>`).join('')}</div></div>
<div class="chapters">${t.day.map(d => `<article data-c="${d.id}"><div class="say"><p class="at"><time>${d.at}</time> ${d.name}</p><h2>${d.h}</h2><p>${d.p}</p></div><div class="widget">${w[d.id]}</div></article>`).join('\n')}</div>
</div></section>

<section class="run" id="more"><div class="track">
<svg viewBox="66 6 224 290" aria-hidden="true"><path class="ghost" d="${routePath}"/><path class="line" d="${routePath}"/></svg><div class="runner" aria-hidden="true"><img src="/img/m-run.webp" alt="" width="92" height="92"></div>
<div class="say"><h2>${t.run.h}</h2><p>${t.run.p}</p></div>
<div class="km"><p><b data-run="km">${(8.6).toLocaleString(lang, { minimumFractionDigits: 2 })}</b> ${t.run.km}</p><dl><div><dt>${t.run.pace}</dt><dd>5:07</dd></div><div><dt>${t.run.time}</dt><dd data-run="time">44:00</dd></div><div><dt>${t.run.climb}</dt><dd data-run="climb">40</dd></div></dl></div>
</div></section>

<section class="more"><h2>${m.h}</h2><div class="wall">
<article class="cycle"><div><h3>${m.cycle[0]}</h3><p>${m.cycle[1]}</p></div>${wheel(m, 11)}</article>
<article class="strength"><h3>${m.strength[0]}</h3><p>${m.strength[1]}</p><div class="lift" aria-hidden="true"><img src="/img/deadlift-start.webp" alt="" loading="lazy"><img src="/img/deadlift-peak.webp" alt="" loading="lazy"></div><div class="sets" aria-hidden="true"><p>${m.legs}</p>${[[100, 8], [110, 8], [120, 6]].map(([kg, reps], i) => `<div><span>${m.set} ${i + 1}</span><b>${kg} kg</b><b>${reps} ${m.reps}</b><i><svg viewBox="0 0 24 24" width="18" height="18"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></i></div>`).join('')}</div></article>
<article class="water"><div class="wave" aria-hidden="true"><svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 30Q75 0 150 30T300 30T450 30T600 30T750 30T900 30T1050 30T1200 30V60H0Z"/></svg></div><h3>${m.water[0]}</h3><p>${m.water[1]}</p><p class="ml" aria-hidden="true">${num(1750)} <small>ml</small></p></article>
<article class="health"><img src="/img/health.png" alt="" width="84" height="84" loading="lazy"><div><h3>${m.health[0]}</h3><p>${m.health[1]}</p></div></article>
</div></section>

<section class="out"><h2>${t.out.h}</h2><ul>${t.out.items.map(i => `<li><span>${i}</span></li>`).join('')}</ul></section>

<section class="eu"><div class="stars" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg"><svg viewBox="-10 -10 20 20"><path d="M0-9.5 2.24-3.08 9.04-2.94 3.62 1.18 5.58 7.69 0 3.8-5.58 7.69-3.62 1.18-9.04-2.94-2.24-3.08Z"/></svg></i>`).join('')}</div><div><h2>${t.eu.h}</h2><p>${t.eu.p}</p><p><a href="${path(lang, 'privacy')}">${t.eu.link}</a></p></div></section>

${source(t.open, esc)}

<section class="faq"><h2>${t.faqH}</h2><div>${t.faq.map(([q, a]) => `<details name="faq"><summary>${q}<i></i></summary><p>${a}</p></details>`).join('')}</div></section>

<section class="evening"><canvas class="sky" aria-hidden="true"></canvas><canvas class="ground" aria-hidden="true"></canvas>
<div class="bye"><time>${t.night.at}</time><h2>${t.night.h}</h2><p>${t.night.p}</p></div>
<footer><div class="giant"><img src="/wordmark.svg" alt="" width="3600" height="968" loading="lazy"><button class="sleeper" type="button" aria-label="${t.night.wake}"><img src="/img/m-sleep.webp" alt="" width="150" height="150" data-m="sleep" class="on"><img src="/img/m-jump.webp" alt="" width="150" height="150" data-m="jump"></button></div><div class="end"><nav><a href="${path(lang, 'support')}">${t.help}</a><a href="${path(lang, 'privacy')}">${extra[lang].privacy}</a><a href="${REPO}">GitHub</a><a href="mailto:support@bewithin.eu">support@bewithin.eu</a></nav><nav aria-label="Language">${langs.map(l => `<a lang="${l}" hreflang="${l}" href="${path(l, '')}"${l === lang ? ' aria-current="true"' : ''}>${extra[l].lang}</a>`).join('')}</nav><p>© 2026 Within</p></div></footer></section>
</main>`;
}
export const homeHead = lang => `<title>${home[lang].title}</title>
<meta name="description" content="${home[lang].about}">
<meta property="og:title" content="${home[lang].title}"><meta property="og:description" content="${home[lang].about}"><meta property="og:type" content="website">
<meta name="theme-color" content="#050914"><meta name="color-scheme" content="dark">
<script>document.documentElement.classList.add('js')</script>
<link rel="stylesheet" href="/site.css">
<script defer src="/lib/gsap.min.js"></script><script defer src="/lib/ScrollTrigger.min.js"></script><script defer src="/site.js"></script>`;
