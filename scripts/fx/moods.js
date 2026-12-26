/* Interface — 1.39 : les ambiances et les transitions de scène, toutes réglées d'avance (on choisit un nom et une force).
 * light : heure ou lumière ; fx : météo ; look : finition de 0 à 100 ; dernières couleurs : la pastille de la liste. */
export const MOODS = [
  ["Nature", [
    ["", "Naturel", "", "", {}, "#8fa6b8,#d9d3c3"], ["clair", "Plein soleil", "", "", { rays: 65, bloom: 55, vig: 25 }, "#7db7e8,#fff1c4"], ["poussiere", "Poussière dorée", "", "dust", { rays: 75, bloom: 50 }, "#b89a5e,#fff0c9"], ["petales", "Pétales", "", "petals", { bloom: 50 }, "#c98fa6,#ffe3ea"], ["feuilles", "Feuilles mortes", "gold", "leaves", { light: 55, rays: 50 }, "#8a4b22,#f0b252"], ["lucioles", "Lucioles", "dusk", "fireflies", { light: 85, bloom: 60, fog: 15 }, "#23343a,#c9e85e"]]],
  ["Heures", [
    ["aube", "Aube", "dawn", "", { rays: 55, bloom: 50, fog: 12 }, "#5d6a94,#ffc7a8"], ["brumeux", "Matin brumeux", "dawn", "mist", { fog: 50, rays: 60, bloom: 50 }, "#8d9bb0,#f6e4d6"], ["doree", "Heure dorée", "gold", "dust", { rays: 80, bloom: 60, depth: 55 }, "#a8642a,#ffd98a"], ["crepuscule", "Crépuscule", "dusk", "", { bloom: 55, rays: 40 }, "#3a2550,#ee8f86"], ["nuit", "Nuit claire", "night", "", { bloom: 60, rays: 15, vig: 55 }, "#0d1a3a,#7d9ad8"], ["lanternes", "Nuit aux lanternes", "night", "fireflies", { bloom: 90, rays: 25, fog: 18, vig: 60 }, "#0f1a35,#ffc46b"]]],
  ["Temps", [
    ["averse", "Averse", "cold", "rain", { light: 80, wet: 80, fog: 35, rays: 8 }, "#3f5566,#a9c3d3"], ["orage", "Orage", "night", "storm", { light: 72, wet: 95, fog: 38, rays: 0, vig: 62 }, "#141d30,#9fb7e6"], ["neige", "Neige", "cold", "snow", { fog: 35, bloom: 50, rays: 25 }, "#7f9cb8,#ffffff"], ["blizzard", "Blizzard", "cold", "snow", { fx: 100, fog: 78, bloom: 40, rays: 0, light: 100, vig: 30 }, "#a5b8c9,#f4f9ff"], ["brouillard", "Brouillard épais", "", "mist", { fog: 82, rays: 20, vig: 45 }, "#77848c,#d6dcdf"], ["canicule", "Canicule", "gold", "dust", { light: 90, rays: 90, bloom: 80, vig: 20 }, "#c47a2c,#fff3cf"]]],
  ["Drame", [
    ["incendie", "Incendie", "fire", "embers", { fog: 35, bloom: 75, rays: 50, vig: 60 }, "#4a1206,#ff8a3c"], ["cendres", "Cendres", "noir", "ash", { light: 60, fog: 45, vig: 60, rays: 10 }, "#3a3735,#a49d96"], ["sang", "Lune de sang", "blood", "", { bloom: 60, fog: 25, vig: 70 }, "#2a0508,#e2434a"], ["maudit", "Maudit", "eerie", "ash", { fog: 58, vig: 78, rays: 12 }, "#0f2a1c,#7fe0a0"], ["glacial", "Froid mortel", "cold", "mist", { fog: 40, vig: 65, rays: 0, bloom: 30 }, "#1f3a52,#b7dcf2"], ["veille", "Avant la tempête", "dusk", "mist", { light: 55, fog: 45, vig: 60, rays: 5 }, "#2c2f45,#a99ab8"]]],
  ["Esprit", [
    ["songe", "Songe", "dream", "petals", { bloom: 92, rays: 55, fog: 18, vig: 25 }, "#8f7fc0,#fff0ff"], ["souvenir", "Souvenir", "noir", "dust", { grain: 60, vig: 72, bloom: 55 }, "#2b2b2b,#d9d6d0"], ["celeste", "Céleste", "dream", "dust", { bloom: 85, rays: 95, fog: 10, vig: 20 }, "#8fa8e0,#fffbe6"], ["vision", "Vision", "eerie", "fireflies", { light: 60, bloom: 85, fog: 30, vig: 65 }, "#14322e,#9ff0d8"]]]
];
const BY = new Map(MOODS.flatMap(([, L]) => L.map(m => [m[0], m]))); const K = { soft: .55, "": 1, strong: 1.4 };
export const moodName = s => BY.get(s?.mood || "")?.[1] || "Naturel";
const DEF = { rays: 40, bloom: 40, fog: 0, wet: 0, vig: 40, grain: 0, light: 100, fx: 75 };
/** { mood, power } → { light, fx, look } ; null = aucun effet */
export function moodOf(o) {
  if (!o || o.mood === undefined || o.mood === null || o.mood === 'aucune') return null; const m = BY.get(o.mood); if (!m) return null;
  const k = K[o.power || ''] || 1, L = { ...DEF, ...m[4] }; for (const n of ['rays', 'bloom', 'fog', 'wet']) L[n] = Math.min(100, L[n] * k); L.fx *= k; L.light = Math.min(100, L.light * (k < 1 ? .6 : k > 1 ? 1.15 : .92)); return { light: m[2], fx: m[3], look: L };
}
export const POWERS = { soft: 'Légère', '': 'Normale', strong: 'Forte' };
/* clé → [nom, numéro dans wipe.js, attente mini avant de s'ouvrir (s), couleurs de la pastille] */
export const WIPES = { aucune: ['Aucune', 0, 0, '#2a2f45,#2a2f45'], fondu: ['Fondu', 1, .1, '#3a4364,#c9d2ea'], brume: ['Brume', 2, .25, '#66727d,#e3e9ee'], lumiere: ['Lumière', 3, .1, '#d9a94a,#fff6dc'], encre: ['Encre', 4, .1, '#07080d,#4b5270'], verre: ['Éclats de verre', 5, .3, '#5d88a6,#e7f6ff'], portail: ['Portail', 6, .15, '#241b4d,#a98bff'], noir: ['Voile noir', 7, .6, '#000000,#23252e'], glisse: ['Glissement', 8, .05, '#26304d,#7f9ad6'] };
export const SPEEDS = { lente: ['Lente', 2.5], normale: ['Normale', 1.6], rapide: ['Rapide', .9] };
