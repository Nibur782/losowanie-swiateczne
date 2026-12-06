'use strict';
const crypto = require('crypto');
const { getStore } = require('./store');

// Lista uczestników - kolejność jak w zleceniu.
const NAMES = [
  'Irena', 'Krzysztof', 'Urszula', 'Grzegorz', 'Julia', 'Lena S.', 'Ewa', 'Monika',
  'Hanna', 'Stanisław', 'Aleksandra', 'Michał', 'Lena M.', 'Anna', 'Dawid', 'Kaja'
];

function slug(name) {
  return name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l').replace(/Ł/g, 'L')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Losowa permutacja bez punktów stałych (nikt nie losuje siebie).
// Całe losowanie jest ustalane od razu, więc ostatnia osoba nigdy nie zostanie sama ze swoim imieniem,
// a dwa równoczesne kliknięcia nie mogą dać tego samego imienia dwóm osobom.
function derangement(names) {
  for (;;) {
    const p = names.slice();
    for (let i = p.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    if (p.every((v, i) => v !== names[i])) {
      const map = {};
      names.forEach((n, i) => { map[n] = p[i]; });
      return map;
    }
  }
}

async function getState() {
  const store = getStore();
  const round = await store.getCurrentRound();
  if (!round) return { started: false, names: NAMES, drawn: [], total: NAMES.length };
  const draws = await store.listDraws(round.id);
  const drawn = NAMES.filter(n => draws[slug(n)]);
  return { started: true, names: NAMES, drawn, total: NAMES.length };
}

async function draw(name, nonce) {
  if (!NAMES.includes(name)) return { ok: false, reason: 'bad_name' };
  const store = getStore();
  const round = await store.getCurrentRound();
  if (!round) return { ok: false, reason: 'not_started' };
  const recipient = round.assignments[name];
  if (!recipient) return { ok: false, reason: 'bad_name' };
  const created = await store.createDraw(round.id, slug(name), {
    name,
    nonce: String(nonce || crypto.randomUUID()).slice(0, 64),
    at: new Date().toISOString()
  });
  if (!created) return { ok: false, reason: 'already' };
  return { ok: true, recipient };
}

async function adminStatus() {
  const store = getStore();
  const round = await store.getCurrentRound();
  if (!round) return { started: false, people: NAMES.map(n => ({ name: n, drawnAt: null })) };
  const draws = await store.listDraws(round.id);
  return {
    started: true,
    createdAt: round.createdAt,
    people: NAMES.map(n => ({ name: n, drawnAt: draws[slug(n)] || null }))
  };
}

async function adminReveal(name) {
  if (!NAMES.includes(name)) return { ok: false, reason: 'bad_name' };
  const round = await getStore().getCurrentRound();
  if (!round) return { ok: false, reason: 'not_started' };
  return { ok: true, name, recipient: round.assignments[name] };
}

async function adminReset() {
  const store = getStore();
  await store.deleteAll();
  const round = {
    id: crypto.randomBytes(12).toString('hex'),
    createdAt: new Date().toISOString(),
    assignments: derangement(NAMES)
  };
  await store.createRound(round);
  return { ok: true, createdAt: round.createdAt };
}

function checkPassword(given) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const a = crypto.createHash('sha256').update(String(given || '')).digest();
  const b = crypto.createHash('sha256').update(real).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = { NAMES, slug, derangement, getState, draw, adminStatus, adminReveal, adminReset, checkPassword };
