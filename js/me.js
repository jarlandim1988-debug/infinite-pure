// Quem está jogando neste aparelho: nome, aparência, progresso e como salvar.
import { store } from './dom.js';
import { cleanName } from './rules.js';
import { loadStats } from './missions.js';
import { loadProfile, levelOf, SAVE } from './profile.js';
import { portrait } from './stage.js';

const old = store.get('ip-missoes'), oldHero = store.get('ip-heroi');
export const stats = loadStats(old);
export const me = loadProfile(store.get(SAVE), { avatar: oldHero == null ? Math.floor(Math.random() * 12) : +oldHero, skin: +(store.get('ip-skin') ?? 0) || 0, stats: old ? stats : null });
const watchers = new Set();
export const onSave = fn => watchers.add(fn);
export function save() { store.set(SAVE, JSON.stringify(me)); store.set('ip-missoes', JSON.stringify(stats)); for (const fn of watchers) fn(); }
export const myName = () => store.get('ip-nome') ?? '';
export const setName = v => store.set('ip-nome', v);
// O que os outros recebem de mim ao entrar na sala.
export const look = () => ({ name: cleanName(myName()), avatar: me.look.avatar, skin: me.look.skin, trail: me.look.trail, dance: me.look.dance, kart: me.look.kart, level: levelOf(me.xp).level });
export const face = (p, sad) => portrait(p.avatar ?? 0, p.skin ?? 0, !!sad);
