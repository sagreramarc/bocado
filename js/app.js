import { FOODS, searchLocal } from "./foods.js";
import { state, save, uid, dayKey, getDay, nutrients, totals, addEntry, addFixed, applyFixed, WEEKDAYS, ALL_DAYS, fixedDays, daysLabel, MEALS, ACTIVITY, GOALS, computeGoals } from "./store.js";
import { lookupBarcode, searchOFF, analyzeFood, imageToB64, AI_MODELS } from "./api.js";
import { startScanner } from "./scanner.js";
import { hydrateIcons } from "./icons.js";
import { enhanceSelects } from "./controls.js";

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const view = $("#view");
const layer = $("#layer");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r0 = (n) => Math.round(n);
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => r0(n).toLocaleString("es-ES");

const ui = { tab: "diary", date: dayKey(), meal: null, anim: true, prev: null, flash: new Set(), waterPop: -1 };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function snack(msg, action, fn) {
  const sb = $("#snackbar");
  sb.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ""}`;
  sb.classList.add("show");
  if (action) sb.querySelector("button").onclick = () => { fn(); sb.classList.remove("show"); };
  clearTimeout(snack.t);
  snack.t = setTimeout(() => sb.classList.remove("show"), action ? 5000 : 2800);
}

function defaultMeal() {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 19 ? "snack" : "dinner";
}

function dateLabel(key) {
  const today = dayKey();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (key === today) return "Hoy";
  if (key === dayKey(y)) return "Ayer";
  const d = new Date(key + "T12:00");
  return d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }).replace(/^./, (c) => c.toUpperCase());
}
const shiftDate = (key, n) => { const d = new Date(key + "T12:00"); d.setDate(d.getDate() + n); return dayKey(d); };

// Selector de días de la semana (L M X J V S D). Nunca deja los 7 apagados.
const dayPicker = (days) => `<div class="days" role="group" aria-label="Días de la semana">${WEEKDAYS.map((w) =>
  `<button type="button" data-wd="${w.v}" class="${days.includes(w.v) ? "on" : ""}" aria-label="${w.t}" aria-pressed="${days.includes(w.v)}">${w.s}</button>`).join("")}</div>`;
function wireDays(root, days, onChange) {
  root.querySelectorAll("[data-wd]").forEach((b) => (b.onclick = () => {
    const v = +b.dataset.wd, i = days.indexOf(v);
    if (i >= 0) { if (days.length === 1) return snack("Elige al menos un día"); days.splice(i, 1); } else days.push(v);
    b.classList.toggle("on", i < 0); b.setAttribute("aria-pressed", i < 0);
    onChange?.();
  }));
}
const thumb = (f) => f.img ? `<span class="thumb"><img src="${esc(f.img)}" alt="" loading="lazy"></span>` : `<span class="thumb">${esc(f.emoji || "🍽️")}</span>`;

// ---------- navegación ----------
document.querySelectorAll("#navbar button").forEach((b) => (b.onclick = () => go(b.dataset.tab)));
function go(tab) {
  if (tab === ui.tab && view.childElementCount) return;
  ui.tab = tab;
  ui.anim = true;
  setNavIndicator();
  document.querySelectorAll("#navbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  $("#fab").classList.toggle("hidden", tab !== "diary");
  render();
  window.scrollTo({ top: 0 });
}
function setNavIndicator() {
  const tabs = [...document.querySelectorAll("#navbar button")];
  $("#navbar").style.setProperty("--k", Math.max(0, tabs.findIndex((b) => b.dataset.tab === ui.tab)));
}
function render() {
  ({ diary: renderDiary, progress: renderProgress, settings: renderSettings })[ui.tab]();
  afterRender();
  $("#avatar").textContent = (state.profile?.name || "C").trim().charAt(0).toUpperCase();
  const h = new Date().getHours();
  const saludo = h < 13 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
  $("#hello").textContent = state.profile?.name ? `${saludo}, ${state.profile.name}` : saludo;
}

// Anima lo recién pintado: entrada escalonada (solo al cambiar de pestaña o día),
// anillo y barras desde su valor anterior, contador de calorías y destello de lo añadido.
function afterRender() {
  const root = view.firstElementChild;
  if (ui.anim && root) {
    root.classList.add("enter");
    [...root.children].forEach((c, i) => c.style.setProperty("--i", Math.min(i, 10)));
  }
  ui.anim = false;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    view.querySelectorAll("[data-to]").forEach((c) => c.setAttribute("stroke-dashoffset", c.dataset.to));
    view.querySelectorAll("[data-w]").forEach((b) => (b.style.width = b.dataset.w + "%"));
  }));
  view.querySelectorAll("[data-count]").forEach((el) => countUp(el, +el.dataset.from, +el.dataset.count));
  ui.flash.clear();
  ui.waterPop = -1;
}
function countUp(el, from, to) {
  if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 700;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

$("#fab").onclick = () => openAdd(defaultMeal());
$("#openSearch").onclick = () => openAdd(defaultMeal());
$("#openScan").onclick = () => { ui.meal = defaultMeal(); openBarcode(); };

// ================= DIARIO =================
function renderDiary() {
  const added = applyFixed(ui.date);
  const day = getDay(ui.date);
  if (added) {
    day.entries.slice(-added).forEach((e) => ui.flash.add(e.id));
    snack(added === 1 ? "Se ha añadido tu comida fija de hoy" : `Se han añadido tus ${added} comidas fijas de hoy`);
  }
  const g = state.goals;
  const t = totals(day.entries);
  const left = g.kcal - t.kcal;
  const pct = Math.min(1, t.kcal / g.kcal);
  const C = 2 * Math.PI * 60;
  const prev = ui.prev && ui.prev.date === ui.date ? ui.prev : { pct: 0, left: g.kcal, w: {} };
  const ringFrom = ui.anim ? 0 : prev.pct;
  const widths = {};

  const macro = (k, label, color) => {
    const w = Math.min(100, (t[k] / g[k]) * 100 || 0);
    widths[k] = w;
    const from = ui.anim ? 0 : prev.w[k] ?? 0;
    return `<div class="macro"><div class="top"><span>${label}</span></div>
      <div class="val">${r0(t[k])} <span class="muted small">/ ${g[k]} g</span></div>
      <div class="progress"><i style="width:${from}%;background:${color};color:${color}" data-w="${w}"></i></div></div>`;
  };

  view.innerHTML = `
  <div class="fade-in">
    ${!state.profile ? `<div class="banner"><span class="msr">waving_hand</span><div><b>¡Bienvenido a Cal Counter!</b><br>Configura tu perfil para calcular tus calorías y macros.
      <div style="margin-top:8px"><button class="btn filled" data-go="settings">Configurar</button></div></div></div>` : ""}
    <div class="date-row">
      <button class="icon-btn" data-shift="-1" aria-label="Día anterior"><span class="msr">chevron_left</span></button>
      <div style="text-align:center"><h1>${dateLabel(ui.date)}${ui.date === dayKey() ? '<span class="live"></span>' : ""}</h1>
        <div class="sub">${new Date(ui.date + "T12:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</div></div>
      <button class="icon-btn" data-shift="1" aria-label="Día siguiente" ${ui.date >= dayKey() ? "disabled style='opacity:.3'" : ""}><span class="msr">chevron_right</span></button>
    </div>

    <section class="card">
      <div class="summary">
        <div class="ring ${left < 0 ? "over" : ""}">
          <svg width="140" height="140" viewBox="0 0 140 140">
            <circle class="track" cx="70" cy="70" r="60" fill="none" stroke-width="12"/>
            <circle class="bar" cx="70" cy="70" r="60" fill="none" stroke-width="12" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ringFrom)}" data-to="${C * (1 - pct)}"/>
          </svg>
          <div class="ring-center"><span class="big" data-from="${ui.anim ? 0 : Math.abs(prev.left)}" data-count="${Math.abs(left)}">${fmt(Math.abs(left))}</span><span class="lbl">${left < 0 ? "kcal de más" : "kcal restantes"}</span></div>
        </div>
        <div class="stats">
          <div class="stat"><span class="msr">flag</span><div><b>${fmt(g.kcal)}</b><span class="small">Objetivo</span></div></div>
          <div class="stat"><span class="msr">restaurant</span><div><b>${fmt(t.kcal)}</b><span class="small">Consumidas</span></div></div>
          <div class="stat"><span class="msr">local_fire_department</span><div><b>${fmt(pct * 100)}%</b><span class="small">Del objetivo</span></div></div>
        </div>
      </div>
      <div class="macros">
        ${macro("p", "Proteínas", "var(--prot)")}
        ${macro("c", "Carbohidratos", "var(--carb)")}
        ${macro("f", "Grasas", "var(--fat)")}
      </div>
    </section>

    ${MEALS.map((m) => {
      const es = day.entries.filter((e) => e.meal === m.id);
      const mt = totals(es);
      return `<section class="meal">
        <div class="meal-head">
          <span class="meal-icon" style="background:${m.color}22;color:${m.color}"><span class="msr fill">${m.icon}</span></span>
          <div class="grow"><h3>${m.name}</h3>
            <div class="small muted">${es.length ? `P ${r0(mt.p)} g · C ${r0(mt.c)} g · G ${r0(mt.f)} g` : "Sin alimentos"}</div></div>
          <span class="meal-kcal">${fmt(mt.kcal)} kcal</span>
          <button class="icon-btn" data-add="${m.id}" aria-label="Añadir a ${m.name}"><span class="msr">add_circle</span></button>
        </div>
        ${es.map((e) => {
          const n = nutrients(e.food, e.grams);
          return `<button class="row ${ui.flash.has(e.id) ? "flash" : ""}" data-entry="${e.id}">${thumb(e.food)}
            <div class="grow"><div class="name">${esc(e.food.name)}</div>
            <div class="meta">${e.fixed ? '<span class="msr fixed-ic" title="Comida fija diaria">repeat</span>' : ""}${portionText(e.food, e.grams)}${e.food.brand ? " · " + esc(e.food.brand) : ""}</div></div>
            <span class="kcal">${fmt(n.kcal)}</span></button>`;
        }).join("")}
      </section>`;
    }).join("")}

    <section class="card">
      <div class="card-title"><h2>Agua</h2><span class="muted">${day.water * 250} ml / ${g.water * 250} ml</span></div>
      <div class="water">
        ${Array.from({ length: Math.max(g.water, day.water) }, (_, i) =>
          `<button class="glass ${i < day.water ? "on" : ""} ${i === ui.waterPop ? "pop" : ""}" data-water="${i}" aria-label="Vaso ${i + 1}"><span class="msr fill" style="font-size:18px">water_drop</span></button>`).join("")}
      </div>
    </section>
  </div>`;

  ui.prev = { date: ui.date, pct, left, w: widths };
  view.querySelectorAll("[data-shift]").forEach((b) => (b.onclick = () => { ui.date = shiftDate(ui.date, +b.dataset.shift); ui.anim = true; render(); }));
  view.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => openAdd(b.dataset.add)));
  view.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
  view.querySelectorAll("[data-entry]").forEach((b) => (b.onclick = () => {
    const e = day.entries.find((x) => x.id === b.dataset.entry);
    if (e) openFood(e.food, { entry: e });
  }));
  view.querySelectorAll("[data-water]").forEach((b) => (b.onclick = () => {
    const i = +b.dataset.water;
    day.water = i < day.water ? i : i + 1;
    if (day.water > i) ui.waterPop = i;
    save(); render();
  }));
}

function portionText(food, grams) {
  if (food.unit && food.unitG) {
    const u = grams / food.unitG;
    if (Math.abs(u - Math.round(u * 2) / 2) < 0.01) return `${Math.round(u * 2) / 2} ${food.unit}${u > 1 && !food.unit.endsWith("s") ? "s" : ""} · ${r0(grams)} g`;
  }
  return `${r0(grams)} g`;
}

// ================= AÑADIR (hoja de búsqueda) =================
// Cierra con animación de salida (como las hojas de GymLog).
function animateOut(el, done) {
  if (!el || reduceMotion) { el?.remove(); return done?.(); }
  el.classList.add("out");
  setTimeout(() => { el.remove(); done?.(); }, 240);
}
function closeLayer() {
  const items = [...layer.children];
  document.body.style.overflow = "";
  if (!items.length) return;
  items.forEach((c) => c.classList.add("out"));
  setTimeout(() => items.forEach((c) => c.remove()), reduceMotion ? 0 : 240);
}
function openSheet(html) {
  layer.innerHTML = `<div class="sheet"><div class="sheet-inner">${html}</div></div>`;
  document.body.style.overflow = "hidden";
  return layer.firstElementChild;
}

function openAdd(meal, { fixed = false } = {}) {
  ui.meal = meal;
  ui.fixedMode = fixed;
  let tab = "recent";
  let offCtl = null;
  const el = openSheet(`
    <div class="sheet-head">
      <div class="search-input">
        <button class="icon-btn" data-close aria-label="Cerrar"><span class="msr">arrow_back</span></button>
        <input id="q" type="search" placeholder="Buscar alimentos o marcas" autocomplete="off" enterkeyhint="search" />
        <button class="icon-btn hidden" id="clearQ" aria-label="Borrar"><span class="msr">close</span></button>
      </div>
    </div>
    <div class="sheet-body">
      ${fixed ? `<div class="banner"><span class="msr">repeat</span><div><b>Nueva comida fija</b><br>Elige el alimento y los días en que quieres que se añada solo.</div></div>` : ""}
      <div class="chips" id="mealChips">
        ${MEALS.map((m) => `<button class="chip ${m.id === meal ? "on" : ""}" data-meal="${m.id}"><span class="msr">${m.icon}</span>${m.name}</button>`).join("")}
      </div>
      <div id="quick">
        <div class="action-grid">
          <button class="action bc" id="aBarcode"><span class="msr">barcode_scanner</span>Código de barras</button>
          <button class="action ai" id="aAI"><span class="msr">photo_camera</span>Escanear con IA</button>
          <button class="action new" id="aNew"><span class="msr">edit_note</span>Crear alimento</button>
        </div>
        <div class="chips" id="tabs">
          <button class="chip on" data-tab="recent"><span class="msr">history</span>Recientes</button>
          <button class="chip" data-tab="mine"><span class="msr">bookmark</span>Mis alimentos</button>
          <button class="chip" data-tab="all"><span class="msr">grid_view</span>Básicos</button>
          <button class="chip" data-tab="ai-text"><span class="msr">auto_awesome</span>Describir con IA</button>
        </div>
      </div>
      <div id="results"></div>
    </div>`);

  const q = $("#q", el), results = $("#results", el), quick = $("#quick", el);
  $("[data-close]", el).onclick = closeLayer;
  el.querySelectorAll("[data-meal]").forEach((b) => (b.onclick = () => {
    ui.meal = b.dataset.meal;
    el.querySelectorAll("[data-meal]").forEach((x) => x.classList.toggle("on", x === b));
  }));
  el.querySelectorAll("#tabs [data-tab]").forEach((b) => (b.onclick = () => {
    tab = b.dataset.tab;
    el.querySelectorAll("#tabs [data-tab]").forEach((x) => x.classList.toggle("on", x === b));
    showTab();
  }));
  $("#aBarcode", el).onclick = openBarcode;
  $("#aAI", el).onclick = () => openAI();
  $("#aNew", el).onclick = () => openCustom();

  const list = (foods, label) => foods.length
    ? `${label ? `<div class="section-label">${label}</div>` : ""}<div class="list">${foods.map((f, i) => `
      <button class="row" data-i="${i}">${thumb(f)}
        <div class="grow"><div class="name">${esc(f.name)}</div>
        <div class="meta">${f.brand ? esc(f.brand) + " · " : ""}${f.unit ? `1 ${esc(f.unit)} (${r0(f.unitG)} g) · ${fmt(f.kcal * f.unitG / 100)} kcal` : `100 g · ${fmt(f.kcal)} kcal`}</div></div>
        <span class="msr" style="color:var(--primary)">add_circle</span></button>`).join("")}</div>`
    : "";
  const bind = (container, foods, offset = 0) =>
    container.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => openFood(foods[+b.dataset.i - offset])));

  function showTab() {
    if (tab === "ai-text") return showAIText();
    const foods = tab === "recent" ? state.recent : tab === "mine" ? state.custom : FOODS;
    const empty = tab === "recent"
      ? `<div class="empty"><span class="msr">history</span>Aquí aparecerán los alimentos que añadas.<br>Empieza buscando o escaneando uno.</div>`
      : `<div class="empty"><span class="msr">bookmark_add</span>Aún no has creado alimentos.<br><button class="btn tonal" style="margin-top:12px" id="mkNew">Crear alimento</button></div>`;
    results.innerHTML = foods.length ? list(foods) : empty;
    bind(results, foods);
    $("#mkNew", results)?.addEventListener("click", () => openCustom());
  }

  function showAIText() {
    results.innerHTML = `<div class="section-label">Describe lo que has comido</div>
      <div class="field"><textarea id="aiTxt" rows="3" placeholder="Ej.: dos huevos fritos con una tostada de pan integral y un café con leche"></textarea></div>
      <button class="btn filled block" id="aiGo"><span class="msr">auto_awesome</span>Calcular con Gemini</button>
      <p class="small muted" style="text-align:center">Solo se llama a la IA cuando pulsas el botón.</p>`;
    $("#aiGo", results).onclick = () => {
      const text = $("#aiTxt", results).value.trim();
      if (!text) return snack("Escribe qué has comido");
      openAI({ text });
    };
  }

  let timer;
  q.oninput = () => {
    const v = q.value.trim();
    $("#clearQ", el).classList.toggle("hidden", !v);
    quick.classList.toggle("hidden", !!v);
    clearTimeout(timer);
    offCtl?.abort();
    if (!v) return showTab();
    const local = searchLocal(v, [...state.custom, ...state.recent.filter((r) => r.source === "off")]);
    const uniq = [...new Map(local.map((f) => [f.id || f.name, f])).values()];
    results.innerHTML = (uniq.length ? list(uniq, "Resultados") : `<div class="empty"><span class="msr">search_off</span>No está en la base local.</div>`) +
      `<div id="offBox"><div class="section-label">Productos de supermercado</div><div class="empty" style="padding:20px"><div class="spinner" style="margin:auto"></div></div></div>`;
    bind(results, uniq);
    // Open Food Facts limita las búsquedas: esperamos a que el usuario pare de escribir.
    timer = setTimeout(async () => {
      if (v.length < 3) { $("#offBox", results).innerHTML = ""; return; }
      offCtl = new AbortController();
      try {
        const off = await searchOFF(v, offCtl.signal);
        const box = $("#offBox", results);
        if (!box) return;
        box.innerHTML = off.length ? list(off, "Productos de supermercado (Open Food Facts)").replaceAll('data-i="', 'data-o="') : "";
        box.querySelectorAll("[data-o]").forEach((b) => (b.onclick = () => openFood(off[+b.dataset.o])));
      } catch (e) {
        if (e.name !== "AbortError") { const box = $("#offBox", results); if (box) box.innerHTML = `<p class="small muted" style="padding:0 4px">No se pudo buscar en Open Food Facts.</p>`; }
      }
    }, 700);
  };
  $("#clearQ", el).onclick = () => { q.value = ""; q.oninput(); q.focus(); };
  showTab();
  setTimeout(() => q.focus(), 50);
}

// ================= DETALLE DE ALIMENTO =================
function openDialog(html) {
  const wrap = document.createElement("div");
  wrap.innerHTML = `<div class="scrim"></div><div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
  layer.appendChild(wrap);
  const close = () => animateOut(wrap);
  wrap.querySelector(".scrim").onclick = close;
  return { el: wrap.querySelector(".dialog"), close };
}

function openFood(food, { entry } = {}) {
  let unitMode = entry ? (food.unit && entry.grams % food.unitG === 0 ? "u" : "g") : food.unit ? "u" : "g";
  let amount = entry ? (unitMode === "u" ? entry.grams / food.unitG : entry.grams) : unitMode === "u" ? 1 : 100;
  let meal = entry ? entry.meal : ui.meal || defaultMeal();

  const { el, close } = openDialog(`
    <div class="dialog-body">
      <div style="display:flex;gap:12px;align-items:center">${thumb(food)}
        <div style="min-width:0"><h2 style="margin:0">${esc(food.name)}</h2>
        <div class="small muted">${food.brand ? esc(food.brand) + " · " : ""}${food.source === "off" ? "Open Food Facts" : food.source === "ai" ? "Estimado con IA" : food.source === "custom" ? "Mi alimento" : "Base Cal Counter"}</div></div>
      </div>
      <div class="nut-grid" id="nut"></div>
      <div class="grid2">
        <div class="field"><label>Cantidad</label><input id="amt" type="number" inputmode="decimal" min="0" step="any" value="${r1(amount)}"></div>
        <div class="field"><label>Unidad</label><select id="unit">
          <option value="g">gramos</option>
          ${food.unit ? `<option value="u">${esc(food.unit)} (${r0(food.unitG)} g)</option>` : ""}
        </select></div>
      </div>
      <div class="field"><label>Comida</label>
        <div class="seg" id="mealSeg">${MEALS.map((m) => `<button data-m="${m.id}" class="${m.id === meal ? "on" : ""}">${m.name}</button>`).join("")}</div>
      </div>
      ${entry ? (entry.fixed && state.fixed.some((f) => f.id === entry.fixed) ? `<p class="small muted fixed-note"><span class="msr">repeat</span>Comida fija diaria · cámbiala en Ajustes</p>` : "")
        : `<label class="repeat-row"><span class="msr">repeat</span><span class="grow"><b>Repetir</b><span class="small muted">Se añadirá sola a tu diario los días que elijas</span></span>
          <input type="checkbox" class="switch" id="rep" ${ui.fixedMode ? "checked" : ""}></label>
        <div class="rep-days ${ui.fixedMode ? "" : "hidden"}" id="repDays">${dayPicker(ALL_DAYS)}<span class="small muted" id="repLbl">Todos los días</span></div>`}
      <p class="small muted" style="margin:0">Por 100 g: ${fmt(food.kcal)} kcal · P ${r1(food.p)} · C ${r1(food.c)} · G ${r1(food.f)}</p>
    </div>
    <div class="dialog-actions">
      ${entry ? `<button class="btn text danger" id="del"><span class="msr">delete</span>Eliminar</button><span style="flex:1"></span>` : ""}
      <button class="btn text" id="cancel">Cancelar</button>
      <button class="btn filled" id="ok">${entry ? "Guardar" : "Añadir"}</button>
    </div>`);

  const amt = $("#amt", el), unit = $("#unit", el);
  unit.value = unitMode;
  const grams = () => (parseFloat(amt.value) || 0) * (unit.value === "u" ? food.unitG : 1);
  const paint = () => {
    const n = nutrients(food, grams());
    $("#nut", el).innerHTML = `
      <div class="nut k"><b>${fmt(n.kcal)}</b><span>kcal</span></div>
      <div class="nut p"><b>${r1(n.p)}</b><span>Proteínas</span></div>
      <div class="nut c"><b>${r1(n.c)}</b><span>Carbos</span></div>
      <div class="nut f"><b>${r1(n.f)}</b><span>Grasas</span></div>`;
  };
  amt.oninput = paint;
  unit.onchange = () => {
    const g = (parseFloat(amt.value) || 0) * (unitMode === "u" ? food.unitG : 1);
    unitMode = unit.value;
    amt.value = r1(unitMode === "u" ? g / food.unitG : g);
    paint();
  };
  el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => {
    meal = b.dataset.m;
    el.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === b));
  }));
  const repDays = [...ALL_DAYS];
  if ($("#rep", el)) {
    $("#rep", el).onchange = (e) => $("#repDays", el).classList.toggle("hidden", !e.target.checked);
    wireDays($("#repDays", el), repDays, () => ($("#repLbl", el).textContent = daysLabel(repDays)));
  }
  $("#cancel", el).onclick = close;
  $("#ok", el).onclick = () => {
    const g = grams();
    if (!(g > 0)) return snack("Indica una cantidad");
    if (entry) {
      entry.grams = g; entry.meal = meal; save();
      ui.flash.add(entry.id);
      snack("Cambios guardados");
    } else if ($("#rep", el)?.checked) {
      const f = addFixed(meal, food, g, repDays);
      const today = dayKey();
      if (ui.fixedMode) applyFixed(today); // desde Ajustes: hoy solo si toca hoy
      else {
        // Lo has añadido a mano: cuenta como la comida fija de ese día (no se duplica).
        const e = addEntry(ui.date, meal, food, g, ui.date === today ? { fixed: f.id } : {});
        if (ui.date === today) (getDay(today).fixedDone ||= []).push(f.id);
        ui.flash.add(e.id); save();
      }
      snack(`${food.name} se añadirá a ${MEALS.find((m) => m.id === meal).name}: ${daysLabel(repDays).toLowerCase()}`);
      closeLayer();
    } else {
      ui.flash.add(addEntry(ui.date, meal, food, g).id);
      snack(`Añadido a ${MEALS.find((m) => m.id === meal).name}`);
      closeLayer();
    }
    close(); render();
  };
  $("#del", el)?.addEventListener("click", () => {
    const day = getDay(ui.date);
    const idx = day.entries.indexOf(entry);
    day.entries.splice(idx, 1); save(); close(); render();
    snack("Alimento eliminado", "Deshacer", () => { day.entries.splice(idx, 0, entry); save(); render(); });
  });
  paint();
}

// ================= CREAR ALIMENTO =================
function openCustom(prefill = {}) {
  const { el, close } = openDialog(`
    <div class="dialog-body">
      <h2>Crear alimento</h2>
      <p class="small muted">Valores por 100 g (mira la etiqueta del envase).</p>
      <div class="field"><label>Nombre</label><input id="n" value="${esc(prefill.name || "")}" placeholder="Ej.: Tortilla de mi madre"></div>
      <div class="grid2">
        <div class="field"><label>Marca (opcional)</label><input id="b" value="${esc(prefill.brand || "")}"></div>
        <div class="field"><label>Calorías (kcal)</label><input id="k" type="number" inputmode="decimal" value="${prefill.kcal ?? ""}"></div>
      </div>
      <div class="grid3">
        <div class="field"><label>Proteínas (g)</label><input id="p" type="number" inputmode="decimal" value="${prefill.p ?? ""}"></div>
        <div class="field"><label>Carbos (g)</label><input id="c" type="number" inputmode="decimal" value="${prefill.c ?? ""}"></div>
        <div class="field"><label>Grasas (g)</label><input id="f" type="number" inputmode="decimal" value="${prefill.f ?? ""}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>Porción (opcional)</label><input id="u" placeholder="unidad, plato…"></div>
        <div class="field"><label>Gramos por porción</label><input id="ug" type="number" inputmode="decimal"></div>
      </div>
      ${prefill.code ? `<p class="small muted">Código de barras: ${esc(prefill.code)}</p>` : ""}
    </div>
    <div class="dialog-actions"><button class="btn text" id="cancel">Cancelar</button><button class="btn filled" id="ok">Guardar</button></div>`);
  $("#cancel", el).onclick = close;
  $("#ok", el).onclick = () => {
    const v = (id) => parseFloat($("#" + id, el).value);
    const name = $("#n", el).value.trim();
    if (!name || isNaN(v("k"))) return snack("Pon al menos nombre y calorías");
    const ug = v("ug");
    const food = {
      id: "c" + uid(), name, brand: $("#b", el).value.trim(), emoji: "⭐",
      kcal: v("k"), p: v("p") || 0, c: v("c") || 0, f: v("f") || 0,
      unit: ug > 0 ? ($("#u", el).value.trim() || "porción") : null, unitG: ug > 0 ? ug : null,
      code: prefill.code || null, source: "custom",
    };
    state.custom.unshift(food); save(); close();
    openFood(food);
  };
}

// ================= CÓDIGO DE BARRAS =================
function openBarcode() {
  const wrap = document.createElement("div");
  wrap.className = "scanner";
  wrap.innerHTML = `
    <video playsinline muted></video>
    <div class="viewfinder"><i></i><i></i><i></i><i></i></div>
    <div class="top"><button class="icon-btn" id="x" aria-label="Cerrar"><span class="msr">close</span></button><h2>Escanear código de barras</h2></div>
    <div class="bottom"><p id="msg">Apunta al código de barras del envase</p>
      <form class="manual" id="mf"><input id="mc" inputmode="numeric" pattern="[0-9]*" placeholder="O escribe el código"><button class="btn filled">Buscar</button></form></div>`;
  layer.appendChild(wrap);
  let stop = () => {};
  const close = () => { stop(); wrap.remove(); };
  $("#x", wrap).onclick = close;

  const handle = async (code) => {
    stop();
    $("#msg", wrap).textContent = `Buscando ${code}…`;
    const custom = state.custom.find((f) => f.code === code);
    if (custom) { close(); return openFood(custom); }
    try {
      const food = await lookupBarcode(code);
      close();
      if (food) openFood(food);
      else {
        snack("Producto no encontrado. Puedes crearlo.");
        openCustom({ code });
      }
    } catch (e) {
      $("#msg", wrap).textContent = e.message;
    }
  };
  $("#mf", wrap).onsubmit = (e) => { e.preventDefault(); const c = $("#mc", wrap).value.trim(); if (c) handle(c); };
  startScanner($("video", wrap), handle, (err) => ($("#msg", wrap).textContent = err)).then((s) => {
    if (!wrap.isConnected) s(); else stop = s;
  });
}

// ================= IA (Gemini) =================
function openAI({ text } = {}) {
  if (!state.ai.key) {
    const { el, close } = openDialog(`<div class="dialog-body"><h2><span class="gem">Escáner con IA</span></h2>
      <p>Para analizar fotos de comida, Cal Counter usa <b>Gemini</b> de Google con tu propia clave gratuita.</p>
      <ol class="muted" style="padding-left:18px">
        <li>Entra en <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a></li>
        <li>Pulsa <b>Create API key</b> y cópiala</li>
        <li>Pégala aquí. Se guarda solo en este dispositivo.</li>
      </ol>
      <div class="field"><label>Clave de API de Gemini</label><input id="k" type="password" placeholder="AIza…" autocomplete="off"></div></div>
      <div class="dialog-actions"><button class="btn text" id="c">Ahora no</button><button class="btn filled" id="ok">Guardar</button></div>`);
    $("#c", el).onclick = close;
    $("#ok", el).onclick = () => {
      const k = $("#k", el).value.trim();
      if (!k) return;
      state.ai.key = k; save(); close(); openAI({ text });
    };
    return;
  }
  if (text) return runAI({ text });
  openCamera();
}

// Cámara propia de la app para hacer la foto del plato (sin abrir la del sistema).
function pickFromGallery(onDone) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*";
  inp.onchange = async () => {
    const file = inp.files?.[0];
    if (!file) return;
    try { onDone(await imageToB64(file)); } catch (e) { snack(e.message); }
  };
  inp.click();
}
function openCamera() {
  const wrap = document.createElement("div");
  wrap.className = "scanner camera";
  wrap.innerHTML = `
    <video playsinline muted autoplay></video>
    <div class="cam-frame"><i></i><i></i><i></i><i></i></div>
    <div class="top"><button class="icon-btn" id="x" aria-label="Cerrar"><span class="msr">close</span></button><h2>Foto del plato</h2>
      <span class="ai-chip"><span class="msr">auto_awesome</span>IA</span></div>
    <div class="bottom">
      <p id="msg">Encuadra todo el plato desde arriba</p>
      <div class="cam-bar">
        <button class="cam-side" id="gal" aria-label="Elegir de la galería"><span class="msr">image</span></button>
        <button class="shutter" id="shot" aria-label="Hacer foto"><i></i></button>
        <button class="cam-side" id="flip" aria-label="Cambiar de cámara"><span class="msr">flip</span></button>
      </div>
    </div>`;
  layer.appendChild(wrap);
  const video = $("video", wrap);
  let stream = null, facing = "environment";
  const stop = () => stream?.getTracks().forEach((t) => t.stop());
  const close = () => { stop(); animateOut(wrap); };
  const start = async () => {
    stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      video.srcObject = stream;
      await video.play();
    } catch (e) {
      $("#msg", wrap).textContent = e?.name === "NotAllowedError" ? "Permiso de cámara denegado. Elige una foto de la galería." : "No se pudo abrir la cámara. Elige una foto de la galería.";
      $("#shot", wrap).disabled = true;
    }
  };
  $("#x", wrap).onclick = close;
  $("#flip", wrap).onclick = () => { facing = facing === "environment" ? "user" : "environment"; start(); };
  $("#gal", wrap).onclick = () => pickFromGallery((img) => { close(); runAI(img); });
  $("#shot", wrap).onclick = () => {
    if (!video.videoWidth) return;
    const s = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(video.videoWidth * s); c.height = Math.round(video.videoHeight * s);
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/jpeg", 0.82);
    wrap.classList.add("snap");
    navigator.vibrate?.(30);
    setTimeout(() => { close(); runAI({ url, b64: url.split(",")[1] }); }, 180);
  };
  start();
}

async function runAI({ url, b64, text }) {
  const meal = ui.meal || defaultMeal();
  const el = document.createElement("div");
  el.className = "sheet";
  el.style.zIndex = 65;
  el.innerHTML = `<div class="sheet-inner">
    <div class="sheet-head"><button class="icon-btn" id="x"><span class="msr">close</span></button><h2><span class="gem">Análisis con IA</span></h2></div>
    <div class="sheet-body" id="body">
      ${url ? `<div class="ai-hero"><img src="${url}" alt="Tu comida"><div class="shimmer"></div></div>` : `<div class="card"><span class="muted small">Tu descripción</span><p style="margin:4px 0 0">${esc(text)}</p></div>`}
      <div class="empty"><div class="spinner" style="margin:0 auto 12px"></div>Gemini está identificando los alimentos…</div>
    </div>
    <div class="sheet-foot hidden" id="foot"></div></div>`;
  layer.appendChild(el);
  $("#x", el).onclick = () => animateOut(el);
  const body = $("#body", el);

  let data;
  try {
    data = await analyzeFood({ key: state.ai.key, model: state.ai.model, imageB64: b64, text });
  } catch (e) {
    body.querySelector(".shimmer")?.remove();
    body.querySelector(".empty").outerHTML = `<div class="banner warn"><span class="msr">error</span><div>${esc(e.message)}</div></div>
      <button class="btn tonal block" id="retry">Reintentar</button>`;
    $("#retry", body).onclick = () => { el.remove(); runAI({ url, b64, text }); };
    return;
  }
  body.querySelector(".shimmer")?.remove();
  if (!data.items.length) {
    body.querySelector(".empty").innerHTML = `<span class="msr">no_food</span>No he encontrado comida en la imagen. Prueba con otra foto.`;
    return;
  }

  const checked = data.items.map(() => true);
  const paint = () => {
    const sel = data.items.filter((_, i) => checked[i]);
    const t = sel.reduce((a, it) => { const n = nutrients(it, it.grams); a.kcal += n.kcal; a.p += n.p; a.c += n.c; a.f += n.f; return a; }, { kcal: 0, p: 0, c: 0, f: 0 });
    $("#tot", el).innerHTML = `<div class="nut k"><b>${fmt(t.kcal)}</b><span>kcal</span></div><div class="nut p"><b>${r0(t.p)}</b><span>Prot.</span></div>
      <div class="nut c"><b>${r0(t.c)}</b><span>Carbos</span></div><div class="nut f"><b>${r0(t.f)}</b><span>Grasas</span></div>`;
    $("#add", el).disabled = !sel.length;
  };
  body.querySelector(".empty").outerHTML = `
    <h2 style="margin:16px 4px 0;font-size:20px">${esc(data.dish || "Tu plato")}</h2>
    <div class="nut-grid" id="tot"></div>
    <div class="small muted" style="margin:10px 4px 6px">¿La ración es más grande o más pequeña? Ajusta todo de golpe:</div>
    <div class="chips" id="mult">${[0.75, 1, 1.25, 1.5, 2].map((m) => `<button class="chip ${m === 1 ? "on" : ""}" data-m="${m}">×${String(m).replace(".", ",")}</button>`).join("")}</div>
    <div class="list">${data.items.map((it, i) => `
      <div class="ai-item"><input type="checkbox" class="check" checked data-ck="${i}" aria-label="Incluir ${esc(it.name)}">
        <div style="min-width:0"><div class="name">${esc(it.emoji)} ${esc(it.name)}<span class="conf">${esc(it.confidence)}</span></div>
          <div class="meta small muted" id="m${i}"></div></div>
        <label style="display:flex;align-items:center;gap:4px"><input type="number" inputmode="decimal" value="${it.grams}" data-g="${i}"> g</label></div>`).join("")}</div>
    ${data.notes ? `<div class="banner"><span class="msr">info</span><div>${esc(data.notes)}</div></div>` : ""}
    <p class="small muted" style="text-align:center">Estimación orientativa. Ajusta los gramos si hace falta.</p>`;
  const meta = (i) => { const it = data.items[i]; const n = nutrients(it, it.grams); $("#m" + i, el).textContent = `${fmt(n.kcal)} kcal · P ${r0(n.p)} · C ${r0(n.c)} · G ${r0(n.f)}`; };
  data.items.forEach((_, i) => meta(i));
  body.querySelectorAll("[data-ck]").forEach((c) => (c.onchange = () => { checked[+c.dataset.ck] = c.checked; paint(); }));
  body.querySelectorAll("[data-g]").forEach((g) => (g.oninput = () => { data.items[+g.dataset.g].grams = parseFloat(g.value) || 0; meta(+g.dataset.g); paint(); }));
  const base = data.items.map((it) => it.grams);
  body.querySelectorAll("[data-m]").forEach((btn) => (btn.onclick = () => {
    const m = +btn.dataset.m;
    body.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === btn));
    data.items.forEach((it, i) => { it.grams = Math.round(base[i] * m); $(`[data-g="${i}"]`, body).value = it.grams; meta(i); });
    paint();
  }));

  const foot = $("#foot", el);
  foot.classList.remove("hidden");
  foot.innerHTML = `<button class="btn text" id="cancel">Descartar</button><button class="btn filled" id="add"><span class="msr">add</span>Añadir a ${MEALS.find((m) => m.id === meal).name}</button>`;
  $("#cancel", el).onclick = () => animateOut(el);
  $("#add", el).onclick = () => {
    let n = 0;
    data.items.forEach((it, i) => {
      if (!checked[i] || !(it.grams > 0)) return;
      ui.flash.add(addEntry(ui.date, meal, { id: "ai" + uid(), name: it.name, emoji: it.emoji, kcal: it.kcal, p: it.p, c: it.c, f: it.f, unit: null, unitG: null, source: "ai" }, it.grams).id);
      n++;
    });
    closeLayer(); render();
    snack(`${n} alimento${n > 1 ? "s" : ""} añadido${n > 1 ? "s" : ""} con IA`);
  };
  paint();
}

// ================= PROGRESO =================
function renderProgress() {
  const g = state.goals;
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(dayKey(), i - 6));
  const data = days.map((k) => ({ k, t: totals(state.days[k]?.entries || []) }));
  const logged = data.filter((d) => d.t.kcal > 0);
  const avg = (key) => (logged.length ? logged.reduce((a, d) => a + d.t[key], 0) / logged.length : 0);
  const max = Math.max(g.kcal * 1.25, ...data.map((d) => d.t.kcal));

  let streak = 0;
  for (let k = dayKey(); state.days[k]?.entries.length; k = shiftDate(k, -1)) streak++;

  const ws = [...state.weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  let chart = `<div class="empty" style="padding:16px">Registra tu peso para ver la evolución.</div>`;
  if (ws.length >= 2) {
    const min = Math.min(...ws.map((w) => w.kg)) - 1, mx = Math.max(...ws.map((w) => w.kg)) + 1;
    const pts = ws.map((w, i) => [10 + (i / (ws.length - 1)) * 300, 10 + (1 - (w.kg - min) / (mx - min)) * 100]);
    const path = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    chart = `<svg class="weight-chart" viewBox="0 0 320 120" preserveAspectRatio="none">
      <path class="area" d="${path} L310 120 L10 120 Z" fill="var(--primary)" opacity=".12"/>
      <path class="draw" pathLength="1" d="${path}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      ${pts.map((p, i) => `<circle class="dot" style="--i:${i}" cx="${p[0]}" cy="${p[1]}" r="3" fill="var(--primary)" vector-effect="non-scaling-stroke"/>`).join("")}</svg>`;
  }
  const last = ws.at(-1), first = ws[0];

  view.innerHTML = `<div class="fade-in">
    <div class="date-row"><h1>Progreso</h1></div>
    <section class="card">
      <div class="card-title"><h2>Últimos 7 días</h2><span class="muted small">kcal</span></div>
      <div class="bars">
        <div class="goal-line" style="bottom:${(g.kcal / max) * 100}%"><span>Objetivo ${fmt(g.kcal)}</span></div>
        ${data.map((d, i) => `<div style="--i:${i}" class="b ${d.t.kcal > g.kcal * 1.05 ? "over" : ""} ${d.k === dayKey() ? "today" : ""}">
          <i style="height:${(d.t.kcal / max) * 100}%"></i></div>`).join("")}
      </div>
      <div class="bar-labels">${data.map((d) => `<span>${new Date(d.k + "T12:00").toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>`).join("")}</div>
    </section>
    <section class="card"><div class="kpis">
      <div class="kpi"><b>${fmt(avg("kcal"))}</b><span>kcal de media</span></div>
      <div class="kpi"><b>${r0(avg("p"))} g</b><span>proteína media</span></div>
      <div class="kpi"><b>${streak} 🔥</b><span>días seguidos</span></div>
    </div></section>
    <section class="card">
      <div class="card-title"><h2>Peso</h2><span class="muted">${last ? `${r1(last.kg)} kg${first !== last ? ` · ${last.kg - first.kg > 0 ? "+" : ""}${r1(last.kg - first.kg)} kg` : ""}` : ""}</span></div>
      ${chart}
      <form id="wf" style="display:flex;gap:8px;margin-top:12px">
        <div class="field" style="flex:1;margin:0"><input id="wkg" type="number" step="0.1" inputmode="decimal" placeholder="Peso de hoy (kg)" value="${state.weights.find((w) => w.date === dayKey())?.kg ?? ""}"></div>
        <button class="btn filled" style="height:48px">Guardar</button>
      </form>
    </section>
  </div>`;
  $("#wf").onsubmit = (e) => {
    e.preventDefault();
    const kg = parseFloat($("#wkg").value);
    if (!(kg > 20 && kg < 400)) return snack("Peso no válido");
    state.weights = state.weights.filter((w) => w.date !== dayKey());
    state.weights.push({ date: dayKey(), kg });
    if (state.profile) {
      state.profile.weight = kg;
      if (state.autoGoals) Object.assign(state.goals, computeGoals(state.profile));
    }
    save(); renderProgress(); snack("Peso guardado");
  };
}

// ================= AJUSTES =================
// Editar o quitar una comida fija. Los cambios también se aplican a la de hoy.
function openFixed(f) {
  if (!f) return;
  let meal = f.meal;
  const days = [...fixedDays(f)];
  const { el, close } = openDialog(`
    <div class="dialog-body">
      <div style="display:flex;gap:12px;align-items:center">${thumb(f.food)}
        <div style="min-width:0"><h2 style="margin:0">${esc(f.food.name)}</h2><div class="small muted">Comida fija diaria</div></div></div>
      <div class="field"><label>Cantidad (g)</label><input id="fg" type="number" inputmode="decimal" min="0" step="any" value="${r1(f.grams)}"></div>
      <div class="field"><label>Comida</label>
        <div class="seg">${MEALS.map((m) => `<button data-m="${m.id}" class="${m.id === meal ? "on" : ""}">${m.name}</button>`).join("")}</div></div>
      <div class="field"><label>Días</label><div class="rep-days" id="fdays">${dayPicker(days)}<span class="small muted" id="fdl">${daysLabel(days)}</span></div></div>
      <p class="small muted" style="margin:0" id="fk"></p>
    </div>
    <div class="dialog-actions">
      <button class="btn text danger" id="del"><span class="msr">delete</span>Quitar</button><span style="flex:1"></span>
      <button class="btn text" id="cancel">Cancelar</button><button class="btn filled" id="ok">Guardar</button>
    </div>`);
  const fk = () => ($("#fk", el).textContent = `${fmt(nutrients(f.food, parseFloat($("#fg", el).value) || 0).kcal)} kcal cada vez`);
  $("#fg", el).oninput = fk; fk();
  el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { meal = b.dataset.m; el.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("on", x === b)); }));
  wireDays($("#fdays", el), days, () => ($("#fdl", el).textContent = daysLabel(days)));
  const todayEntry = () => getDay(dayKey()).entries.find((e) => e.fixed === f.id);
  $("#cancel", el).onclick = close;
  $("#ok", el).onclick = () => {
    const g = parseFloat($("#fg", el).value) || 0;
    if (!(g > 0)) return snack("Indica una cantidad");
    f.grams = g; f.meal = meal; f.days = [...days];
    const e = todayEntry(); if (e) { e.grams = g; e.meal = meal; }
    save(); close(); render(); snack("Comida fija actualizada");
  };
  $("#del", el).onclick = () => {
    const i = state.fixed.indexOf(f);
    state.fixed.splice(i, 1); save(); close(); render();
    snack("Ya no se añadirá sola", "Deshacer", () => { state.fixed.splice(i, 0, f); save(); render(); });
  };
}

function renderSettings() {
  const p = state.profile || { name: "", sex: "m", age: 25, height: 175, weight: 70, activity: 1.55, goal: "keep" };
  const g = state.goals;
  const customModel = !AI_MODELS.some((m) => m.v === state.ai.model);
  view.innerHTML = `<div class="fade-in">
    <div class="date-row"><h1>Ajustes</h1></div>
    <form id="pf" class="card">
      <div class="card-title"><h2>Perfil</h2></div>
      <div class="field"><label>Nombre</label><input id="name" value="${esc(p.name)}" placeholder="Tu nombre"></div>
      <div class="field"><label>Sexo</label><div class="seg" id="sex">
        <button type="button" data-v="m" class="${p.sex === "m" ? "on" : ""}">Hombre</button>
        <button type="button" data-v="f" class="${p.sex === "f" ? "on" : ""}">Mujer</button></div></div>
      <div class="grid3">
        <div class="field"><label>Edad</label><input id="age" type="number" inputmode="numeric" value="${p.age}"></div>
        <div class="field"><label>Altura (cm)</label><input id="height" type="number" inputmode="numeric" value="${p.height}"></div>
        <div class="field"><label>Peso (kg)</label><input id="weight" type="number" step="0.1" inputmode="decimal" value="${p.weight}"></div>
      </div>
      <div class="field"><label>Actividad física</label><select id="activity">${ACTIVITY.map((a) => `<option value="${a.v}" ${a.v == p.activity ? "selected" : ""}>${a.t}</option>`).join("")}</select></div>
      <div class="field"><label>Objetivo</label><select id="goal">${GOALS.map((a) => `<option value="${a.v}" ${a.v === p.goal ? "selected" : ""}>${a.t}</option>`).join("")}</select></div>
      <button class="btn filled block">Calcular y guardar</button>
    </form>

    <form id="gf" class="card">
      <div class="card-title"><h2>Objetivos diarios</h2>
        <label class="small muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" class="switch" id="auto" ${state.autoGoals ? "checked" : ""}> Automático</label></div>
      ${state.profile && g.tdee ? `<p class="small muted" style="margin-top:0">Metabolismo basal ${fmt(g.bmr)} kcal · Gasto diario ${fmt(g.tdee)} kcal</p>` : ""}
      <div class="grid2">
        <div class="field"><label>Calorías</label><input id="gk" type="number" value="${g.kcal}" ${state.autoGoals ? "disabled" : ""}></div>
        <div class="field"><label>Agua (vasos de 250 ml)</label><input id="gw" type="number" value="${g.water}"></div>
      </div>
      <div class="grid3">
        <div class="field"><label>Proteínas (g)</label><input id="gp" type="number" value="${g.p}" ${state.autoGoals ? "disabled" : ""}></div>
        <div class="field"><label>Carbos (g)</label><input id="gc" type="number" value="${g.c}" ${state.autoGoals ? "disabled" : ""}></div>
        <div class="field"><label>Grasas (g)</label><input id="gfat" type="number" value="${g.f}" ${state.autoGoals ? "disabled" : ""}></div>
      </div>
      <button class="btn tonal block">Guardar objetivos</button>
    </form>

    <section class="card">
      <div class="card-title"><h2>Comidas fijas diarias</h2><span class="small muted">${state.fixed.length ? state.fixed.length + (state.fixed.length === 1 ? " comida" : " comidas") : ""}</span></div>
      <p class="small muted" style="margin-top:0">Lo que comes siempre (el café del desayuno, el batido…) se añade solo a tu diario los días que elijas.</p>
      ${state.fixed.length ? `<div class="fixed-list">${MEALS.map((m) => state.fixed.filter((f) => f.meal === m.id).map((f) =>
        `<button class="row" data-fixed="${f.id}">${thumb(f.food)}<div class="grow"><div class="name">${esc(f.food.name)}</div>
          <div class="meta">${m.name} · ${portionText(f.food, f.grams)}</div><div class="meta"><span class="msr fixed-ic">repeat</span>${daysLabel(f.days)}</div></div><span class="kcal">${fmt(nutrients(f.food, f.grams).kcal)}</span></button>`).join("")).join("")}</div>` : ""}
      <button type="button" class="btn tonal block" id="addFixed"><span class="msr">add</span>Añadir comida fija</button>
    </section>

    <form id="af" class="card">
      <div class="card-title"><h2><span class="gem">IA · Gemini</span></h2><span class="small muted">${state.ai.key ? "✅ Configurada" : "Sin configurar"}</span></div>
      <p class="small muted" style="margin-top:0">Clave gratuita de <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>. Se guarda solo en este dispositivo y solo se usa cuando escaneas una foto.</p>
      <div class="field"><label>Clave de API</label><input id="akey" type="password" value="${esc(state.ai.key)}" placeholder="AIza…" autocomplete="off"></div>
      <div class="field"><label>Modelo</label><select id="amodel">
        ${AI_MODELS.map((m) => `<option value="${m.v}" ${m.v === state.ai.model ? "selected" : ""}>${m.t}</option>`).join("")}
        <option value="__custom" ${customModel ? "selected" : ""}>Otro…</option></select></div>
      <div class="field ${customModel ? "" : "hidden"}" id="customWrap"><label>Nombre del modelo</label><input id="acustom" value="${customModel ? esc(state.ai.model) : ""}" placeholder="gemini-…"></div>
      <div style="display:flex;gap:8px"><button type="button" class="btn outlined" id="atest">Probar</button><button class="btn tonal" style="flex:1">Guardar</button></div>
    </form>

    <section class="card">
      <div class="card-title"><h2>Datos</h2></div>
      <p class="small muted" style="margin-top:0">Todo se guarda en tu dispositivo. Haz copias de seguridad de vez en cuando.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn outlined" id="exp"><span class="msr">download</span>Exportar</button>
        <button class="btn outlined" id="imp"><span class="msr">upload</span>Importar</button>
        <button class="btn text danger" id="wipe"><span class="msr">delete_forever</span>Borrar todo</button>
      </div>
    </section>
    <p class="small muted" style="text-align:center">Cal Counter v0.1 · Datos de productos: Open Food Facts (ODbL)</p>
  </div>`;

  let sex = p.sex;
  view.querySelectorAll("#sex button").forEach((b) => (b.onclick = () => { sex = b.dataset.v; view.querySelectorAll("#sex button").forEach((x) => x.classList.toggle("on", x === b)); }));
  $("#pf").onsubmit = (e) => {
    e.preventDefault();
    const np = { name: $("#name").value.trim(), sex, age: +$("#age").value, height: +$("#height").value, weight: +$("#weight").value, activity: +$("#activity").value, goal: $("#goal").value };
    if (!(np.age > 10 && np.height > 100 && np.weight > 20)) return snack("Revisa edad, altura y peso");
    state.profile = np;
    if (!state.weights.some((w) => w.date === dayKey())) state.weights.push({ date: dayKey(), kg: np.weight });
    state.autoGoals = true;
    state.goals = computeGoals(np);
    save(); render(); snack(`Objetivo: ${fmt(state.goals.kcal)} kcal al día`);
  };
  $("#auto").onchange = (e) => {
    state.autoGoals = e.target.checked;
    if (state.autoGoals && state.profile) state.goals = computeGoals(state.profile);
    save(); renderSettings();
  };
  $("#gf").onsubmit = (e) => {
    e.preventDefault();
    state.goals.water = Math.max(1, +$("#gw").value || 8);
    if (!state.autoGoals) Object.assign(state.goals, { kcal: +$("#gk").value || 2000, p: +$("#gp").value || 0, c: +$("#gc").value || 0, f: +$("#gfat").value || 0 });
    save(); snack("Objetivos guardados");
  };
  $("#addFixed").onclick = () => openAdd(defaultMeal(), { fixed: true });
  view.querySelectorAll("[data-fixed]").forEach((b) => (b.onclick = () => openFixed(state.fixed.find((f) => f.id === b.dataset.fixed))));
  $("#amodel").onchange = (e) => $("#customWrap").classList.toggle("hidden", e.target.value !== "__custom");
  const readAI = () => ({ key: $("#akey").value.trim(), model: $("#amodel").value === "__custom" ? $("#acustom").value.trim() : $("#amodel").value });
  $("#af").onsubmit = (e) => { e.preventDefault(); state.ai = readAI(); save(); renderSettings(); snack("Ajustes de IA guardados"); };
  $("#atest").onclick = async () => {
    const ai = readAI();
    $("#atest").textContent = "Probando…";
    try {
      const r = await analyzeFood({ ...ai, text: "una manzana mediana" });
      snack(`✅ Funciona: ${r.items[0]?.name || "ok"}`);
    } catch (err) { snack(err.message); }
    $("#atest").textContent = "Probar";
  };
  $("#exp").onclick = () => {
    const { ai, ...data } = state; // la clave de API no se exporta
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = `cal-counter-${dayKey()}.json`;
    a.click();
  };
  $("#imp").onclick = () => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json";
    inp.onchange = async () => {
      try {
        const d = JSON.parse(await inp.files[0].text());
        if (!d.days) throw 0;
        Object.assign(state, d); save(); render(); snack("Datos importados");
      } catch { snack("Archivo no válido"); }
    };
    inp.click();
  };
  $("#wipe").onclick = () => {
    const { el, close } = openDialog(`<div class="dialog-body"><h2>¿Borrar todos los datos?</h2><p class="muted">Se eliminarán tu diario, perfil, pesos y alimentos creados de este dispositivo. No se puede deshacer.</p></div>
      <div class="dialog-actions"><button class="btn text" id="c">Cancelar</button><button class="btn filled" id="ok" style="background:var(--error)">Borrar</button></div>`);
    $("#c", el).onclick = close;
    $("#ok", el).onclick = () => { localStorage.removeItem("bocado:v1"); location.reload(); };
  };
}

// ---------- arranque ----------
hydrateIcons(document);
enhanceSelects(document);
new MutationObserver((muts) => {
  for (const m of muts) m.addedNodes.forEach((n) => { if (n.nodeType === 1) { hydrateIcons(n); enhanceSelects(n); } });
}).observe(document.body, { childList: true, subtree: true });
const splash = $("#splash");
if (splash) setTimeout(() => splash.remove(), reduceMotion ? 0 : 2200);
setNavIndicator();
// Si la app se queda abierta y cambia el día, al volver salta a hoy (y añade las comidas fijas).
let lastToday = dayKey();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || dayKey() === lastToday) return;
  if (ui.date === lastToday) ui.date = dayKey();
  lastToday = dayKey();
  ui.anim = true; render();
});
window.addEventListener("scroll", () => $(".topbar").classList.toggle("scrolled", scrollY > 8), { passive: true });
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const last = layer.lastElementChild;
  if (!last) return;
  if (last.classList.contains("scanner")) last.querySelector("#x").click();
  else if (last.querySelector(".dialog")) last.remove();
  else closeLayer();
});
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
render();
