// ---------------------------------------------------------------------------
// Flutterfield — persistent game state
// ---------------------------------------------------------------------------
import {
  SPECIES_BY_ID, RARITIES, getStats, createCaught, xpNeeded, clamp,
} from './data.js';

const SAVE_KEY = 'flutterfield-save-v1';
export const DOCK_MAX = 5;
export const FEED_COST = 5;
export const FEED_ENERGY = 30;
export const FEED_XP = 16;
export const FEED_BOND = 5;
export const BATTLE_ENERGY = 15;

export const bus = new EventTarget();
export function emit(type, detail = {}) {
  bus.dispatchEvent(new CustomEvent(type, { detail }));
}

function defaults() {
  return {
    nectar: 30,
    collection: [],
    dock: [],
    companionId: null,
    dex: {},
    sound: true,
    stats: { caught: 0, battlesWon: 0, battlesLost: 0, fed: 0, steps: 0 },
  };
}

export let state = defaults();

function sanitize(raw) {
  const base = defaults();
  if (!raw || typeof raw !== 'object') return base;
  base.nectar = clamp(Number.isFinite(raw.nectar) ? Math.round(raw.nectar) : 30, 0, 99999);
  base.sound = raw.sound !== false;
  base.stats = { ...base.stats, ...(raw.stats || {}) };
  const seenIds = new Set();
  for (const b of Array.isArray(raw.collection) ? raw.collection : []) {
    if (!b || !SPECIES_BY_ID[b.speciesId] || seenIds.has(b.id)) continue;
    seenIds.add(b.id);
    const species = SPECIES_BY_ID[b.speciesId];
    base.collection.push({
      id: String(b.id),
      speciesId: b.speciesId,
      rarity: species.rarity,
      level: clamp(Math.round(b.level) || 1, 1, 40),
      xp: Math.max(0, Math.round(b.xp) || 0),
      energy: clamp(Number.isFinite(b.energy) ? Math.round(b.energy) : 85, 0, 100),
      bond: clamp(Number.isFinite(b.bond) ? Math.round(b.bond) : 5, 0, 100),
      variance: Number.isFinite(b.variance) ? b.variance : 1,
      seed: Number.isFinite(b.seed) ? b.seed : Math.floor(Math.random() * 9999999),
      fed: Math.max(0, Math.round(b.fed) || 0),
      caughtAt: b.caughtAt || Date.now(),
    });
  }
  const ids = new Set(base.collection.map((b) => b.id));
  base.dock = (Array.isArray(raw.dock) ? raw.dock : []).filter((id) => ids.has(id)).slice(0, DOCK_MAX);
  base.dock = [...new Set(base.dock)];
  base.companionId = base.dock.includes(raw.companionId) ? raw.companionId : null;
  if (raw.dex && typeof raw.dex === 'object') {
    for (const [sid, entry] of Object.entries(raw.dex)) {
      if (!SPECIES_BY_ID[sid]) continue;
      base.dex[sid] = {
        caught: Math.max(0, Math.round(entry?.caught) || 0),
        seen: Math.max(0, Math.round(entry?.seen) || 0),
      };
    }
  }
  return base;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) state = sanitize(JSON.parse(raw));
  } catch (err) {
    console.warn('Could not load save:', err);
    state = defaults();
  }
  return state;
}

export function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (err) { /* private mode etc. */ }
}

export function notify(reason = 'change') {
  saveState();
  emit('state:changed', { reason, state });
  emit('companion:check');
}

export function resetGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
  const sound = state.sound;
  state = defaults();
  state.sound = sound;
  emit('companion:changed', { butterfly: null });
  notify('reset');
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------
export function getButterfly(id) {
  return state.collection.find((b) => b.id === id) || null;
}
export function getDock() {
  return state.dock.map((id) => getButterfly(id)).filter(Boolean);
}
export function getReserve() {
  return state.collection.filter((b) => !state.dock.includes(b.id));
}
export function getCompanion() {
  return state.companionId ? getButterfly(state.companionId) : null;
}
export function xpInfo(bf) {
  const need = xpNeeded(bf.level);
  return { xp: bf.xp, need, pct: clamp(Math.round((bf.xp / need) * 100), 0, 100) };
}
export function discoveredCount() {
  return Object.values(state.dex).filter((d) => d.caught > 0).length;
}
export function seenCount() {
  return Object.values(state.dex).filter((d) => d.seen > 0).length;
}

export function markSeen(speciesId) {
  if (!SPECIES_BY_ID[speciesId]) return;
  if (!state.dex[speciesId]) state.dex[speciesId] = { caught: 0, seen: 0 };
  state.dex[speciesId].seen += 1;
  saveState();
  emit('state:changed', { reason: 'seen', state });
}

// ---------------------------------------------------------------------------
// Collection / dock actions
// ---------------------------------------------------------------------------
export function addCaught(wild) {
  const bf = createCaught(wild);
  state.collection.push(bf);
  state.stats.caught += 1;
  if (!state.dex[bf.speciesId]) state.dex[bf.speciesId] = { caught: 0, seen: 0 };
  state.dex[bf.speciesId].caught += 1;
  let inDock = false;
  if (state.dock.length < DOCK_MAX) {
    state.dock.push(bf.id);
    inDock = true;
  }
  notify('caught');
  return { butterfly: bf, inDock };
}

export function toggleDock(id) {
  const bf = getButterfly(id);
  if (!bf) return { ok: false, reason: 'missing' };
  const idx = state.dock.indexOf(id);
  if (idx >= 0) {
    state.dock.splice(idx, 1);
    if (state.companionId === id) {
      state.companionId = null;
      emit('companion:changed', { butterfly: null });
    }
    notify('dock');
    return { ok: true, inDock: false };
  }
  if (state.dock.length >= DOCK_MAX) return { ok: false, reason: 'full' };
  state.dock.push(id);
  notify('dock');
  return { ok: true, inDock: true };
}

export function setCompanion(id) {
  if (id && (!state.dock.includes(id) || !getButterfly(id))) return null;
  state.companionId = id || null;
  saveState();
  const bf = getCompanion();
  emit('companion:changed', { butterfly: bf });
  emit('state:changed', { reason: 'companion', state });
  return bf;
}

export function toggleCompanion(id) {
  if (state.companionId === id) return setCompanion(null);
  return setCompanion(id);
}

export function gainXp(bf, amount) {
  const oldLevel = bf.level;
  bf.xp += amount;
  let levelUps = 0;
  while (bf.level < 40 && bf.xp >= xpNeeded(bf.level)) {
    bf.xp -= xpNeeded(bf.level);
    bf.level += 1;
    levelUps += 1;
  }
  return { levelUps, oldLevel, newLevel: bf.level };
}

export function feedButterfly(id) {
  const bf = getButterfly(id);
  if (!bf) return { ok: false, reason: 'missing' };
  if (state.nectar < FEED_COST) return { ok: false, reason: 'nectar' };
  if (bf.energy >= 100) return { ok: false, reason: 'full' };
  state.nectar -= FEED_COST;
  const before = bf.energy;
  bf.energy = Math.min(100, bf.energy + FEED_ENERGY);
  bf.bond = Math.min(100, bf.bond + FEED_BOND);
  bf.fed += 1;
  state.stats.fed += 1;
  const level = gainXp(bf, FEED_XP);
  notify('feed');
  return { ok: true, butterfly: bf, energyGained: bf.energy - before, ...level, xpGain: FEED_XP };
}

export function spendBattleEnergy(id) {
  const bf = getButterfly(id);
  if (!bf || bf.energy < BATTLE_ENERGY) return false;
  bf.energy -= BATTLE_ENERGY;
  saveState();
  emit('state:changed', { reason: 'energy', state });
  return true;
}

export function grantVictory(playerBf, wild) {
  const r = RARITIES[wild.rarity];
  const nectarGain = r.nectar + Math.floor(wild.level / 3);
  const xpGain = Math.round(r.xpBase * (1 + 0.08 * wild.level));
  state.nectar += nectarGain;
  state.stats.battlesWon += 1;
  const lvl = gainXp(playerBf, xpGain);
  // A little extra bond for a brave duel
  playerBf.bond = Math.min(100, playerBf.bond + 3);
  notify('victory');
  return { nectarGain, xpGain, ...lvl, bondGain: 3 };
}

export function recordDefeat(playerBf) {
  state.stats.battlesLost += 1;
  if (playerBf) playerBf.bond = Math.min(100, playerBf.bond + 2);
  notify('defeat');
}

export function setSound(on) {
  state.sound = Boolean(on);
  saveState();
}

export function butterflyPower(bf) {
  const s = getStats(bf);
  return Math.round(s.atk * 0.45 + s.def * 0.3 + s.spd * 0.25 + s.hp * 0.2);
}
