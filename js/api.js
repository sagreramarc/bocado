// Servicios externos: Open Food Facts (gratis, sin clave) y Gemini (Google AI Studio, capa gratuita).

const OFF_FIELDS = "code,product_name,product_name_es,brands,nutriments,serving_quantity,image_front_small_url";

function fromOFF(p) {
  const n = p.nutriments || {};
  let kcal = n["energy-kcal_100g"];
  if (kcal == null && n["energy_100g"] != null) kcal = n["energy_100g"] / 4.184; // kJ -> kcal
  if (kcal == null) return null;
  const name = (p.product_name_es || p.product_name || "").trim();
  if (!name) return null;
  const serving = parseFloat(p.serving_quantity);
  return {
    id: "off" + p.code,
    code: p.code,
    name,
    brand: (p.brands || "").split(",")[0].trim(),
    emoji: "🏷️",
    img: p.image_front_small_url || null,
    kcal: +kcal || 0,
    p: +n.proteins_100g || 0,
    c: +n.carbohydrates_100g || 0,
    f: +n.fat_100g || 0,
    unit: serving > 0 ? "porción" : null,
    unitG: serving > 0 ? serving : null,
    source: "off",
  };
}

export async function lookupBarcode(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`);
  if (!r.ok && r.status !== 404) throw new Error("No se pudo conectar con Open Food Facts");
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  return fromOFF({ ...j.product, code: j.product.code || code });
}

export async function searchOFF(q, signal) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=24&lc=es&cc=es&fields=${OFF_FIELDS}`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error("Open Food Facts no responde (" + r.status + ")");
  const j = await r.json();
  return (j.products || []).map(fromOFF).filter(Boolean);
}

// ---------------- Gemini ----------------

export const AI_MODELS = [
  { v: "gemini-3.5-flash-lite", t: "Gemini 3.5 Flash-Lite (recomendado)" },
  { v: "gemini-3.5-flash", t: "Gemini 3.5 Flash (más preciso, menos cuota)" },
];

const SCHEMA = {
  type: "OBJECT",
  properties: {
    dish: { type: "STRING", description: "Nombre corto del plato en español" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING", description: "Alimento en español" },
          emoji: { type: "STRING" },
          grams: { type: "NUMBER", description: "Cantidad estimada en gramos" },
          kcal_100g: { type: "NUMBER" },
          protein_100g: { type: "NUMBER" },
          carbs_100g: { type: "NUMBER" },
          fat_100g: { type: "NUMBER" },
          confidence: { type: "STRING", enum: ["alta", "media", "baja"] },
        },
        required: ["name", "grams", "kcal_100g", "protein_100g", "carbs_100g", "fat_100g", "confidence"],
      },
    },
    notes: { type: "STRING", description: "Advertencias breves, p. ej. aceite oculto" },
  },
  required: ["dish", "items"],
};

const PROMPT = `Eres un nutricionista experto. Identifica cada alimento ${"{SRC}"} y estima su peso en gramos
usando referencias visuales (tamaño del plato, cubiertos, manos). Da valores nutricionales por 100 g
basados en tablas estándar (BEDCA/USDA), considerando el método de cocinado y el aceite probable.
Separa los componentes (p. ej. arroz, pollo, salsa) en elementos distintos. Si no hay comida, devuelve items vacío.
Responde solo con el JSON pedido, en español.`;

export async function analyzeFood({ key, model, imageB64, text }) {
  if (!key) throw new Error("Falta la clave de la API de Gemini (Ajustes → IA).");
  const parts = [{ text: PROMPT.replace("{SRC}", imageB64 ? "visible en la foto" : "descrito por el usuario") + (text ? `\nContexto del usuario: ${text}` : "") }];
  if (imageB64) parts.push({ inline_data: { mime_type: "image/jpeg", data: imageB64 } });

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseSchema: SCHEMA },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = j.error?.message || r.statusText;
    if (r.status === 429) throw new Error("Has llegado al límite gratuito de Gemini por ahora. Prueba en un minuto o vuelve a intentarlo más tarde.");
    if (r.status === 400 && /API key/i.test(msg)) throw new Error("La clave de Gemini no es válida.");
    if (r.status === 404) throw new Error(`El modelo "${model}" no existe o no está disponible. Cámbialo en Ajustes.`);
    throw new Error("Gemini: " + msg);
  }
  const txt = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  let data;
  try { data = JSON.parse(txt.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")); } catch { throw new Error("La IA devolvió una respuesta que no se pudo leer."); }
  data.items = (data.items || []).map((it) => ({
    name: it.name,
    emoji: it.emoji || "🍽️",
    grams: Math.max(1, Math.round(it.grams || 100)),
    kcal: +it.kcal_100g || 0,
    p: +it.protein_100g || 0,
    c: +it.carbs_100g || 0,
    f: +it.fat_100g || 0,
    confidence: it.confidence || "media",
  }));
  return data;
}

// Reduce la foto a ~1024 px en JPEG: menos tokens y más rápido.
export function imageToB64(file, max = 1024) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL("image/jpeg", 0.82);
      URL.revokeObjectURL(img.src);
      res({ url, b64: url.split(",")[1] });
    };
    img.onerror = () => rej(new Error("No se pudo leer la imagen"));
    img.src = URL.createObjectURL(file);
  });
}
