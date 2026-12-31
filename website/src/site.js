{
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const lang = document.documentElement.lang, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// Hour of the day → sky, haze and ground. Everything in between is blended.
const HOURS = [
  [5, '#040813', '#0c1a3c', '#2f3b70', '#05070f', 1],
  [6.6, '#101c46', '#4a4f8f', '#f0a47c', '#0b0d1b', .5],
  [7.7, '#1f549f', '#6f9bcf', '#ffd2a4', '#122036', 0],
  [13, '#1558ae', '#4b8fd6', '#c4dff2', '#12303f', 0],
  [17, '#20508f', '#6b8fba', '#ffd08d', '#17283a', 0],
  [19.3, '#1d2654', '#8a4870', '#ff9450', '#140d1c', .08],
  [20.8, '#090e27', '#2a2759', '#a8506b', '#090810', .6],
  [23.1, '#03050d', '#091230', '#1d2f60', '#030409', 1],
].map(([h, top, mid, low, near, stars]) => ({ h, top: rgb(top), mid: rgb(mid), low: rgb(low), near: rgb(near), stars }));
const at = hour => {
  let i = HOURS.findIndex(k => k.h >= hour); if (i < 0) i = HOURS.length - 1; i = Math.max(1, i);
  const a = HOURS[i - 1], b = HOURS[i], t = clamp((hour - a.h) / (b.h - a.h), 0, 1), mix = k => a[k].map((v, n) => lerp(v, b[k][n], t));
  return { top: mix('top'), mid: mix('mid'), low: mix('low'), near: mix('near'), stars: lerp(a.stars, b.stars, t) };
};
// The sun rises behind the phone and sets on the right, so it never crosses the text on the left.
const SUN = [[5, .4, .1], [6.6, .4, .33], [7.7, .635, .6], [13, .74, .87], [17, .82, .62], [19.3, .9, .29], [20.8, .95, .08], [24, 1, 0]];
const sunAt = (hour, tall) => { const i = Math.max(1, SUN.findIndex(k => k[0] >= hour)), a = SUN[i - 1], b = SUN[i], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), Math.min(lerp(a[2], b[2], t), tall ? .5 : 1)]; };

const FRAG = `precision highp float;uniform vec2 R;uniform float T,S;uniform vec3 A,B,C,N;uniform vec2 U;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float ridge(float x,float s){float a=.5,r=0.;x+=s;for(int i=0;i<6;i++){r+=a*(1.-abs(2.*n(vec2(x,s))-1.));x=x*2.07+3.3;a*=.47;}return r;}
void main(){vec2 p=gl_FragCoord.xy/R;float asp=R.x/R.y;vec2 q=vec2(p.x*asp,p.y);
float y=clamp((p.y-.24)/.76,0.,1.);vec3 c=mix(C,B,smoothstep(0.,.3,y));c=mix(c,A,smoothstep(.22,.95,y));
if(p.y>.26){vec2 g=floor(q*150.);float r=h(g);vec2 o=fract(q*150.)-.5;float st=smoothstep(.985,1.,r)*smoothstep(.36,0.,length(o)*(1.6-r*.7))*(.55+.45*sin(T*(1.+r*2.)+r*90.));
float band=fb(vec2(q.x*1.2+q.y*1.6,q.y*2.-q.x)*1.5);c+=S*(st*vec3(.95,.97,1.)*smoothstep(.02,.35,y)+band*band*.13*vec3(.45,.55,1.)*smoothstep(.2,.8,y));}
vec2 su=vec2(U.x*asp,U.y);float d=length(q-su);float up=1.-S*.8;c+=up*(vec3(1.,.86,.66)*exp(-d*5.5)*.55+vec3(1.,.95,.85)*smoothstep(.052,.044,d)*.9);
if(p.y>.3){float cl=fb(vec2(q.x*1.25-T*.012,q.y*3.6+2.));cl=smoothstep(.5,.86,cl)*smoothstep(.12,.45,y)*(1.-.55*smoothstep(.75,1.,y));vec3 lit=mix(mix(C,B,.4),vec3(1.),(1.-S)*.45);c=mix(c,lit,cl*(.62-.45*S));}
if(p.y<.5)for(int i=0;i<5;i++){float k=float(i)/4.;float f=mix(1.1,2.3,k);float b=mix(.36,.13,k);float e=b+ridge(q.x*f+k*4.,11.+k*17.)*mix(.1,.15,k)-.05;float m=smoothstep(0.,1.6/R.y,e-p.y);if(m>0.){
vec3 far=mix(C,B,.55);vec3 l=mix(far,N,.22+.62*k);float tex=fb(vec2(q.x*9.*f,p.y*26.+k*9.));l*=.9+.24*tex;l+=up*(1.-k)*.1*vec3(1.,.8,.6)*smoothstep(.5,0.,abs(p.x-U.x))*(1.-S);
float mist=smoothstep(.13,0.,p.y-(b-.09))*(.55-.3*k)+fb(vec2(q.x*2.-T*.02,p.y*8.+k*5.))*.16*(1.-k);l=mix(l,mix(C,B,.25),clamp(mist,0.,.8));c=mix(c,l,m);}}
c+=(h(gl_FragCoord.xy+fract(T))-.5)*.022;gl_FragColor=vec4(c,1.);}`;

function Sky(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return { draw: k => { canvas.style.background = `linear-gradient(${['top', 'mid', 'low'].map(n => `rgb(${k[n].map(v => v * 255 | 0)})`)})`; }, size() {}, lighter() {} };
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries([...'RTSABCNU'].map(n => [n, gl.getUniformLocation(program, n)]));
  let quality = 1;
  return {
    // Called when frames take too long: fewer pixels, same picture.
    lighter() { if (quality > .5) { quality *= .75; this.size(); } },
    size() { const s = Math.min(1.5, Math.sqrt(2.2e6 / (innerWidth * innerHeight)), devicePixelRatio) * quality; canvas.width = canvas.clientWidth * s; canvas.height = canvas.clientHeight * s; gl.viewport(0, 0, canvas.width, canvas.height); },
    draw(k, hour, time) {
      gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform1f(u.T, time); gl.uniform1f(u.S, k.stars);
      gl.uniform3fv(u.A, k.top); gl.uniform3fv(u.B, k.mid); gl.uniform3fv(u.C, k.low); gl.uniform3fv(u.N, k.near); gl.uniform2f(u.U, ...sunAt(hour, canvas.height > canvas.width)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
// The hill in front: the phone rises behind it and the mascot walks along it.
const hill = (x, w, h) => h * .865 - Math.min(h, w * .8) * (.035 * Math.sin(x / w * 5.2 + .6) + .012 * Math.sin(x / w * 13 + 2));
const noise = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
function Ground(canvas) {
  const c = canvas.getContext('2d'); let w, h, trees;
  return {
    size() {
      const s = Math.min(devicePixelRatio, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * s; canvas.height = h * s; c.setTransform(s, 0, 0, s, 0, 0);
      trees = new Path2D(); const count = Math.round(w / 9);
      for (let i = 0; i < count; i++) {
        const x = (i + noise(i)) * w / count, edge = Math.abs(x / w - .5) * 2, tall = (edge > .52 ? lerp(.02, .15, (edge - .52) / .48) : .008) * h * (.45 + noise(i + 90) * .75), y = hill(x, w, h) + 5, half = tall * .2;
        trees.moveTo(x, y - tall);
        const steps = tall > 26 ? 7 : 3;
        for (const side of [1, -1]) { for (let n = 0; n <= steps; n++) { const j = side > 0 ? n : steps - n, f = (j + 1) / (steps + 1), jag = noise(i * 9 + j * side) * .35; trees.lineTo(x + side * half * f * (1 - jag * .4), y - tall * (1 - f)); trees.lineTo(x + side * half * f * .5, y - tall * (1 - f) - tall * .015); } if (side > 0) trees.lineTo(x, y); }
        trees.closePath();
      }
    },
    draw(k) {
      c.clearRect(0, 0, w, h); const near = `rgb(${k.near.map(v => v * 210 | 0)})`; c.fillStyle = near; c.fill(trees);
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, hill(x, w, h) + noise(x) * 1.6); c.lineTo(w, h); c.fill();
    },
  };
}

function start() {
  gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
  const day = $('.day'), stage = $('.stage'), night = $('.evening'), sky = Sky($('.sky', day)), ground = Ground($('.ground', day)), sky2 = Sky($('.sky', night)), ground2 = Ground($('.ground', night));
  const clock = $('.clock'), walker = $('.walker'), sleeper = $('.sleeper'), articles = $$('article[data-c]'), state = { hour: 5.33, walk: -.12 };
  let dayOn = true, nightOn = false, dirty = true;
  const size = () => {
    for (const s of [sky, ground, sky2, ground2]) s.size(); dirty = true;
    ground2.draw(at(23.1));
  };
  addEventListener('resize', size);
  // On a phone Safari paints the areas behind the clock and its own bar with the colour of whatever is fixed to each edge.
  // Two thin strips carry the colour of the scene there: the sky above, the ground below, and each section after the day.
  const sections = $$('main>section'), plain = new Map(sections.map(s => [s, getComputedStyle(s).backgroundColor])), theme = $('meta[name=theme-color]'), edges = ['up', 'down'].map(side => { const e = document.createElement('i'); e.className = `edge ${side}`; document.body.append(e); return e; });
  night.style.setProperty('--sky', `rgb(${at(23.1).top.map(v => Math.round(v * 255))})`);
  // The colour the sky shader gives at a height, from 0 (bottom) to 1 (top).
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const skyAt = (k, height) => { const y = clamp((height - .24) / .76, 0, 1); return k.low.map((v, i) => lerp(lerp(v, k.mid[i], ease(0, .3, y)), k.top[i], ease(.22, .95, y))); };
  const paint = [], surround = () => {
    if (innerWidth > 860) return;
    const boxes = sections.map(s => s.getBoundingClientRect()), k = at(state.hour), late = at(23.1), sky = c => `rgb(${c.top.map(v => Math.round(v * 255))})`, land = c => `rgb(${c.near.map(v => v * 210 | 0)})`;
    const first = sections[Math.max(0, boxes.findIndex(b => b.bottom > 2))], last = sections[Math.max(0, boxes.findLastIndex(b => b.top < innerHeight - 2))];
    const now = [first === day ? sky(k) : first === night ? sky({ top: skyAt(late, 1 - (6 - boxes[sections.indexOf(night)].top) / night.offsetHeight) }) : plain.get(first), last === day ? land(k) : last === night ? land(late) : plain.get(last), sky(k), land(k)];
    if (now[0] !== paint[0]) { edges[0].style.backgroundColor = document.body.style.backgroundColor = now[0]; theme.content = now[0]; }
    if (now[1] !== paint[1]) edges[1].style.backgroundColor = now[1];
    if (now[2] !== paint[2]) day.style.setProperty('--sky', now[2]);
    if (now[3] !== paint[3]) day.style.setProperty('--land', now[3]);
    paint.splice(0, 4, ...now);
  };
  new IntersectionObserver(e => { dayOn = e[0].isIntersecting; }).observe(day); new IntersectionObserver(e => { nightOn = e[0].isIntersecting; }).observe(night);

  const pose = name => $$('img', walker).forEach(i => i.classList.toggle('on', i.dataset.m === name));
  let lastWalk = state.walk, moving = 0, last = 0, slow = 0;
  gsap.ticker.add((time, delta) => {
    if (dayOn && document.hasFocus()) { slow = delta > 26 ? slow + 1 : Math.max(0, slow - .5); if (slow > 45) { slow = 0; sky.lighter(); sky2.lighter(); } }
    if (dayOn) {
      const w = stage.clientWidth, h = stage.clientHeight, s = walker.offsetWidth, x = w * state.walk;
      walker.style.transform = `translate(${x - s / 2}px,${hill(x, w, h) - s * .93}px)`;
      const moved = Math.abs(state.walk - lastWalk) > .00005; moving = moved ? .25 : Math.max(0, moving - delta / 1000); walker.classList.toggle('walk', moving > 0 && !calm); lastWalk = state.walk;
      pose(moving > 0 ? 'run' : current < 0 ? 'ready' : ['ready', 'jump', 'ready', 'thinking', 'win', 'sleep'][current]);
      const m = Math.round(state.hour * 60); clock.textContent = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    }
    // The sky drifts slowly: 30 frames a second are enough.
    if (time - last > .031) surround();
    if ((dayOn || nightOn || dirty) && time - last > .031) { last = time; const t = calm ? 0 : time; if (dayOn || dirty) { const k = at(state.hour); sky.draw(k, state.hour, t); ground.draw(k); } if (nightOn || dirty) sky2.draw(at(23.1), 23.1, t); dirty = false; }
  });
  let current = -1;
  const show = i => {
    if (i === current) return; current = i;
    articles.forEach((a, n) => { const on = n === i; if (on && !a.classList.contains('on') && !calm) $$('[data-n]', a).forEach(count); a.classList.toggle('on', on); });
  };
  const count = el => { const v = { n: 0 }; gsap.to(v, { n: +el.dataset.n, duration: 1.2, ease: 'power3.out', onUpdate: () => { el.textContent = Math.round(v.n).toLocaleString(lang); } }); };

  const small = matchMedia('(max-width: 860px)').matches, phone = $('.phone'), device = $('.device'), screens = $$('.screens img'), hours = [6.6, 7.667, 13.167, 17, 19.333];
  // Offsets that put the top of the phone right below the text, whatever the language and screen.
  // Read from the layout, which the animations do not move, and again whenever a size changes: the page can start before its
  // styles have loaded or, inside other apps, before its window has its final height. The phone ended up below the screen.
  const bottom = el => { let y = el.offsetHeight; for (let n = el; n && n !== stage; n = n.offsetParent) y += n.offsetTop; return y; };
  const below = (els, gap) => Math.max(...els.map(bottom)) + gap - (stage.clientHeight - phone.offsetHeight) / 2;
  const place = { first: 0, stay: 0, up: 0, away: 0 }, mix = gsap.utils.interpolate;
  const put = () => gsap.set(phone, { y: mix(mix(place.first, place.stay, place.up), innerHeight * 1.1, place.away) });
  const measure = () => { place.first = below([$('.hero .soon')], 34); place.stay = small ? Math.max(below($$('.say', stage), 22), stage.clientHeight * .4 - phone.offsetHeight / 2) : 0; put(); };
  measure(); gsap.set(device, { rotateX: 14 });
  const parts = [stage, $('.hero'), phone], sizes = () => parts.map(e => `${e.offsetWidth}x${e.offsetHeight}`).join(); let seen = sizes(), settled;
  const observer = new ResizeObserver(() => { const now = sizes(); if (now === seen) return; seen = now; size(); measure(); clearTimeout(settled); settled = setTimeout(() => ScrollTrigger.refresh(), 200); });
  parts.forEach(e => observer.observe(e)); document.fonts?.ready.then(measure); addEventListener('load', measure);
  // The mascot is white like the screens, so it passes behind the phone and only stops beside it.
  const stops = [.2, .32, .68, .73, .77];
  const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: day, start: 'top top', end: 'bottom bottom', scrub: calm ? true : .7 },
    onUpdate() { const t = this.time(); show(t < .75 ? -1 : t > 5.8 ? 5 : clamp(Math.floor(t - .75 + .1), 0, 4)); clock.classList.toggle('w', t > .98 && t < 1.95); } });
  tl.to('.hero', { autoAlpha: 0, y: -90, duration: .26 }, .04)
    .to(place, { up: 1, duration: .8, ease: 'power2.out', onUpdate: put }, .15).to(device, { rotateX: 0, duration: .8 }, .15);
  hours.forEach((hour, i) => {
    const t = i + .7, a = articles[i], say = $('.say', a), widget = $('.widget', a), from = i ? hours[i - 1] : 5.33;
    tl.fromTo(state, { hour: from }, { hour, duration: .5, ease: 'power1.inOut', immediateRender: false }, t - .2).to(state, { walk: stops[i], duration: .5, ease: 'power1.inOut' }, t - .2)
      .to(screens[i + 1], { clipPath: 'circle(120% at 50% 24%)', duration: .34, ease: 'power2.in' }, t)
      .to(device, { rotateY: small ? 0 : i % 2 ? 13 : -13, rotateZ: small ? 0 : i % 2 ? -1.5 : 1.5, duration: .5, ease: 'power2.inOut' }, t - .1)
      .set(a, { visibility: 'visible' }, t).fromTo(say, { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: .24, ease: 'power2.out' }, t + .04)
      .fromTo(widget, { autoAlpha: 0, x: small ? 0 : -150, y: small ? 80 : 40, rotateY: -35, scale: .75 }, { autoAlpha: 1, x: 0, y: 0, rotateY: 0, scale: 1, duration: .3, ease: 'power3.out' }, t + .08)
      .to([say, widget], { autoAlpha: 0, y: -60, duration: .16, ease: 'power1.in' }, t + .82);
  });
  tl.to(state, { hour: 20.8, walk: .8, duration: .6 }, 5.55).to(device, { rotateY: 0, rotateZ: 0, duration: .4 }, 5.55).to(place, { away: 1, duration: .5, ease: 'power1.in', onUpdate: put }, 5.65).to({}, { duration: .1 }, 6.15);

  if (!calm && matchMedia('(hover: hover)').matches) {
    const rx = gsap.quickTo(phone, 'rotationX', { duration: .8 }), ry = gsap.quickTo(phone, 'rotationY', { duration: .8 });
    addEventListener('pointermove', e => { rx((.5 - e.clientY / innerHeight) * 5); ry((e.clientX / innerWidth - .5) * 8); device.style.setProperty('--g', (e.clientX / innerWidth - .5) * 2); }, { passive: true });
  }

  // The run: the line, the runner and the numbers share one progress.
  const line = $('.line'), ghost = $('.ghost'), length = line.getTotalLength(), runner = $('.runner'), svg = $('.track>svg'), track = $('.track'), out = Object.fromEntries($$('[data-run]').map(e => [e.dataset.run, e])), run = { p: 0 };
  gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
  let side = 1;
  const drawRun = () => {
    const at = line.getPointAtLength(length * run.p), ahead = line.getPointAtLength(length * Math.min(1, run.p + .01)), m = svg.getScreenCTM(), box = track.getBoundingClientRect(), s = runner.offsetWidth;
    if (Math.abs(ahead.x - at.x) > .25) side = ahead.x < at.x ? -1 : 1;
    line.style.strokeDashoffset = length * (1 - run.p); runner.style.transform = `translate(${at.x * m.a + m.e - box.left - s / 2}px,${at.y * m.d + m.f - box.top - s * .88}px) scaleX(${side})`;
    out.km.textContent = (8.6 * run.p).toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); const secs = Math.round(2640 * run.p); out.time.textContent = `${secs / 60 | 0}:${String(secs % 60).padStart(2, '0')}`; out.climb.textContent = Math.round(40 * run.p);
  };
  gsap.to(run, { p: 1, ease: 'none', onUpdate: drawRun, scrollTrigger: { trigger: '.run', start: 'top 35%', end: 'bottom bottom', scrub: calm ? true : .5, onRefresh: drawRun } });

  // The Recovery screen comes apart in the air, turns back, and leaves the code with its four readings beside it.
  const pin = $('.pin'), stack = $('.stack'), tilt = $('.tilt'), told = $('.told');
  const centre = (el, root) => { let x = el.offsetWidth / 2, y = el.offsetHeight / 2; for (let n = el; n && n !== root; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return [x, y]; };
  const H = () => pin.clientHeight, W = () => pin.clientWidth, middle = () => (H() - tilt.offsetHeight) / 2;
  const settle = () => small ? told.offsetTop + told.offsetHeight + 26 - middle() : 0;
  const dock = card => {
    const el = $(`[data-card=${card}]`), slot = $(`[data-slot=${card}]`), [x, y] = centre(el, pin), [sx, sy] = centre(slot, pin);
    // The list is centred with `translate`, which offsetTop does not see.
    return small ? { x: 0, y: 0, scale: .7, autoAlpha: 0 } : { x: sx - x, y: sy - slot.closest('.sum').offsetHeight / 2 - y, scale: slot.offsetWidth / el.offsetWidth };
  };
  const cards = ['hrv', 'rhr', 'asleep', 'breath'], rows = $$('.sum li'), hits = $$('.hit');
  gsap.set('.fog', { z: 3 }); gsap.set('.shot', { z: 9 }); gsap.set('.piece', { z: 6 });
  const inside = gsap.timeline({ defaults: { ease: 'power2.inOut', duration: 1 }, scrollTrigger: calm ? undefined : { trigger: '.open', start: 'top top', end: 'bottom bottom', scrub: .6, invalidateOnRefresh: true } });
  inside.fromTo(tilt, { y: () => H() * (small ? .44 : .5) - middle() }, { y: () => H() * .22, duration: .35, ease: 'power1.in' }, 0)
    .to('.pin>h2', { autoAlpha: 0, y: -120, duration: .4, ease: 'power1.in' }, 0)
    .to(tilt, { rotationX: 54, scale: small ? .7 : .86, x: () => small ? 0 : W() * .13, y: () => H() * (small ? .1 : .09), duration: 1.2 }, .35).to(stack, { rotation: -34, duration: 1.2 }, .35)
    .to('.shot', { autoAlpha: 0, duration: .3, ease: 'none' }, .8)
    .to('.fog', { z: () => tilt.offsetWidth * .38 }, 1.1).to('.advice', { z: () => tilt.offsetWidth * .76 }, .9)
    .to(cards.map(c => `[data-card=${c}]`), { z: () => tilt.offsetWidth * .76, stagger: .05 }, .9).to('.ring', { z: () => tilt.offsetWidth * 1.02 }, .95)
    .fromTo(told, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .6, ease: 'power2.out' }, small ? 3.5 : 1.2)
    .to(tilt, { rotationX: 0, scale: 1, x: 0, y: settle, duration: 1.2 }, 2.7).to(stack, { rotation: 0, duration: 1.2 }, 2.7)
    .to(['.fog', '.advice'], { z: () => tilt.offsetWidth * 1.7, autoAlpha: 0, duration: .8, ease: 'power1.in' }, 2.6)
    .to('.ring', small ? { z: () => tilt.offsetWidth, autoAlpha: 0, duration: .8 } : { z: 2, y: () => -tilt.offsetHeight * .085, scale: .78, duration: 1.2 }, 2.7);
  cards.forEach((c, i) => {
    inside.to(`[data-card=${c}]`, { z: 2, x: () => dock(c).x, y: () => dock(c).y, scale: () => dock(c).scale, ...(small ? { autoAlpha: 0 } : {}), duration: 1.15 }, 2.75 + i * .08);
    const n = $('b span', rows[i]), full = +n.textContent, k = { n: 0 };
    inside.fromTo(hits[i], { '--g': 0 }, { '--g': 1, duration: .35, ease: 'none' }, 4 + i * .3).fromTo($('p', rows[i]), { autoAlpha: 0, x: small ? 0 : 30 }, { autoAlpha: 1, x: 0, duration: .35, ease: 'power2.out' }, 4 + i * .3)
      .fromTo(k, { n: 0 }, { n: full, duration: .35, ease: 'none', onUpdate: () => { n.textContent = Math.round(k.n); } }, 4 + i * .3);
  });
  inside.to({}, { duration: .5 });
  if (calm) { inside.pause().progress(1); gsap.set('.pin>h2', { autoAlpha: 1, y: 0, position: 'static', padding: '90px 20px 0' }); }

  const rise = (q, props = {}) => $$(q).forEach(el => gsap.from(el, { y: 70, autoAlpha: 0, duration: 1, ease: 'power3.out', ...props, scrollTrigger: { trigger: el, start: 'top 86%' } }));
  if (!calm) {
    rise('.more>h2'); rise('.wall article', { scale: .95 }); rise('.eu>div:last-child'); rise('.faq h2'); rise('details', { y: 30 });
    // The days of the cycle light up one by one until today.
    const wheel = $('.wheel'), lines = $$('line', wheel), marker = $('.today', wheel), number = $('b', wheel), phaseName = $('em', wheel), phases = phaseName.dataset.phases.split('|'), today = +number.textContent, cyc = { day: 1 };
    const drawWheel = () => { const d = Math.round(cyc.day); lines.forEach((l, i) => l.classList.toggle('past', i < d)); marker.style.transform = `rotate(${(cyc.day - .5) * 360 / lines.length}deg)`; number.textContent = d; phaseName.textContent = phases[d <= 5 ? 0 : 1]; };
    gsap.fromTo(cyc, { day: 1 }, { day: today, ease: 'none', onUpdate: drawWheel, scrollTrigger: { trigger: wheel, start: 'top 75%', end: 'center 50%', scrub: .5 } }); drawWheel();
    gsap.from(lines, { attr: { 'stroke-width': 0 }, duration: .5, stagger: .025, ease: 'back.out(3)', scrollTrigger: { trigger: wheel, start: 'top 85%' } });
    gsap.from('.sets div', { x: 80, autoAlpha: 0, stagger: .18, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: '.sets', start: 'top 80%' } });
    gsap.from('.sets i', { scale: 0, stagger: .3, delay: .7, duration: .6, ease: 'back.out(3)', scrollTrigger: { trigger: '.sets', start: 'top 80%' } });
    gsap.fromTo('.water', { '--level': '104%' }, { '--level': '42%', duration: 2.2, ease: 'power2.out', scrollTrigger: { trigger: '.water', start: 'top 65%', onEnter: () => count($('.ml [data-n]')) } });
    $$('.out li span').forEach(el => gsap.fromTo(el, { '--x': 0 }, { '--x': 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 68%', end: 'top 38%', scrub: .4 } }));
    gsap.fromTo('.stars', { '--spin': '-120deg' }, { '--spin': '60deg', ease: 'none', scrollTrigger: { trigger: '.eu', start: 'top bottom', end: 'bottom top', scrub: 1 } });
    gsap.from('.stars svg', { scale: 0, rotation: 200, transformOrigin: '50% 50%', stagger: .06, duration: .9, ease: 'back.out(2)', scrollTrigger: { trigger: '.eu', start: 'top 60%' } });
    // Plays on its own once the footer is in view. Tied to the scroll, it could stop halfway when the page height changed.
    const logo = gsap.from('.giant', { yPercent: 60, autoAlpha: 0, duration: 1.1, ease: 'power3.out', paused: true });
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); logo.play(); } }, { threshold: .35 }).observe($('footer'));
    gsap.from('.hero>*', { y: 40, autoAlpha: 0, duration: 1.1, stagger: .12, ease: 'power3.out', clearProps: 'all' });
  }
  let nap; sleeper.addEventListener('click', () => { clearTimeout(nap); const wake = name => $$('img', sleeper).forEach(i => i.classList.toggle('on', i.dataset.m === name)); sleeper.classList.add('up'); wake('jump'); nap = setTimeout(() => { sleeper.classList.remove('up'); wake('sleep'); }, 1300); });
  size(); drawRun(); addEventListener('load', () => { size(); ScrollTrigger.refresh(); });
  // Opening a question changes the page height, so everything below it is measured again.
  $$('details').forEach(d => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
}
// Safari can run this before the styles have loaded, and everything would be measured on a page without them.
const styles = $('link[href="/site.css"]');
if (!window.gsap || !window.ScrollTrigger) document.documentElement.classList.remove('js');
else if (!styles || styles.sheet) start(); else styles.addEventListener('load', start, { once: true });
}
