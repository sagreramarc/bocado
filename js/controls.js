// Controles propios: sustituyen los <select> del navegador por un selector
// integrado (hoja inferior con la estética de la app). El <select> original se
// queda oculto y sigue siendo la fuente del valor, así el resto del código no cambia.
import { svgIcon } from "./icons.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function enhanceSelects(root = document) {
  const sels = root.querySelectorAll ? root.querySelectorAll("select:not([data-enh])") : [];
  sels.forEach((sel) => {
    sel.dataset.enh = "1";
    sel.classList.add("native-hidden");
    sel.tabIndex = -1;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sel-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    const label = sel.closest(".field")?.querySelector("label")?.textContent || "Elegir";
    const paint = () => {
      btn.innerHTML = `<span class="sel-val">${esc(sel.selectedOptions[0]?.textContent || "")}</span>${svgIcon("chevron_down")}`;
    };
    paint();
    sel.addEventListener("change", paint);
    btn.onclick = () => openPicker(label, sel, paint);
    sel.after(btn);
  });
}

function openPicker(title, sel, paint) {
  const wrap = document.createElement("div");
  wrap.className = "picker-wrap";
  wrap.innerHTML = `<div class="scrim"></div>
    <div class="picker" role="listbox" aria-label="${esc(title)}">
      <div class="picker-grab"></div>
      <h3>${esc(title)}</h3>
      <div class="picker-list">${[...sel.options].map((o, i) => `
        <button type="button" class="picker-opt ${o.selected ? "on" : ""}" data-i="${i}" role="option" aria-selected="${o.selected}" style="--i:${i}">
          <span>${esc(o.textContent)}</span><span class="tick">${svgIcon("check")}</span>
        </button>`).join("")}</div>
    </div>`;
  document.body.appendChild(wrap);
  const close = () => {
    wrap.classList.add("out");
    setTimeout(() => wrap.remove(), 220);
  };
  wrap.querySelector(".scrim").onclick = close;
  wrap.querySelectorAll(".picker-opt").forEach((b) => (b.onclick = () => {
    const i = +b.dataset.i;
    wrap.querySelectorAll(".picker-opt").forEach((x) => x.classList.toggle("on", x === b));
    if (sel.selectedIndex !== i) {
      sel.selectedIndex = i;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    paint();
    navigator.vibrate?.(8);
    setTimeout(close, 120);
  }));
  const onKey = (e) => { if (e.key === "Escape") { close(); removeEventListener("keydown", onKey, true); e.stopPropagation(); } };
  addEventListener("keydown", onKey, true);
}
