// Base de alimentos genéricos. Valores por 100 g (o 100 ml), aproximados a partir
// de tablas de composición públicas (BEDCA / USDA). Campos:
// [nombre, emoji, kcal, proteína, carbohidratos, grasa, unidad?, gramos por unidad?]
const RAW = [
  // Cereales, pan y derivados
  ["Pan blanco", "🍞", 265, 9, 49, 3.2, "rebanada", 30],
  ["Pan integral", "🍞", 247, 13, 41, 3.4, "rebanada", 30],
  ["Barra de pan (baguette)", "🥖", 274, 9.4, 55, 1.6, "trozo", 60],
  ["Pan de molde", "🍞", 260, 8, 48, 4, "rebanada", 25],
  ["Tostadas (pan tostado)", "🍞", 407, 12, 72, 7, "unidad", 8],
  ["Copos de avena", "🥣", 379, 13, 67, 6.5, "taza", 40],
  ["Arroz blanco cocido", "🍚", 130, 2.7, 28, 0.3, "plato", 180],
  ["Arroz integral cocido", "🍚", 123, 2.7, 26, 1, "plato", 180],
  ["Pasta cocida", "🍝", 158, 5.8, 31, 0.9, "plato", 200],
  ["Pasta integral cocida", "🍝", 149, 6, 30, 1.7, "plato", 200],
  ["Quinoa cocida", "🥗", 120, 4.4, 21, 1.9, "taza", 185],
  ["Cuscús cocido", "🥗", 112, 3.8, 23, 0.2, "taza", 160],
  ["Cereales de desayuno (corn flakes)", "🥣", 357, 7.5, 84, 0.4, "bol", 30],
  ["Muesli", "🥣", 367, 10, 66, 6, "bol", 50],
  ["Tortilla de trigo (wrap)", "🌯", 310, 8, 51, 8, "unidad", 60],
  ["Galletas María", "🍪", 436, 7, 75, 12, "unidad", 6],
  ["Croissant", "🥐", 406, 8, 46, 21, "unidad", 60],
  ["Magdalena", "🧁", 420, 6, 52, 21, "unidad", 30],
  ["Tortitas de arroz", "🍘", 387, 8, 81, 2.8, "unidad", 9],
  ["Patata cocida", "🥔", 87, 1.9, 20, 0.1, "unidad", 170],
  ["Patatas fritas (caseras)", "🍟", 312, 3.4, 41, 15, "ración", 150],
  ["Boniato asado", "🍠", 90, 2, 21, 0.2, "unidad", 200],

  // Proteínas: carnes, pescados, huevos
  ["Pechuga de pollo a la plancha", "🍗", 165, 31, 0, 3.6, "filete", 150],
  ["Muslo de pollo asado", "🍗", 209, 26, 0, 11, "unidad", 120],
  ["Pechuga de pavo", "🦃", 135, 30, 0, 1, "filete", 150],
  ["Fiambre de pavo", "🦃", 104, 18, 2, 2.5, "loncha", 15],
  ["Ternera magra a la plancha", "🥩", 187, 29, 0, 7.6, "filete", 150],
  ["Carne picada de vacuno", "🥩", 250, 26, 0, 15, "ración", 125],
  ["Lomo de cerdo", "🥩", 175, 29, 0, 6, "filete", 150],
  ["Hamburguesa de ternera", "🍔", 254, 17, 1, 20, "unidad", 120],
  ["Jamón serrano", "🥓", 241, 31, 0, 13, "loncha", 15],
  ["Jamón cocido (york)", "🥓", 126, 19, 1.5, 5, "loncha", 15],
  ["Chorizo", "🌭", 455, 24, 2, 38, "loncha", 8],
  ["Salchicha frankfurt", "🌭", 290, 12, 3, 26, "unidad", 50],
  ["Bacon", "🥓", 541, 37, 1.4, 42, "loncha", 10],
  ["Huevo", "🥚", 143, 12.6, 0.7, 9.5, "unidad", 55],
  ["Clara de huevo", "🥚", 52, 11, 0.7, 0.2, "unidad", 33],
  ["Huevo frito", "🍳", 196, 13.6, 0.8, 15, "unidad", 60],
  ["Tortilla de patatas", "🍳", 190, 6.5, 14, 12, "porción", 150],
  ["Salmón", "🐟", 208, 20, 0, 13, "filete", 150],
  ["Atún al natural (lata)", "🐟", 116, 26, 0, 1, "lata", 56],
  ["Atún en aceite (escurrido)", "🐟", 198, 29, 0, 8, "lata", 56],
  ["Merluza", "🐟", 86, 17, 0, 1.8, "filete", 150],
  ["Bacalao", "🐟", 82, 18, 0, 0.7, "filete", 150],
  ["Sardinas en aceite", "🐟", 208, 25, 0, 11, "lata", 85],
  ["Gambas / langostinos", "🦐", 99, 24, 0.2, 0.3, "ración", 100],
  ["Calamares a la romana", "🦑", 175, 15, 8, 9, "ración", 150],
  ["Tofu", "🧈", 144, 15, 3, 8.7, "ración", 100],
  ["Seitán", "🌾", 370, 75, 14, 1.9, "ración", 100],
  ["Proteína whey (polvo)", "💪", 400, 80, 8, 6, "cacito", 30],

  // Lácteos
  ["Leche entera", "🥛", 64, 3.2, 4.7, 3.6, "vaso", 250],
  ["Leche semidesnatada", "🥛", 47, 3.3, 4.8, 1.6, "vaso", 250],
  ["Leche desnatada", "🥛", 35, 3.4, 5, 0.1, "vaso", 250],
  ["Bebida de avena", "🥛", 46, 0.5, 7, 1.5, "vaso", 250],
  ["Bebida de soja", "🥛", 39, 3.3, 2.5, 1.8, "vaso", 250],
  ["Yogur natural", "🥄", 61, 3.5, 4.7, 3.3, "unidad", 125],
  ["Yogur griego natural", "🥄", 115, 6.5, 4, 8.5, "unidad", 125],
  ["Yogur proteico (tipo skyr)", "🥄", 63, 11, 4, 0.2, "unidad", 150],
  ["Queso fresco batido 0%", "🥄", 46, 8, 3.5, 0.1, "cucharada", 30],
  ["Queso fresco (tipo Burgos)", "🧀", 174, 12, 3, 13, "ración", 60],
  ["Queso curado", "🧀", 400, 26, 0.5, 33, "loncha", 15],
  ["Queso mozzarella", "🧀", 280, 22, 2.2, 20, "ración", 60],
  ["Requesón / cottage", "🧀", 98, 11, 3.4, 4.3, "ración", 100],
  ["Mantequilla", "🧈", 717, 0.9, 0.1, 81, "porción", 10],
  ["Nata para cocinar", "🥛", 195, 2.5, 4, 18, "cucharada", 15],

  // Frutas
  ["Plátano", "🍌", 89, 1.1, 23, 0.3, "unidad", 120],
  ["Manzana", "🍎", 52, 0.3, 14, 0.2, "unidad", 180],
  ["Naranja", "🍊", 47, 0.9, 12, 0.1, "unidad", 160],
  ["Mandarina", "🍊", 53, 0.8, 13, 0.3, "unidad", 75],
  ["Pera", "🍐", 57, 0.4, 15, 0.1, "unidad", 170],
  ["Fresas", "🍓", 32, 0.7, 7.7, 0.3, "taza", 150],
  ["Uvas", "🍇", 69, 0.7, 18, 0.2, "racimo", 120],
  ["Sandía", "🍉", 30, 0.6, 7.6, 0.2, "tajada", 300],
  ["Melón", "🍈", 34, 0.8, 8, 0.2, "tajada", 200],
  ["Piña", "🍍", 50, 0.5, 13, 0.1, "rodaja", 80],
  ["Kiwi", "🥝", 61, 1.1, 15, 0.5, "unidad", 75],
  ["Melocotón", "🍑", 39, 0.9, 10, 0.3, "unidad", 150],
  ["Arándanos", "🫐", 57, 0.7, 14, 0.3, "puñado", 50],
  ["Mango", "🥭", 60, 0.8, 15, 0.4, "unidad", 200],
  ["Aguacate", "🥑", 160, 2, 8.5, 14.7, "unidad", 150],
  ["Dátiles", "🌴", 282, 2.5, 75, 0.4, "unidad", 8],
  ["Pasas", "🍇", 299, 3.1, 79, 0.5, "puñado", 30],

  // Verduras y hortalizas
  ["Tomate", "🍅", 18, 0.9, 3.9, 0.2, "unidad", 120],
  ["Lechuga", "🥬", 15, 1.4, 2.9, 0.2, "plato", 80],
  ["Espinacas", "🥬", 23, 2.9, 3.6, 0.4, "plato", 100],
  ["Brócoli", "🥦", 34, 2.8, 7, 0.4, "ración", 150],
  ["Zanahoria", "🥕", 41, 0.9, 10, 0.2, "unidad", 70],
  ["Pepino", "🥒", 15, 0.7, 3.6, 0.1, "unidad", 200],
  ["Calabacín", "🥒", 17, 1.2, 3.1, 0.3, "unidad", 200],
  ["Pimiento rojo", "🫑", 31, 1, 6, 0.3, "unidad", 150],
  ["Cebolla", "🧅", 40, 1.1, 9.3, 0.1, "unidad", 110],
  ["Champiñones", "🍄", 22, 3.1, 3.3, 0.3, "ración", 100],
  ["Judías verdes", "🫛", 31, 1.8, 7, 0.2, "ración", 150],
  ["Berenjena", "🍆", 25, 1, 6, 0.2, "unidad", 250],
  ["Coliflor", "🥦", 25, 1.9, 5, 0.3, "ración", 150],
  ["Maíz dulce", "🌽", 86, 3.3, 19, 1.4, "lata", 140],
  ["Ensalada mixta", "🥗", 25, 1.3, 4, 0.3, "plato", 200],
  ["Gazpacho", "🍅", 45, 0.8, 4, 3, "vaso", 250],

  // Legumbres
  ["Garbanzos cocidos", "🫘", 164, 8.9, 27, 2.6, "plato", 200],
  ["Lentejas cocidas", "🫘", 116, 9, 20, 0.4, "plato", 200],
  ["Alubias cocidas", "🫘", 127, 8.7, 23, 0.5, "plato", 200],
  ["Hummus", "🫘", 166, 8, 14, 9.6, "cucharada", 30],
  ["Edamame", "🫛", 121, 12, 9, 5, "ración", 100],

  // Frutos secos, grasas y semillas
  ["Aceite de oliva", "🫒", 884, 0, 0, 100, "cucharada", 10],
  ["Almendras", "🌰", 579, 21, 22, 50, "puñado", 30],
  ["Nueces", "🌰", 654, 15, 14, 65, "puñado", 30],
  ["Cacahuetes", "🥜", 567, 26, 16, 49, "puñado", 30],
  ["Crema de cacahuete", "🥜", 588, 25, 20, 50, "cucharada", 16],
  ["Anacardos", "🌰", 553, 18, 30, 44, "puñado", 30],
  ["Semillas de chía", "🌱", 486, 17, 42, 31, "cucharada", 12],
  ["Aceitunas", "🫒", 145, 1, 3.8, 15, "unidad", 4],

  // Platos y comida rápida
  ["Paella de marisco", "🥘", 158, 8, 20, 5, "plato", 300],
  ["Pizza margarita", "🍕", 266, 11, 33, 10, "porción", 110],
  ["Hamburguesa completa", "🍔", 254, 13, 24, 12, "unidad", 220],
  ["Kebab (pan de pita)", "🥙", 215, 12, 19, 10, "unidad", 350],
  ["Sushi (nigiri / maki)", "🍣", 150, 6, 28, 1.5, "pieza", 30],
  ["Macarrones con tomate", "🍝", 140, 5, 24, 3, "plato", 300],
  ["Lasaña de carne", "🍝", 165, 9, 15, 7.5, "porción", 300],
  ["Croquetas de jamón", "🧆", 245, 8, 22, 14, "unidad", 30],
  ["Bocadillo de jamón", "🥪", 265, 14, 36, 7, "unidad", 180],
  ["Sándwich mixto", "🥪", 270, 14, 27, 12, "unidad", 130],
  ["Burrito", "🌯", 206, 9, 25, 7.5, "unidad", 250],
  ["Ensalada César", "🥗", 127, 7, 6, 8.5, "plato", 250],

  // Dulces, snacks y bebidas
  ["Chocolate negro 70%", "🍫", 598, 7.8, 46, 43, "onza", 10],
  ["Chocolate con leche", "🍫", 535, 7.7, 59, 30, "onza", 10],
  ["Patatas fritas de bolsa", "🥔", 536, 7, 53, 34, "bolsa", 40],
  ["Helado", "🍨", 207, 3.5, 24, 11, "bola", 70],
  ["Miel", "🍯", 304, 0.3, 82, 0, "cucharada", 21],
  ["Azúcar", "🍬", 400, 0, 100, 0, "cucharadita", 5],
  ["Mermelada", "🍓", 250, 0.4, 62, 0.1, "cucharada", 20],
  ["Crema de cacao (tipo Nutella)", "🍫", 539, 6.3, 57, 31, "cucharada", 15],
  ["Barrita de cereales", "🍫", 400, 6, 68, 12, "unidad", 25],
  ["Palomitas", "🍿", 387, 13, 78, 4.5, "bol", 30],
  ["Café solo", "☕", 2, 0.1, 0, 0, "taza", 60],
  ["Café con leche", "☕", 40, 2.2, 3, 2, "taza", 200],
  ["Zumo de naranja", "🧃", 45, 0.7, 10, 0.2, "vaso", 200],
  ["Refresco de cola", "🥤", 42, 0, 10.6, 0, "lata", 330],
  ["Refresco de cola zero", "🥤", 0.3, 0, 0, 0, "lata", 330],
  ["Cerveza", "🍺", 43, 0.5, 3.6, 0, "caña", 200],
  ["Vino tinto", "🍷", 85, 0.1, 2.6, 0, "copa", 150],
  ["Bebida isotónica", "🥤", 26, 0, 6.4, 0, "botella", 500],
];

export const FOODS = RAW.map(([name, emoji, kcal, p, c, f, unit, unitG], i) => ({
  id: "g" + i,
  name, emoji, kcal, p, c, f,
  unit: unit || null,
  unitG: unitG || null,
  source: "base",
}));

// Normaliza texto para buscar sin tildes ni mayúsculas.
export const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function searchLocal(query, extra = []) {
  const q = norm(query).trim();
  const pool = [...extra, ...FOODS];
  if (!q) return [];
  const words = q.split(/\s+/);
  return pool
    .map((f) => {
      const n = norm(f.name + " " + (f.brand || ""));
      if (!words.every((w) => n.includes(w))) return null;
      const score = (n.startsWith(q) ? 0 : 1) + (n.split(" ").some((t) => t.startsWith(words[0])) ? 0 : 1) + n.length / 100;
      return { f, score };
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .slice(0, 40)
    .map((x) => x.f);
}
