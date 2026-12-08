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
    scale: { type: "STRING", description: "Referencias de tamaño usadas: diámetro estimado del plato/bol, cubiertos, manos" },
    dish: { type: "STRING", description: "Nombre corto del plato en español" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING", description: "Alimento en español, indicando cómo está cocinado" },
          emoji: { type: "STRING" },
          portion: { type: "STRING", description: "Razonamiento breve del tamaño: volumen u objetos de referencia -> gramos" },
          grams: { type: "NUMBER", description: "Peso estimado en gramos, ya cocinado y tal como se sirve" },
          kcal_100g: { type: "NUMBER", description: "kcal por 100 g del alimento cocinado/preparado, no en crudo" },
          protein_100g: { type: "NUMBER" },
          carbs_100g: { type: "NUMBER" },
          fat_100g: { type: "NUMBER" },
          confidence: { type: "STRING", enum: ["alta", "media", "baja"] },
        },
        required: ["name", "portion", "grams", "kcal_100g", "protein_100g", "carbs_100g", "fat_100g", "confidence"],
        propertyOrdering: ["name", "emoji", "portion", "grams", "kcal_100g", "protein_100g", "carbs_100g", "fat_100g", "confidence"],
      },
    },
    notes: { type: "STRING", description: "Advertencias breves, p. ej. aceite oculto" },
  },
  required: ["scale", "dish", "items"],
  propertyOrdering: ["scale", "dish", "items", "notes"],
};

const PROMPT = `Eres un nutricionista deportivo experto en estimar raciones a partir de fotos. Identifica cada alimento {SRC}.

Para estimar los gramos:
1. Fija primero la escala: un plato llano típico mide 26-28 cm, uno de postre 20 cm, un bol 15-16 cm, un tenedor 19 cm, una mano adulta unos 18 cm.
2. Estima el volumen de cada alimento (superficie que ocupa x altura del montón) y conviértelo a peso con su densidad. Fíjate en la altura: los montones suelen ser más altos de lo que parecen en una foto cenital.
3. Ten en cuenta que los modelos de visión tienden a QUEDARSE CORTOS con las raciones. Si dudas entre dos cantidades, elige la mayor. Una ración normal de restaurante o casera en España es generosa.
Referencias: plato lleno de pasta o arroz cocido 250-350 g; filete de pollo 150-200 g; hamburguesa de restaurante con pan 250-350 g; ración de patatas fritas 150-200 g; pizza mediana entera 500-600 g.

Para las calorías:
- Usa valores del alimento COCINADO y tal como se sirve (BEDCA/USDA), nunca en crudo ni versiones "light" salvo que se vea claramente.
- El aceite, la mantequilla, las salsas y los aliños casi nunca se ven pero casi siempre están: añade un elemento aparte "Aceite de oliva" con los gramos probables (salteado 10-15 g, frito o rebozado 15-25 g, ensalada aliñada 10-15 g) salvo que sea claramente al vapor, hervido o a la plancha sin grasa.
- Separa los componentes (p. ej. arroz, pollo, salsa, pan) en elementos distintos.
- Si es comida rápida o de restaurante, usa los valores de ese tipo de producto, que son más calóricos que los caseros.

Si no hay comida, devuelve items vacío. Responde solo con el JSON pedido, en español.`;

export async function analyzeFood({ key, model, imageB64, text }) {
  if (!key) throw new Error("Falta la clave de la API de Gemini (Ajustes → IA).");
  const parts = [{ text: PROMPT.replace("{SRC}", imageB64 ? "visible en la foto" : "que describe el usuario (si no da cantidades, asume raciones normales tirando a generosas)") + (text ? `\nContexto del usuario: ${text}` : "") }];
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

// Reduce la foto a ~1280 px en JPEG: menos tokens y más rápido.
export function imageToB64(file, max = 1280) {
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
