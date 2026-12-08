// Iconos propios de Cal Counter (trazo redondeado, estilo GymLog).
// Se escriben como <span class="msr">nombre</span> y hydrateIcons() los cambia por SVG.
const I = {
  add: '<path d="M12 5v14M5 12h14"/>',
  add_circle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  arrow_back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  auto_awesome: '<path d="M11 3.5l1.9 4.6 4.6 1.9-4.6 1.9L11 16.5l-1.9-4.6L4.5 10l4.6-1.9z"/><path d="M18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
  barcode_scanner: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 8.5v7M11 8.5v7M14 8.5v7M16.5 8.5v7"/>',
  bookmark: '<path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z"/>',
  bookmark_add: '<path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1zM12 7.5v5M9.5 10h5"/>',
  chevron_left: '<path d="M15 5.5L8.5 12l6.5 6.5"/>',
  chevron_right: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
  chevron_down: '<path d="M6 9.5l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  delete: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  delete_forever: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  upload: '<path d="M12 15V4m0 0-4 4m4-4 4 4M5 20h14"/>',
  edit_note: '<path d="M4 6h11M4 11h8M4 16h5M13.5 20l.8-3.3 5.4-5.4a1.6 1.6 0 0 1 2.3 2.3l-5.4 5.4z"/>',
  error: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
  flag: '<path d="M5 21V4h11.5l-2.2 4 2.2 4H5"/>',
  grid_view: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  repeat: '<path d="M17 3.5l3 3-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12"/><path d="M7 20.5l-3-3 3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5M3.5 3.5v5h5M12 7.5V12l3 2"/>',
  local_fire_department: '<path d="M12 2.5c1 3.5-2 5.5-2 8.5 0 1.4.8 2.5 2 2.5s2-1 2-2.4c0-.9-.3-1.6-.6-2.3 2.6 1.3 4.6 4.1 4.6 6.7a6 6 0 0 1-12 0c0-4.6 4.6-7.2 6-13z"/>',
  menu_book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5zM5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5M9 7.5h6M9 11h4"/>',
  monitoring: '<path d="M4 16.5l5-5 4 4 7-7M15 8.5h5v5"/>',
  no_food: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  photo_camera: '<path d="M4.5 8h2.8l1.9-2.8h5.6L16.7 8h2.8A1.5 1.5 0 0 1 21 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-9A1.5 1.5 0 0 1 4.5 8z"/><circle cx="12" cy="13.8" r="3.6"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8 8.5"/>',
  flip: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>',
  restaurant: '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2.2 1.2-3.5 3.8-3.5 7.5H17"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  search_off: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.7 8.7l4.6 4.6M13.3 8.7l-4.6 4.6"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  water_drop: '<path d="M12 3.5c3.2 4.2 6 7.3 6 10.6a6 6 0 0 1-12 0c0-3.3 2.8-6.4 6-10.6z"/>',
  waving_hand: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8M9 9.8h.01M15 9.8h.01"/>',
  // comidas
  bakery_dining: '<path d="M5 9h11v4.5A5.5 5.5 0 0 1 10.5 19h0A5.5 5.5 0 0 1 5 13.5zM16 10.5h1.2a2.6 2.6 0 0 1 0 5.2H16M8 3.5v2.5M11 3v3M14 3.5v2.5"/>',
  lunch_dining: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0zM8 7.5c0-1.2 1.2-1.6 1.2-3M12 7.5c0-1.2 1.2-1.6 1.2-3M16 7.5c0-1.2 1.2-1.6 1.2-3"/>',
  nutrition: '<path d="M12 7.5c-1.6-1.3-5.2-1.4-6.5 1.6s-.4 6.6 1.4 9.1 3.6 2.6 5.1 1.7c1.5.9 3.3.8 5.1-1.7s2.7-6.1 1.4-9.1S13.6 6.2 12 7.5zM12 7.5c0-2.2 1-3.6 2.6-4.3"/>',
  dinner_dining: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
};

const FILLED = new Set(["water_drop", "local_fire_department"]);

export function svgIcon(name, filled = false) {
  const body = I[name] || I.info;
  const fill = filled && FILLED.has(name) ? "currentColor" : "none";
  return `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function hydrateIcons(root = document) {
  const list = root.querySelectorAll ? root.querySelectorAll(".msr:not([data-ic])") : [];
  const all = root.classList?.contains("msr") && !root.dataset.ic ? [root, ...list] : list;
  all.forEach((el) => {
    const name = el.textContent.trim();
    el.dataset.ic = name;
    el.innerHTML = svgIcon(name, el.classList.contains("fill"));
  });
}
