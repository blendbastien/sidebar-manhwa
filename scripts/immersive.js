/* Interface - Manhwa 1.33 — mode immersif : d'un geste, on cache les outils de gauche, la liste des joueurs, la barre latérale de droite
 * (chat compris), la barre de macros et la navigation des scènes. Il ne reste que la scène (et les portraits, les notifications…).
 * Réglage par personne (MJ comme joueur), gardé dans la partie. Trois façons de basculer : le raccourci clavier (Alt + I, modifiable),
 * la petite languette au bord de l'écran, ou la case « Mode immersif » dans la configuration. */
const MOD = "sidebar-manhwa";
const get = (k, d) => { try { return game.settings.get(MOD, k); } catch (e) { return d; } };
/* 1.34 : le MJ peut imposer le mode immersif aux joueurs (réglage du monde) ; lui-même n'est jamais concerné */
export const isForced = () => !game.user?.isGM && !!get("immersiveForce", false);
export const isImmersive = () => isForced() || !!get("immersive", false);
export async function setImmersive(on) { try { await game.settings.set(MOD, "immersive", !!on); } catch (e) { console.warn(MOD, "mode immersif", e); } }
export const toggleImmersive = () => { if (isForced()) { ui.notifications?.info("Le mode immersif est imposé par le MJ."); return; } return setImmersive(!isImmersive()); };

function apply() {
  const on = isImmersive(); const b = document.body; if (!b) return;
  b.classList.toggle("sbm-immersive", on); b.classList.toggle("sbm-immersive-hz", on && !!get("immersiveHz", false)); b.classList.toggle("sbm-immersive-menu", on && !!get("immersiveMenu", false));
  let t = document.getElementById("sbm-immersive-tab");
  if (!get("immersiveTab", true) || isForced()) { t?.remove(); return; }
  if (!t) { t = document.createElement("a"); t.id = "sbm-immersive-tab"; t.addEventListener("click", ev => { ev.preventDefault(); toggleImmersive(); }); b.appendChild(t); }
  t.classList.toggle("on", on); t.dataset.tooltip = on ? "Quitter le mode immersif" : "Mode immersif : ne garder que la scène"; t.dataset.tooltipDirection = "RIGHT";
  t.innerHTML = `<i class="fa-solid ${on ? "fa-eye" : "fa-eye-slash"}"></i>`;
}

Hooks.once("init", () => {
  const U = (k, o) => game.settings.register(MOD, k, { scope: "user", config: true, type: Boolean, onChange: () => apply(), ...o });
  U("immersive", { name: "Mode immersif", hint: "Cache les outils de gauche, la liste des joueurs, la barre latérale de droite (chat compris), la barre de macros et la navigation des scènes. Raccourci : Alt + I (modifiable dans les commandes).", default: false });
  U("immersiveHz", { name: "Mode immersif : cacher aussi la barre Horlogia", default: false });
  U("immersiveMenu", { name: "Mode immersif : cacher aussi la barre du Menu de jeu", default: false });
  game.settings.register(MOD, "immersiveForce", { name: "Mode immersif : l'imposer aux joueurs", hint: "Les joueurs restent en mode immersif (ils ne peuvent plus en sortir, la languette disparaît chez eux). Le MJ n'est pas concerné. Les options « cacher aussi la barre Horlogia / du Menu » restent celles de chaque joueur.", scope: "world", config: true, type: Boolean, default: false, onChange: () => apply() });
  U("immersiveTab", { name: "Languette du mode immersif", hint: "Petit bouton au bord gauche de l'écran pour entrer dans le mode immersif et en sortir.", default: true });
  try { game.keybindings.register(MOD, "immersive", { name: "Mode immersif (basculer)", hint: "Cache ou remontre l'interface autour de la scène.", editable: [{ key: "KeyI", modifiers: ["Alt"] }], onDown: () => { toggleImmersive(); return true; }, restricted: false }); } catch (e) { console.debug(MOD, e); }
});
Hooks.once("ready", () => { apply(); const m = game.modules.get(MOD); if (m) m.immersive = { toggle: toggleImmersive, set: setImmersive, on: isImmersive, forced: isForced, force: on => game.user.isGM ? game.settings.set(MOD, "immersiveForce", !!on) : null }; });
