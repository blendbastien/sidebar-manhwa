/* Interface 1.32 — les préférences personnelles ne vivent plus dans le navigateur.
 * Avant : 33 réglages « client » rangés dans le stockage du navigateur → perdus dès que ce stockage est vidé,
 * que l'adresse de la partie change ou qu'on ouvre la partie depuis un autre navigateur.
 * Maintenant : réglages « utilisateur » de Foundry 13, enregistrés dans la partie et attachés au compte.
 * Reprise : au premier démarrage, chaque valeur encore présente dans le navigateur est recopiée dans la partie
 * (une seule fois, sans rien effacer du navigateur). Une valeur déjà enregistrée dans la partie n'est jamais écrasée. */
const ID = 'sidebar-manhwa';
export const PREF = 'user';

export async function migratePrefs() {
  let n = 0;
  try {
    const st = game.settings.storage.get('user'); if (!st?.getSetting) return 0;
    for (const s of game.settings.settings.values()) {
      if (s.namespace !== ID || s.scope !== 'user') continue;
      const full = `${ID}.${s.key}`; if (st.getSetting(full, game.user.id)) continue;
      const raw = localStorage.getItem(full); if (raw === null) continue;
      let v; try { v = JSON.parse(raw); } catch (e) { continue; }
      try { if (JSON.stringify(game.settings.get(ID, s.key)) === JSON.stringify(v)) continue; } catch (e) { continue; }   /* déjà la même valeur : rien à reprendre */
      try { await game.settings.set(ID, s.key, v); n++; } catch (e) { console.warn(`${ID} | préférence non reprise : ${s.key}`, e); }
    }
    if (n) console.info(`${ID} | ${n} préférence(s) reprise(s) du navigateur et enregistrée(s) dans la partie.`);
  } catch (e) { console.error(`${ID} | reprise des préférences`, e); }
  return n;
}
/* Les réglages repris sont lus par l'interface à des moments différents : un seul rechargement, juste après la reprise,
 * garantit que tout s'affiche avec les bonnes valeurs. Il n'a lieu qu'une fois (les valeurs sont ensuite dans la partie). */
Hooks.once('ready', async () => {
  const n = await migratePrefs(); if (!n) return;
  try { if (sessionStorage.getItem(`${ID}.prefsReload`)) return; sessionStorage.setItem(`${ID}.prefsReload`, '1'); } catch (e) { return; }
  ui.notifications.info(`Interface : ${n} préférence${n > 1 ? 's reprises' : ' reprise'} de ce navigateur et enregistrée${n > 1 ? 's' : ''} dans la partie. La page se recharge une fois.`);
  setTimeout(() => location.reload(), 1800);
});
