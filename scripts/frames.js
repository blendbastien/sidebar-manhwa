/* Apparence des dossiers du Journal. Les données fdecor des autres onglets sont conservées. */
const ID = 'sidebar-manhwa';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const FRAMES = {
  aucun: 'Aucun', or: 'Filigrane doré', miroir: 'Miroir', neon: 'Néon', neonvif: 'Néon vif', laurier: 'Laurier', sceau: 'Sceau royal', vitrail: 'Vitrail',
  runes: 'Runes', ronces: 'Ronces', chaines: 'Chaînes', cristal: 'Cristal', givre: 'Givre', flammes: 'Flammes', holo: 'Holographique', circuit: 'Circuits',
  artdeco: 'Art déco', constellation: 'Constellation', parchemin: 'Parchemin', sang: 'Sang', plumes: 'Plumes', os: 'Os', rouage: 'Rouages', vague: 'Vagues', pointilles: 'Pointillés'
};
export const frameKey = k => (FRAMES[k] ? k : 'aucun');
export const frameSpan = (k, color = '') => frameKey(k) === 'aucun' ? '' : `<span class="sbfr fr-${frameKey(k)}"${color ? ` style="--frc:${esc(color)}"` : ''}></span>`;

/** grille de choix d'un cadre (aperçus vivants) ; le choix est dans <input type="hidden" name="frame"> */
export function framePicker(cur, { color = '#8ec5ff', name = 'Dossier', auto = '' } = {}) {
  return `<div class="sbfr-pick" style="--fc:${esc(color)};--frc:${esc(color)}"><input type="hidden" name="frame" value="${esc(frameKey(cur))}">
    ${Object.entries(FRAMES).map(([k, v]) => `<a data-frame="${k}" class="${frameKey(cur) === k ? 'on' : ''}" title="${esc(v)}${k === auto ? ' (auto)' : ''}"><span class="sbfr-mini">${frameSpan(k)}<b>${esc(name)}</b></span><small>${esc(v)}${k === auto ? ' · auto' : ''}</small></a>`).join('')}</div>`;
}
/** branche la grille : clic = choix ; onPick(clé) pour un aperçu en direct */
export function bindFramePicker(root, onPick = null) {
  const box = root?.querySelector('.sbfr-pick'); if (!box || box.dataset.bound) return; box.dataset.bound = '1';
  box.addEventListener('click', ev => { const a = ev.target.closest('[data-frame]'); if (!a) return; ev.preventDefault();
    box.querySelectorAll('[data-frame]').forEach(x => x.classList.toggle('on', x === a)); box.querySelector('input[name="frame"]').value = a.dataset.frame; onPick?.(a.dataset.frame); });
}
export const setPickerColor = (root, c) => { const box = root?.querySelector('.sbfr-pick'); if (box) { box.style.setProperty('--fc', c); box.style.setProperty('--frc', c); } };

/* Réglages des dossiers du Journal */

const store = () => { try { return game.settings.get(ID, 'fdecor') || {}; } catch (e) { return {}; } };
const colorOf = f => f?.color?.css ?? (typeof f?.color === 'string' ? f.color : '') ?? '';
/** cadre et couleur d'un dossier (le cadre se transmet aux sous-dossiers qui n'en ont pas) */
export function folderLook(f, S = store()) {
  /* 1.35.2 : un dossier prend le cadre d'un parent seulement si ce parent a coché « Appliquer aux sous-dossiers » */
  let frame = S[f.id]?.frame || ''; if (!frame) for (let x = f.folder; x; x = x.folder) { const r = S[x.id]; if (r?.frame) { if (r.sub) frame = r.frame; break; } }
  const own = S[f.id] || {}; return { frame: frameKey(frame || 'aucun'), color: own.color || colorOf(f) || '', ownColor: !!own.color };
}
function paint(root) {
  if (!root?.querySelectorAll) return;
  const settings = store();
  if (!Object.keys(settings).length && !root.querySelector('[data-sbfrc]')) return;
  const codex = root.classList.contains('sbv');
  for (const li of root.querySelectorAll('li.directory-item.folder[data-folder-id]')) {
    const f = game.folders.get(li.dataset.folderId);
    if (!f || f.type !== 'JournalEntry') continue;
    const L = folderLook(f, settings);
    const frame = L.frame !== 'aucun' && !codex;
    if (!frame && !L.ownColor && !li.hasAttribute('data-sbfrc')) continue;
    const h = li.querySelector(':scope > header.folder-header');
    if (!h) continue;
    const old = h.querySelector(':scope > .sbfr');
    if (L.ownColor) {
      li.style.setProperty('--fc', L.color);
      h.style.setProperty('--fc', L.color);
    } else if (li.dataset.sbfrc === '1') {
      h.style.removeProperty('--fc');
      if (colorOf(f)) li.style.setProperty('--fc', colorOf(f));
      else li.style.removeProperty('--fc');
    }
    if (!frame) old?.remove();
    else if (!old?.classList.contains('fr-' + L.frame)) {
      old?.remove();
      h.insertAdjacentHTML('beforeend', frameSpan(L.frame, L.color || '#8ec5ff'));
    } else old.style.setProperty('--frc', L.color || '#8ec5ff');
    if (frame || L.ownColor) li.dataset.sbfrc = L.ownColor ? '1' : '0';
    else delete li.dataset.sbfrc;
  }
}
const pending = new Set();
function schedule(root) {
  if (!root || pending.has(root)) return;
  pending.add(root);
  requestAnimationFrame(() => { pending.delete(root); if (root.isConnected) paint(root); });
}
function repaintAll() {
  schedule(ui.journal?.element);
  for (const a of foundry.applications.instances?.values?.() ?? []) {
    if (a.options?.popOut && (a.documentName === 'JournalEntry' || /^journal/.test(a.id || ''))) schedule(a.element);
  }
}
Hooks.on('renderJournalDirectory', (app, html) => schedule(html instanceof HTMLElement ? html : html?.[0] ?? app.element));
Hooks.on('updateFolder', (f, changes) => {
  if (f.type === 'JournalEntry' && (!changes || 'color' in changes || 'folder' in changes)) repaintAll();
});

async function openFolderLook(f) {
  if (!game.user.isGM || f?.type !== 'JournalEntry') return; const S = store(); const own = S[f.id] || {}; const L = folderLook(f); const base = colorOf(f) || '#4a5a80';
  const inherited = !own.frame && L.frame !== 'aucun';
  const content = `<div class="sbm-panel sbfr-dlg"><p class="sbm-note">Cadre et couleur du dossier « ${esc(f.name)} ».${inherited ? ` Actuellement hérité : <b>${esc(FRAMES[L.frame])}</b>.` : ''}</p>
    <fieldset><legend>Couleur</legend><div class="sbm-grid2"><label class="sbm-cb"><input type="checkbox" name="auto" ${own.color ? '' : 'checked'}> Couleur du dossier (Foundry)</label><label>Couleur<input type="color" name="color" value="${esc(own.color || base)}" ${own.color ? '' : 'disabled'}></label></div></fieldset>
    <fieldset><legend>Cadre</legend><label class="sbm-cb"><input type="checkbox" name="inherit" ${own.frame ? '' : 'checked'}> Celui du dossier parent (ou aucun)</label><label class="sbm-cb"><input type="checkbox" name="sub" ${own.sub ? 'checked' : ''}> Appliquer aussi aux sous-dossiers</label>${framePicker(own.frame || L.frame, { color: own.color || base, name: f.name })}</fieldset></div>`;
  const res = await foundry.applications.api.DialogV2.wait({ window: { title: `Cadre · ${f.name}`, icon: 'fa-solid fa-border-all' }, classes: ['sbm-dialog', 'sbfr-dialog'], position: { width: 640 }, content, rejectClose: false,
    buttons: [{ action: 'save', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: (ev, btn) => { const fm = btn.form.elements; return { color: fm.auto.checked ? '' : fm.color.value, frame: fm.inherit.checked ? '' : fm.frame.value, sub: fm.sub.checked }; } },
      { action: 'cancel', label: 'Annuler', icon: 'fa-solid fa-xmark' }],
    render: (ev, dlg) => { const el = dlg.element; const fm = el.querySelector('form') || el; const auto = el.querySelector('[name="auto"]'), col = el.querySelector('[name="color"]'), inh = el.querySelector('[name="inherit"]');
      auto.addEventListener('change', () => { col.disabled = auto.checked; setPickerColor(el, auto.checked ? base : col.value); });
      col.addEventListener('input', () => setPickerColor(el, col.value));
      bindFramePicker(el, () => { inh.checked = false; }); } });
  if (!res || typeof res !== 'object') return;
  const all = foundry.utils.deepClone(store()); const v = {}; if (res.color) v.color = res.color; if (res.frame) v.frame = res.frame; if (res.frame && res.sub) v.sub = true;
  if (Object.keys(v).length) all[f.id] = v; else delete all[f.id];
  await game.settings.set(ID, 'fdecor', all);
}
Hooks.on('getFolderContextOptions', (app, opts) => {
  const dn = app?.documentName ?? app?.constructor?.documentName ?? app?.collection?.documentName; if (dn !== 'JournalEntry') return;
  if (opts.some(o => o.sbfr)) return;
  opts.push({ sbfr: true, name: 'Apparence du dossier…', icon: '<i class="fa-solid fa-border-all"></i>', condition: () => game.user.isGM,
    callback: li => { const el = li instanceof HTMLElement ? li : li?.[0]; openFolderLook(game.folders.get(el?.closest('[data-folder-id]')?.dataset.folderId)); } });
});
Hooks.once('init', () => {
  game.settings.register(ID, 'fdecor', { scope: 'world', config: false, type: Object, default: {}, onChange: () => repaintAll() });
});
globalThis.SidebarManhwaFrames = { FRAMES, folderLook, open: openFolderLook };
