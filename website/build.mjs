// Builds the public pages from the same texts the app shows. Run: node build.mjs [path to the app, by default the folder above]
import { createHash } from 'node:crypto';
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { extra, UPDATED } from './extra.mjs';
import { help } from './help-texts.mjs';
import { REPO } from './home-texts.mjs';
import { GITHUB_MARK, homeBody, homeHead } from './home.mjs';

const app = process.argv[2] ?? join(import.meta.dirname, '..');
const EMAIL = 'support@bewithin.eu', SITE = 'https://bewithin.eu';
const texts = name => {
  const source = readFileSync(join(app, `src/app/${name}.tsx`), 'utf8');
  const start = source.indexOf('strings({') + 8, end = source.indexOf('\n});', start) + 2;
  return new Function(`return (${source.slice(start, end).replaceAll('(email: string)', '(email)')})`)();
};
const privacy = texts('privacy');
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll(EMAIL, `<a href="mailto:${EMAIL}">${EMAIL}</a>`);
const path = (lang, page) => `/${lang === 'en' ? '' : `${lang}/`}${page ? `${page}/` : ''}`;
const langs = Object.keys(extra);
for (const lang of langs) for (const t of [privacy, help]) if (!t[lang]) throw new Error(`Missing ${lang}`);

// The RepDB licence asks for this visible link wherever its images are used.
const CREDIT = { en: 'Exercise data by', pt: 'Dados dos exercícios:', es: 'Datos de los ejercicios:', fr: 'Données des exercices :', de: 'Übungsdaten von', it: 'Dati degli esercizi:' };
const sections = list => list.map(([title, body]) => `<section><h2>${esc(title)}</h2><p>${esc(body)}</p></section>`).join('\n');
function html(lang, page, title, description, body) {
  const x = extra[lang];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)} · Within</title>
<meta name="description" content="${description.replaceAll('"', '&quot;')}">
<link rel="canonical" href="${SITE}${path(lang, page)}">
${langs.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${path(l, page)}">`).join('\n')}
<link rel="icon" href="/icon.png">
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header><a href="${path(lang, '')}" aria-label="Within"><img src="/wordmark.svg" alt="Within" width="112" height="30"></a>
<nav><a href="${path(lang, 'privacy')}"${page === 'privacy' ? ' aria-current="page"' : ''}>${x.privacy}</a><a href="${path(lang, 'support')}"${page === 'support' ? ' aria-current="page"' : ''}>${x.support}</a><a class="git" href="${REPO}">${GITHUB_MARK}<span>GitHub</span></a></nav></header>
<main>
${body}
</main>
<footer><nav aria-label="Language">${langs.map(l => `<a lang="${l}" hreflang="${l}" href="${path(l, page)}"${l === lang ? ' aria-current="true"' : ''}>${extra[l].lang}</a>`).join('')}</nav>${page === 'support' ? `<p>${CREDIT[lang]} <a href="https://repdb.co" rel="noopener">RepDB (repdb.co)</a></p>` : ''}<p>© 2027 Within</p></footer>
</body>
</html>
`;
}
// The bare address opens in the first language of the browser that we have, or in English. Nothing is stored: someone who
// comes from another page of this site chose English there, so they are left alone.
const CHOOSE = `<script>(function(){if(document.referrer.indexOf(location.origin+'/')===0)return;var ours=${JSON.stringify(langs)},theirs=navigator.languages||[navigator.language];for(var i=0;i<theirs.length;i++){var l=String(theirs[i]).slice(0,2).toLowerCase();if(ours.indexOf(l)>=0){if(l!=='en')location.replace('/'+l+'/'+location.search+location.hash);return}}})()</script>`;
const out = join(import.meta.dirname, 'public');
rmSync(out, { recursive: true, force: true });
const save = (lang, page, content) => { const dir = join(out, path(lang, page)); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), content); };
for (const lang of langs) {
  const p = privacy[lang], h = help[lang], x = extra[lang];
  const date = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang === 'pt' ? 'pt-PT' : lang, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(UPDATED));
  save(lang, 'privacy', html(lang, 'privacy', p.title, p.description, `<h1>${esc(p.title)}</h1><p class="lead">${esc(p.description)}</p><p class="date">${x.updated}: <time datetime="${UPDATED}">${date}</time></p>
${sections([[p.whoTitle, `${p.who} ${p.contact(EMAIL)}`], x.more[0], ...['account', 'activity', 'camera', 'health', 'cycle', 'foods', 'others'].map(k => [p[`${k}Title`], p[k]]), x.more[1], x.more[2], [p.diagnosticsTitle, p.diagnostics], x.more[3], [p.rightsTitle, `${p.rights} ${p.contact(EMAIL)}`], [p.deletionTitle, p.deletion], x.more[4], x.more[5]])}`));
  save(lang, 'support', html(lang, 'support', h.title, h.description, `<h1>${esc(h.title)}</h1><p class="lead">${esc(h.description)}</p>
<p><a class="button" href="mailto:${EMAIL}?subject=${encodeURIComponent(h.subject)}">${x.write}</a></p><p class="date">${esc(EMAIL)}</p>
${sections([[h.q2, h.a2], [h.q1, h.a1], ...x.faq, [p.deletionTitle, p.deletion]])}`));
  save(lang, '', `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${lang === 'en' ? CHOOSE : ''}
${homeHead(lang)}
<link rel="canonical" href="${SITE}${path(lang, '')}">
${langs.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${path(l, '')}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${SITE}/">
<link rel="icon" href="/icon.png">
</head>
<body>
${homeBody(lang, { path, extra, langs, esc })}
</body>
</html>
`);
}
writeFileSync(join(out, 'style.css'), `:root{--bg:#fff;--text:#101216;--soft:#5b626e;--line:#e4e7ec;--button:#101216;--on:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#101114;--text:#f7f9fc;--soft:#a5afbf;--line:#2a2d34;--button:#fff;--on:#101216}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
header,main,footer{max-width:720px;margin:0 auto;padding:0 24px}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:24px;padding-bottom:24px}
header img{display:block;filter:invert(1)}
@media(prefers-color-scheme:dark){header img{filter:none}}
nav{display:flex;flex-wrap:wrap;gap:4px 20px}
nav a{color:var(--soft);text-decoration:none;padding:10px 0}
header nav{align-items:center}.git{display:inline-flex;align-items:center;gap:8px}
@media(max-width:520px){.git span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}}
nav a:hover,nav a[aria-current]{color:var(--text)}
a{color:inherit;text-underline-offset:3px}
a:focus-visible{outline:2px solid currentColor;outline-offset:3px;border-radius:4px}
h1{font-size:clamp(32px,7vw,44px);line-height:1.12;letter-spacing:-.03em;font-weight:600;margin:32px 0 12px;text-wrap:balance}
.lead{font-size:19px;color:var(--soft);margin:0 0 16px}
.date{font-size:15px;color:var(--soft);margin:0 0 24px}
section{border-top:1px solid var(--line);padding:24px 0}
h2{font-size:19px;line-height:1.3;font-weight:600;letter-spacing:-.01em;margin:0 0 8px}
section p{margin:0;color:var(--soft);overflow-wrap:break-word}
section a{color:var(--text)}
.button{display:inline-block;background:var(--button);color:var(--on);text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px;margin:8px 0}
footer{border-top:1px solid var(--line);margin-top:24px;padding-top:16px;padding-bottom:40px;font-size:15px;color:var(--soft)}
`);
cpSync(join(import.meta.dirname, 'src/wordmark.svg'), join(out, 'wordmark.svg'));
cpSync(join(app, 'assets/images/icon.png'), join(out, 'icon.png'));
for (const name of ['img', 'font', 'lib', 'site.css', 'site.js']) cpSync(join(import.meta.dirname, 'src', name), join(out, name), { recursive: true });
// Headers of the account emails, which point to https://bewithin.eu/email-header(-dark).png.
for (const name of ['email-header.png', 'email-header-dark.png']) cpSync(join(app, 'server/emails/assets', name), join(out, name));
console.log(`${langs.length * 3} pages in ${out}`);

// Where to report a security problem (RFC 9116).
mkdirSync(join(out, '.well-known'), { recursive: true });
writeFileSync(join(out, '.well-known/security.txt'), `Contact: mailto:${EMAIL}\nExpires: 2027-12-30T00:00:00.000Z\nPreferred-Languages: en, pt\nCanonical: ${SITE}/.well-known/security.txt\n`);

// Response headers. Pages may only load what this site serves itself, and the few inline scripts are allowed one by one
// by their hash, so the list has to be made again whenever a page changes. Only `vercel.json` can send headers.
const inline = new Set(globSync('**/*.html', { cwd: out }).flatMap(file => [...readFileSync(join(out, file), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)));
const policy = [
  "default-src 'none'", `script-src 'self' ${[...inline].sort().join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');
const settings = join(import.meta.dirname, 'vercel.json'), config = JSON.parse(readFileSync(settings, 'utf8'));
config.headers = [{ source: '/(.*)', headers: Object.entries({
  'Content-Security-Policy': policy,
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
}).map(([key, value]) => ({ key, value })) }];
writeFileSync(settings, `${JSON.stringify(config, null, 2)}\n`);
