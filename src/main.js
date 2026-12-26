import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { days, peso, raisedNow, sum } from './data.js';
import { hush, paint, setupDonate } from './donate.js';
import { river } from './sound.js';
import { Water } from './water.js';

gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = matchMedia('(min-width: 900px)');
root.dataset.ready = '1';

// Scrolling: a little weight on the wheel. Touch stays native, and Lenis turns itself off for reduced motion.
const lenis = new Lenis({ lerp: 0.13, anchors: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

paint();
setupDonate(lenis);

// Thirty tides
{
  const H = 280, u = 1312 / 30;
  const hump = (i, h) => `M${i * u},${H} C${(i + 0.28) * u},${H} ${(i + 0.3) * u},${H - h} ${(i + 0.5) * u},${H - h} C${(i + 0.7) * u},${H - h} ${(i + 0.72) * u},${H} ${(i + 1) * u},${H}`;
  $('.chart svg').innerHTML =
    days.map((d, i) => `<path class="hump${i === 15 ? ' peak' : ''}" d="${hump(i, d * 4)}Z"/>`).join('') +
    Array.from({ length: 12 }, (_, i) => `<path class="due" d="${hump(i + 18, 112)}"/>`).join('') +
    `<path class="shore" d="M0,${H + 1}H1312"/>`;
}

// Water on the page
const heroWater = new Water($('.hero .surface'), { height: 5, floats: [{ el: $('.hero .boat') }] });
const cardWater = new Water($('.mark .surface'), { height: 2.5, period: 90, floats: [{ el: $('.mark .float') }] });

const entered = welcome();

if (!calm) {
  // The surface answers the pointer, and rocks with the speed of the scroll.
  const touchWater = (water, area) => {
    let lastY = 0;
    area.addEventListener('pointermove', (e) => {
      const r = water.svg.getBoundingClientRect(), dy = e.clientY - lastY;
      lastY = e.clientY;
      if (Math.abs(e.clientY - r.top - 40) < 46) water.splash((e.clientX - r.left) / r.width, gsap.utils.clamp(-2, 2, dy * 0.08));
    }, { passive: true });
  };
  touchWater(heroWater, $('.hero'));
  touchWater(cardWater, $('.mark'));
  lenis.on('scroll', ({ velocity }) => {
    const push = gsap.utils.clamp(-0.9, 0.9, velocity * 0.022);
    if (Math.abs(push) < 0.02) return;
    heroWater.stir(push);
    cardWater.stir(push * 0.5);
  });

  entered.then(opening);
  tides();
  settle();
  gifts();
  // The last photograph drifts a little inside its frame.
  gsap.fromTo('.after img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.after', scrub: true } });
}
story();

// The notice that this is a mockup, shown once per visit. The tide waits until it is closed.
function welcome() {
  const seen = 'second-tide-notice', box = $('.welcome');
  try {
    if (sessionStorage.getItem(seen)) return Promise.resolve();
  } catch { /* storage is blocked, so the notice shows every time */ }
  return new Promise((done) => {
    const water = new Water($('.surface', box), { height: 4, period: 150 });
    hush(lenis, true);
    box.showModal();
    setTimeout(() => water.splash(0.3, 7), 350);
    $('[data-enter]').addEventListener('click', () => {
      box.classList.add('leaving');
      setTimeout(() => box.close(), calm ? 0 : 340);
    });
    box.addEventListener('close', () => {
      try {
        sessionStorage.setItem(seen, '1');
      } catch { /* nothing to remember it with */ }
      box.classList.remove('leaving');
      hush(lenis, false);
      done();
    }, { once: true });
  });
}

// 1. The water comes in once, from low water with a grey boat to today's level.
async function opening() {
  if (!root.classList.contains('intro')) return;
  const boats = $$('.hero .boat img');
  await Promise.race([Promise.all([document.fonts.ready, ...boats.map((i) => i.decode().catch(() => {}))]), new Promise((r) => setTimeout(r, 900))]);
  root.classList.remove('intro');
  const tide = $('.tide');
  const from = $('.stage').clientHeight - tide.offsetTop + 60;
  const count = { n: 0 }, figure = $('.hero [data-total]');
  const base = { duration: 1.8, ease: 'power3.out' };
  heroWater.stir(4);
  gsap.timeline()
    .from([tide, '.under', '.percent'], { y: from, ...base, clearProps: 'transform' }, 0)
    .from('.stage .fill', { scaleY: 0, ...base, clearProps: 'transform' }, 0)
    .to(count, { n: sum(raisedNow), ...base, onUpdate: () => (figure.textContent = peso(count.n)) }, 0)
    .fromTo('.boat-now', { clipPath: 'inset(100% 0 0)' }, { clipPath: 'inset(0% 0 0)', duration: 1.2, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.6)
    .add(() => heroWater.splash(0.6, 5), 1.15);
}

// 2. The days come in one after another, up to today.
function tides() {
  gsap.timeline({ scrollTrigger: { trigger: '.chart', start: 'top 78%', once: true } })
    .from('.chart .hump', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.9, stagger: 0.055, ease: 'back.out(1.5)' })
    .from('.mark-peak', { autoAlpha: 0, duration: 0.5 }, 1.1)
    .from('.mark-today', { autoAlpha: 0, duration: 0.5 }, 1.35)
    .from('.chart .due', { autoAlpha: 0, duration: 0.4, stagger: 0.04 }, 1.3);
}

// 3. A boat follows the tide line, and each photograph comes up as it passes.
function story() {
  const section = $('.story'), marker = $('.marker'), hull = $('.marker svg');
  const sound = $('[data-sound]');
  let on = false;
  sound.addEventListener('click', async () => {
    try {
      await river(!on);
      on = !on;
      sound.setAttribute('aria-pressed', on);
      sound.textContent = on ? 'River sound is on' : 'Play river sound';
    } catch {
      sound.textContent = 'Sound is not available here';
      sound.disabled = true;
    }
  });
  document.addEventListener('visibilitychange', () => on && river(!document.hidden));
  if (calm) return;

  const items = $$('.morning li');
  const reveals = items.map((li) => gsap.timeline({ paused: true })
    .fromTo($('.shot', li), { clipPath: 'inset(100% 0 0)', y: 46 }, { clipPath: 'inset(0% 0 0)', y: 0, duration: 1.1, ease: 'power3.out' })
    .fromTo($('img', li), { scale: 1.25 }, { scale: 1, duration: 1.4, ease: 'power3.out' }, 0)
    .fromTo($('p', li), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.45));

  let points, stops, held = false, at = 0;
  const place = (t) => {
    const p = t * (points.length - 1), i = Math.min(points.length - 2, Math.floor(p)), f = p - i, a = points[i], b = points[i + 1];
    gsap.set(marker, { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
    hull.style.transform = wide.matches ? `rotate(${((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) * 0.6}deg)` : '';
    let last = 0;
    stops.forEach((s, n) => {
      if (t < s) return;
      last = n;
      if (n) reveals[n].play();
    });
    marker.setAttribute('aria-valuenow', last + 1);
    marker.setAttribute('aria-valuetext', $('p', items[last]).textContent.replace(/(\d:\d\d)/, '$1, '));
  };
  const state = { t: 0 };
  const follow = gsap.quickTo(state, 't', { duration: 0.5, ease: 'power2.out', onUpdate: () => place(state.t) });

  function measure() {
    const svg = $(wide.matches ? '.line-wide' : '.line-tall'), path = $('.tideline', svg), box = svg.viewBox.baseVal;
    const sx = svg.clientWidth / box.width, sy = svg.clientHeight / box.height, top = section.clientHeight - svg.clientHeight;
    const len = path.getTotalLength();
    points = Array.from({ length: 241 }, (_, i) => {
      const p = path.getPointAtLength((len * i) / 240);
      return { x: p.x * sx, y: p.y * sy + top };
    });
    const list = $('.morning');
    stops = items.map((li, i) => {
      if (!i) return 0;
      const x = list.offsetLeft + li.offsetLeft + li.offsetWidth * 0.35, y = li.offsetTop + li.offsetHeight * 0.2;
      return Math.min(wide.matches ? 0.94 : 0.97, when(wide.matches ? 'x' : 'y', x, y) + (wide.matches && i === 5 ? 0.07 : 0));
    });
    place(state.t);
  }
  // On wide screens the boat stops short of the edge, so it can always be picked up again.
  const reach = (t) => (wide.matches ? Math.min(t, 0.955) : t);
  // How far along the line a given x or y falls
  const when = (axis, x, y) => {
    const v = axis === 'x' ? x : y, i = points.findIndex((p) => p[axis] >= v);
    return i < 0 ? 1 : i / (points.length - 1);
  };

  marker.hidden = false;
  measure();
  const trigger = ScrollTrigger.create({
    trigger: section,
    // On wide screens the ride lasts exactly as long as the boat is on screen.
    start: () => (wide.matches ? `top ${innerHeight * 0.9 - points[0].y}px` : 'top bottom'),
    end: () => (wide.matches ? `top ${innerHeight * 0.06 - points.at(-1).y}px` : 'bottom top'),
    onRefresh: measure,
    onUpdate(self) {
      if (held) return;
      at = wide.matches ? reach(self.progress) : when('y', 0, innerHeight * 0.68 - section.getBoundingClientRect().top);
      follow(at);
    },
  });
  ScrollTrigger.create({ trigger: section, start: 'top bottom', end: 'bottom top', onToggle: (self) => { if (!self.isActive) held = false; } });

  ScrollTrigger.create({ trigger: items[0], start: 'top 80%', once: true, onEnter: () => reveals[0].play() });

  const controls = () => {
    if (wide.matches) Object.entries({ role: 'slider', tabindex: 0, 'aria-label': 'Follow the morning', 'aria-valuemin': 1, 'aria-valuemax': 6 }).forEach(([k, v]) => marker.setAttribute(k, v));
    else ['role', 'tabindex'].forEach((k) => marker.removeAttribute(k));
    marker.ariaHidden = wide.matches ? null : 'true';
    held = false;
    trigger.refresh();
  };
  controls();
  wide.addEventListener('change', controls);

  marker.addEventListener('pointerdown', (e) => {
    marker.setPointerCapture(e.pointerId);
    held = true;
  });
  marker.addEventListener('pointermove', (e) => {
    if (!marker.hasPointerCapture(e.pointerId)) return;
    at = reach(when('x', e.clientX - section.getBoundingClientRect().left, 0));
    follow(at);
  });
  marker.addEventListener('keydown', (e) => {
    const now = Number(marker.getAttribute('aria-valuenow')) - 1;
    const next = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: 0, End: 5 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    held = true;
    at = stops[gsap.utils.clamp(0, 5, next)] + 0.005;
    follow(at);
  });
}

// 4. The parts sink into place, lightest first, and are drawn as they land.
function settle() {
  const lengths = { hull: 1018, engine: 327, net: 235, fuel: 234 };
  $$('.layer').forEach((layer, i) => {
    const art = $$('.art svg', layer), heavy = 0.7 + i * 0.18;
    const tl = gsap.timeline({ scrollTrigger: { trigger: layer, start: 'top 82%', once: true } });
    tl.from([$('h3', layer), $('.price', layer)], { y: () => -layer.clientHeight * 0.9, duration: heavy, stagger: 0.07, ease: 'power3.out', clearProps: 'transform' })
      .from($$('.sub', layer), { autoAlpha: 0, duration: 0.5 }, heavy * 0.6)
      .fromTo($('.fill', layer), { scaleY: 0 }, { scaleY: 1, duration: 1.1, ease: 'power3.inOut', clearProps: 'transform' }, 0.25);
    art.forEach((svg, n) => {
      const use = $('use', svg), name = use.getAttribute('href').split('#')[1];
      const dash = Math.ceil((lengths[name] * svg.clientWidth) / svg.viewBox.baseVal.width) + 12 || 1100;
      tl.fromTo(use, { strokeDasharray: dash, strokeDashoffset: dash }, { strokeDashoffset: 0, duration: 1 + i * 0.45, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, 0.3 + n * 0.2);
    });
  });
}

// 5. The gifts come up to their own heights, like water in four glasses.
function gifts() {
  gsap.from('.card', {
    clipPath: 'inset(100% 0 0)', duration: 0.9, stagger: 0.09, ease: 'power3.out', clearProps: 'clipPath',
    scrollTrigger: { trigger: '.cards', start: 'top 80%', once: true },
  });
}

// The donate bar on phones, once the first button has scrolled away
const bar = $('[data-bar]');
new IntersectionObserver(([e]) => {
  const on = !e.isIntersecting && e.boundingClientRect.top < 0;
  bar.classList.toggle('on', on);
  bar.inert = !on;
}).observe($('.ask-row'));

document.fonts.ready.then(() => ScrollTrigger.refresh());
