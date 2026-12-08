// Estado persistente en localStorage (todo se queda en el dispositivo).
const KEY = "bocado:v1";

export const MEALS = [
  { id: "breakfast", name: "Desayuno", icon: "bakery_dining", color: "#ffb547" },
  { id: "lunch", name: "Comida", icon: "lunch_dining", color: "#3ddc97" },
  { id: "snack", name: "Merienda", icon: "nutrition", color: "#ff6fb5" },
  { id: "dinner", name: "Cena", icon: "dinner_dining", color: "#b48cff" },
];

const DEFAULT = {
  profile: null, // { name, sex, age, height, weight, activity, goal }
  goals: { kcal: 2000, p: 120, c: 225, f: 67, water: 8 },
  autoGoals: true,
  days: {},
  custom: [],
  recent: [],
  weights: [],
  fixed: [], // comidas fijas diarias: { id, meal, food, grams }
  ai: { key: "", model: "gemini-3.5-flash-lite" },
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      const st = { ...structuredClone(DEFAULT), ...s, ai: { ...DEFAULT.ai, ...(s.ai || {}) } };
      // Los modelos 2.x ya no funcionan: pasa a quien los tuviera guardados al modelo actual.
      if (/^gemini-(1|2)\./.test(st.ai.model || "")) st.ai.model = DEFAULT.ai.model;
      return st;
    }
  } catch {}
  return structuredClone(DEFAULT);
}

export const state = load();
export const save = () => localStorage.setItem(KEY, JSON.stringify(state));

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};

export function getDay(key) {
  if (!state.days[key]) state.days[key] = { entries: [], water: 0 };
  return state.days[key];
}

// Nutrientes de una entrada (los valores del alimento van por 100 g).
export function nutrients(food, grams) {
  const k = grams / 100;
  return { kcal: food.kcal * k, p: food.p * k, c: food.c * k, f: food.f * k };
}

export function totals(entries) {
  return entries.reduce(
    (t, e) => {
      const n = nutrients(e.food, e.grams);
      t.kcal += n.kcal; t.p += n.p; t.c += n.c; t.f += n.f;
      return t;
    },
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
}

export function addEntry(key, meal, food, grams, extra = {}) {
  const snap = { ...food };
  delete snap.score;
  const e = { id: uid(), meal, grams, food: snap, at: Date.now(), ...extra };
  getDay(key).entries.push(e);
  pushRecent(snap);
  save();
  return e;
}

function pushRecent(food) {
  const sig = food.id || food.code || food.name;
  state.recent = [food, ...state.recent.filter((r) => (r.id || r.code || r.name) !== sig)].slice(0, 30);
}

// Objetivos con Mifflin-St Jeor + reparto de macros.
export const ACTIVITY = [
  { v: 1.2, t: "Sedentario" },
  { v: 1.375, t: "Ligero (1-3 días/sem)" },
  { v: 1.55, t: "Moderado (3-5 días/sem)" },
  { v: 1.725, t: "Alto (6-7 días/sem)" },
  { v: 1.9, t: "Muy alto (2 veces/día)" },
];
export const GOALS = [
  { v: "lose", t: "Perder grasa", mult: 0.8 },
  { v: "keep", t: "Mantener", mult: 1 },
  { v: "gain", t: "Ganar músculo", mult: 1.1 },
];

export function computeGoals(p) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "m" ? 5 : -161);
  const tdee = bmr * p.activity;
  const g = GOALS.find((x) => x.v === p.goal) || GOALS[1];
  const kcal = Math.round((tdee * g.mult) / 10) * 10;
  const prot = Math.round(p.weight * (p.goal === "keep" ? 1.8 : 2));
  const fat = Math.round((kcal * 0.27) / 9);
  const carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return { kcal, p: prot, c: carb, f: fat, water: state.goals.water || 8, bmr: Math.round(bmr), tdee: Math.round(tdee) };
}

// ---------- Comidas fijas diarias ----------
// Se añaden solas al diario de hoy. Cada día recuerda cuáles ya puso
// (day.fixedDone), así que si borras una entrada hoy no vuelve a aparecer.
export function addFixed(meal, food, grams) {
  const snap = { ...food };
  delete snap.score;
  const f = { id: uid(), meal, food: snap, grams };
  state.fixed.push(f);
  save();
  return f;
}

export function applyFixed(key) {
  if (key !== dayKey() || !state.fixed.length) return 0;
  const day = getDay(key);
  day.fixedDone ||= [];
  let n = 0;
  for (const f of state.fixed) {
    if (day.fixedDone.includes(f.id)) continue;
    day.entries.push({ id: uid(), meal: f.meal, grams: f.grams, food: { ...f.food }, at: Date.now(), fixed: f.id });
    day.fixedDone.push(f.id);
    n++;
  }
  if (n) save();
  return n;
}
