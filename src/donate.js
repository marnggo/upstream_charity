import gsap from 'gsap';
import { Water } from './water.js';
import { allocate, checkAmount, checkEmail, gifts, goal, left, parts, peso, raisedNow, sum } from './data.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 900px)');

const dialog = $('.river'), hold = $('.hold'), form = $('[data-flow]'), flood = $('.flood');
const boat = $('[data-boat]');
const sceneWater = new Water($('.scene .surface'), { floats: [{ el: $('.scene .boat') }] });
const floodWater = new Water($('.flood .surface'), { height: 9, period: 260 });

let raised = [...raisedNow];
let shown = sum(raised);
let view = 'amount', own = '', given = false, timer, opening, shareFile;

const pick = () => form.elements.pick.value;
const gift = () => {
  const g = gifts[pick()];
  return { ...g, amount: Math.min(pick() === 'own' ? checkAmount(own, raised).amount ?? 0 : g.amount, goal - sum(raised)) };
};
const partNoun = (i) => (i === 3 ? 'The fuel' : parts[i].name);
const fill = (key, text) => $$(`[data-r=${key}]`).forEach((el) => (el.textContent = text));

// Puts the current total everywhere it appears: figures, water level, gauges and share cards.
export function paint(animate) {
  const total = sum(raised), root = document.documentElement;
  root.style.setProperty('--p', total / goal);
  const percent = `${Math.floor((total / goal) * 100)}%`;
  $('[data-percent]').textContent = percent;
  $('[data-gauge]').setAttribute('aria-label', `${percent} of the goal raised`);
  $$('[data-part]').forEach((el) => el.style.setProperty('--f', raised[el.dataset.part] / parts[el.dataset.part].cost));
  $$('[data-left]').forEach((el) => {
    const l = left(raised, el.dataset.left);
    el.textContent = l ? `${peso(l)} to go` : 'Ready soon';
  });
  const set = (n) => $$('[data-total]').forEach((el) => (el.textContent = peso(n)));
  const from = shown;
  shown = total;
  if (!animate || calm.matches) return set(total);
  const count = { n: from };
  gsap.to(count, { n: total, duration: 1.3, ease: 'power2.out', onUpdate: () => set(count.n) });
}

function note() {
  const g = gifts[pick()], isOwn = pick() === 'own';
  if (!isOwn) {
    const l = left(raised, g.part);
    $('[data-note]').textContent = l ? `${g.note} ${peso(l)} from ready.` : `${parts[g.part].name} are ready, so this goes to the next part.`;
  } else $('[data-note]').textContent = 'You choose the amount on the next screen.';
  $('[data-continue]').textContent = isOwn ? 'Continue' : `Continue with ${peso(g.amount)}`;
}

function ownNote() {
  const box = $('[data-view=own]'), hint = $('#own-note'), { amount } = checkAmount(own, raised);
  box.classList.remove('bad');
  $('#own').removeAttribute('aria-invalid');
  const l = left(raised, 1);
  hint.textContent = !amount || !l ? 'This goes to the engine, the next part to finish.'
    : amount >= l ? 'This finishes the engine, and anything over goes to the parts after it.'
    : `This goes to the engine and leaves ${peso(l - amount)} to find.`;
}

function fault(section, input, message) {
  $(`[data-view=${section}]`).classList.add('bad');
  input.setAttribute('aria-invalid', 'true');
  $(`#${input.id}-note`).textContent = message;
  input.focus();
}

const steps = { amount: 1, own: 1, details: 2, check: 3 };
const before = { own: 'amount', details: () => (pick() === 'own' ? 'own' : 'amount'), check: 'details', share: () => (given ? 'thanks' : null) };
const previous = () => (typeof before[view] === 'function' ? before[view]() : before[view]);

function go(next, focus = true) {
  view = next;
  $$('[data-view]').forEach((el) => (el.hidden = el.dataset.view !== next));
  hold.dataset.at = next;
  $('[data-step]').textContent = steps[next] ? `Step ${steps[next]} of 3` : '';
  $('[data-back]').style.visibility = previous() ? 'visible' : 'hidden';
  if (next === 'amount') note();
  if (next === 'own') ownNote();
  if (next === 'check' || next === 'failed') {
    const g = gift();
    fill('gift', peso(g.amount));
    fill('buys', g.buys);
    fill('goes', parts[g.part].name);
    fill('email', form.elements.email.value.trim());
    fill('send', `Donate ${peso(g.amount)}`);
    fill('retry', `Try ${peso(g.amount)} again`);
    fill('failed', `Your ${g.noun} didn't reach the boat`);
  }
  if (next === 'share') loadCard();
  dialog.scrollTop = 0;
  sceneWater.stir(1.6);
  if (!focus) return;
  const section = $(`[data-view=${next}]`);
  (next === 'own' ? $('#own') : $('h2', section)).focus({ preventScroll: true });
  if (!calm.matches && !opening) gsap.from(section.children, { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out', clearProps: 'all' });
}

function send() {
  const g = gift();
  fill('sending', `Your ${g.noun} ${/s$/.test(g.noun) ? 'are' : 'is'} on ${/s$/.test(g.noun) ? 'their' : 'its'} way`);
  go('sending');
  // Nothing is sent anywhere: this page has no server and takes no money.
  timer = setTimeout(() => {
    if (!navigator.onLine) return go('failed');
    const was = sum(raised), had = left(raised, g.part);
    raised = allocate(raised, g.part, g.amount);
    given = true;
    const l = left(raised, g.part), full = sum(raised) === goal;
    const state = left(raised, 1) === 0 ? 'eng' : raised[2] > raisedNow[2] ? 'gave' : 'now';
    boat.srcset = `img/boat-${state}-800.webp 800w, img/boat-${state}-1600.webp 1600w`;
    fill('thanks', 'You raised the water');
    const result = $('[data-r=result]');
    result.innerHTML = '<span class="phone">of ₱850,000. </span>';
    result.append(full ? 'That was the last of it, and the second boat can now be built.'
      : `It was ${peso(was)} before your ${g.noun} went on board. ${had && l ? `${partNoun(g.part)} now ${g.part === 3 ? 'needs' : 'has'} ${peso(l)}${g.part === 3 ? ' more.' : ' to go.'}` : had ? `${partNoun(g.part)} ${g.part === 2 ? 'are' : 'is'} now ready.` : ''}`);
    $('[data-r=lines]').replaceChildren(...parts.map((p, i) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = p.name;
      dd.textContent = left(raised, i) ? `${peso(left(raised, i))} to go` : 'Paid for';
      row.append(dt, dd);
      return row;
    }));
    $('[data-caption]').textContent = `raised of ₱850,000, including your ${peso(g.amount)}`;
    go('thanks');
    paint(true);
    if (!calm.matches) sceneWater.splash(0.45, 9);
  }, 2200);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (view === 'amount') return go(pick() === 'own' ? 'own' : 'details');
  if (view === 'own') {
    const { error } = checkAmount(own, raised);
    return error ? fault('own', $('#own'), error) : go('details');
  }
  if (view === 'details') {
    const { error } = checkEmail(form.elements.email.value);
    return error ? fault('details', $('#email'), error) : go('check');
  }
  if (view === 'check' || view === 'failed') send();
});

form.addEventListener('change', (e) => {
  if (e.target.name !== 'pick') return;
  note();
  if (!calm.matches) sceneWater.splash(0.3 + Math.random() * 0.4, 4);
});
$('#own').addEventListener('input', (e) => {
  own = e.target.value;
  ownNote();
});
$('#email').addEventListener('input', () => {
  $('[data-view=details]').classList.remove('bad');
  $('#email').removeAttribute('aria-invalid');
  $('#email-note').textContent = 'Only for your receipt.';
});

$('[data-back]').addEventListener('click', () => go(previous()));
$$('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
$$('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));

// Sharing
async function loadCard() {
  if (shareFile) return;
  try {
    const blob = await (await fetch('img/share-hull.jpg')).blob();
    shareFile = new File([blob], 'second-tide-hull.jpg', { type: 'image/jpeg' });
  } catch { /* the link still works without the picture */ }
}
const link = () => location.origin + location.pathname;
const say = (text) => ($('[data-share-note]').textContent = text);
async function copy() {
  try {
    await navigator.clipboard.writeText(link());
    say('The link is copied, ready to paste.');
  } catch {
    say(`Your browser blocked copying. The link is ${link()}`);
  }
}
$('[data-share=copy]').addEventListener('click', copy);
$('[data-share=send]').addEventListener('click', async () => {
  if (!navigator.share) return copy();
  const card = { title: 'Second Tide', text: 'The hull of the second boat is paid for. This is a concept project.', url: link() };
  if (shareFile && navigator.canShare?.({ files: [shareFile] })) card.files = [shareFile];
  try {
    await navigator.share(card);
  } catch (e) {
    if (e.name !== 'AbortError') copy();
  }
});

// Holds the page still behind a dialog, keeping the space its scrollbar took.
export function hush(lenis, on) {
  document.body.style.paddingRight = on ? `${innerWidth - document.documentElement.clientWidth}px` : '';
  if (on) lenis.stop();
  else lenis.start();
}

// Opening: the gift drops off its card, the river comes up over the page, then settles to its level.
export function setupDonate(lenis) {
  function open(at, item) {
    if (dialog.open) return;
    if (at === 'amount' && sum(raised) >= goal) at = 'share';
    say('');
    hush(lenis, true);
    dialog.showModal();
    if (calm.matches) return go(at);
    opening = true;
    hold.classList.add('opening');
    go(at);
    const vh = innerHeight, panel = $('.panel');
    const tl = (opening = gsap.timeline({
      onComplete() { opening = null; gsap.set(flood, { clearProps: 'all' }); },
    }));
    tl.set(flood, { visibility: 'visible' });
    let cover = 0;
    if (item) {
      const r = item.getBoundingClientRect(), clone = item.cloneNode();
      const line = vh * 0.66, x = (r.left + r.width / 2) / innerWidth;
      clone.className = 'falling';
      hold.append(clone);
      $$('img', item.parentElement).forEach((el) => (el.style.visibility = 'hidden'));
      const start = Math.max(r.top, -r.height * 0.5);
      gsap.set(clone, { width: r.width, height: r.height, x: r.left, y: start });
      const fall = 0.3 + Math.min(0.4, Math.abs(line - start) / 1800);
      tl.fromTo(flood, { y: vh + 90 }, { y: line + 39, duration: 0.25 + fall, ease: 'power2.out' }, 0)
        .to(clone, { y: start - 26, rotation: -5, duration: 0.25, ease: 'power2.out' }, 0)
        .to(clone, { y: Math.max(line - r.height * 0.35, start + 30), rotation: 14, duration: fall, ease: 'power2.in' }, 0.25)
        .add(() => floodWater.splash(x, 12))
        .to(clone, { y: `+=${r.height * 0.9}`, rotation: 26, autoAlpha: 0, duration: 0.55, ease: 'power1.out' });
      cover = 0.25 + fall + 0.12;
    } else tl.set(flood, { y: vh + 90 }, 0);
    tl.to(flood, { y: -60, duration: 0.7, ease: 'power2.inOut' }, cover)
      .add(() => {
        hold.classList.remove('opening');
        $$('.falling').forEach((el) => el.remove());
        const level = $('.lift').getBoundingClientRect().top;
        const plain = getComputedStyle($('.scene')).display === 'none';
        floodWater.stir(3);
        gsap.to(flood, { y: plain ? vh + 90 : level + 39, duration: 0.95, ease: 'power3.out' });
        gsap.fromTo(panel, wide.matches ? { xPercent: 100 } : { opacity: 0, y: 40 }, { xPercent: 0, opacity: 1, y: 0, duration: 0.95, ease: 'power3.out', clearProps: 'all' });
        $('[data-view]:not([hidden]) h2')?.focus({ preventScroll: true });
      }, cover + 0.7)
      .to(flood, { opacity: 0, duration: 0.4 }, cover + 1.6);
  }

  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    opening?.kill?.();
    opening = null;
    gsap.killTweensOf([flood, $('.panel')]);
    gsap.set([flood, $('.panel')], { clearProps: 'all' });
    hold.classList.remove('opening');
    $$('.falling').forEach((el) => el.remove());
    $$('.card img').forEach((el) => (el.style.visibility = ''));
    hush(lenis, false);
  });

  // Choosing on the page
  const give = $('[data-give]');
  give.addEventListener('change', () => {
    const g = gifts[give.elements.gift.value];
    $('[data-give-label]').textContent = g.amount ? `Donate ${peso(g.amount)}` : 'Choose your amount';
  });
  give.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = give.elements.gift.value;
    form.elements.pick.value = key;
    open(key === 'own' ? 'own' : 'amount', $(`.card.${key} img:not(.on-light)`));
  });
  $$('[data-donate]').forEach((b) => b.addEventListener('click', () => open('amount')));
  $$('[data-open]').forEach((b) => b.addEventListener('click', () => open(b.dataset.open)));
}
