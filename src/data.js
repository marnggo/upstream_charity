// Every figure on the page comes from here. All of it is sample data for a concept project.
export const parts = [
  { name: 'Hull', cost: 400000 },
  { name: 'Engine', cost: 250000 },
  { name: 'Nets and safety gear', cost: 120000 },
  { name: 'First three months of fuel', cost: 80000 },
];
export const raisedNow = [400000, 71000, 31000, 10000];
export const goal = 850000;
export const minGift = 50;

// What came in on each day so far, in thousands. Day 16 finished the hull.
export const days = [22, 31, 18, 26, 20, 16, 29, 38, 25, 19, 24, 33, 41, 27, 30, 58, 34, 21];

export const gifts = {
  gloves: { amount: 250, part: 2, buys: 'A pair of gloves', noun: 'gloves', note: 'The gloves join the safety gear, which is' },
  net: { amount: 1000, part: 2, buys: 'A net', noun: 'net', note: 'A net joins the safety gear, which is' },
  fuel: { amount: 5000, part: 3, buys: 'A day of fuel', noun: 'fuel', note: 'A day of fuel joins the tank, which is' },
  own: { amount: 0, part: 1, buys: 'Part of the engine', noun: 'gift' },
};

export const sum = (list) => list.reduce((a, b) => a + b, 0);
export const peso = (n) => '₱' + Math.round(n).toLocaleString('en-US');
export const left = (raised, i) => Math.max(0, parts[i].cost - raised[i]);

// Puts a gift into its part. Anything over spills into the next part that still needs money.
export function allocate(raised, part, amount) {
  const next = [...raised];
  for (const i of [part, 1, 2, 3]) {
    const share = Math.min(amount, left(next, i));
    next[i] += share;
    amount -= share;
  }
  return next;
}

export function checkAmount(text, raised) {
  const amount = Number(text.replace(/[₱,\s]/g, ''));
  const room = goal - sum(raised);
  if (!text.trim()) return { error: `Type an amount of ${peso(minGift)} or more.` };
  if (!Number.isInteger(amount) || amount < 0) return { error: 'Use whole pesos only, such as 600.' };
  if (amount < minGift) return { error: `The smallest gift is ${peso(minGift)}. Add ${peso(minGift - amount)} to continue.` };
  if (amount > room) return { error: `The boat needs ${peso(room)} more. Choose that or less.` };
  return { amount };
}

export function checkEmail(text) {
  const email = text.trim();
  if (!email) return { error: 'Add your email so the receipt can reach you.' };
  if (/^[^\s@]+@[^\s@.]+\.?$/.test(email)) return { error: 'That address is missing its ending. Try something like name@mail.com.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email)) return { error: 'That address looks incomplete. Try something like name@mail.com.' };
  return { email };
}
