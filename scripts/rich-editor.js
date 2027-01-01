/* Sidebar Manhwa 1.37 — ÉDITEUR DE TEXTE DES HANDOUTS, sur le modèle de celui du Background de la fiche de personnage.
 * Toute la mise en forme du texte est DANS l'éditeur, au fil de la sélection : style du paragraphe (titres, citation, encadré, secret),
 * police (33, mêmes groupes que le Background), taille, gras / italique / souligné / barré, couleur, surlignage, néon, dégradé,
 * alignement, listes, séparateur, image, « texte normal ». Zone éditable simple (pas ProseMirror) : le HTML est gardé tel quel.
 * Un ancien texte (écrit avec l'éditeur d'origine) s'ouvre sans rien perdre : titres, listes, tableaux, liens @UUID, blocs secrets.
 * Glisser un acteur, un objet ou un journal dans le texte y pose un lien @UUID. Collage avec mise en forme ou en texte brut.
 * 1.38 : séparateurs à variantes posés dans le texte, mots cliquables (bulle au survol, épinglée au clic, texte + lien vers un document),
 * palette de couleurs (48 teintes, clic droit = ses nuances de la plus claire à la plus foncée, plus un choix libre), dégradé à deux couleurs
 * et six formes, barre d'outils en couleurs. Sans sélection, une police / taille / couleur s'applique à ce qu'on tape ensuite.
 * editorHTML(nom, html, options) · bindPops(racine) · bindEditors(racine) · editorValue(racine, nom) · loadFontsIn(html) · cleanHTML(html). */
import { pastedHTML } from './handout-paste.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ED_FONTS = [['Livre', ['Cormorant Garamond', 'EB Garamond', 'Lora', 'Crimson Text', 'Spectral', 'Merriweather', 'Playfair Display', 'Libre Baskerville']],
  ['Titres', ['Cinzel', 'Cinzel Decorative', 'Orbitron', 'Audiowide', 'Bebas Neue', 'Oswald', 'Exo 2', 'Rajdhani']],
  ['Fantasy', ['Uncial Antiqua', 'MedievalSharp', 'Pirata One', 'IM Fell English', 'Metamorphous', 'Almendra']],
  ['Manuscrite', ['Caveat', 'Kalam', 'Dancing Script', 'Great Vibes', 'Satisfy', 'Indie Flower']],
  ['Technique', ['Share Tech Mono', 'Courier Prime', 'Special Elite', 'VT323', 'Press Start 2P']]];
export const ED_GRADS = [['Feu', '#ffd23d, #ff6a1f, #ff2d55'], ['Or', '#fff3b0, #ffc63d, #b8860b'], ['Glace', '#e8fbff, #7fdcff, #3c7bff'], ['Aurore', '#5effc8, #3ccbff, #b46bff'], ['Sang', '#ff8a8a, #d0102a, #5a0010'], ['Néon rose', '#ff4fd8, #b46bff'], ['Toxique', '#d4ff3d, #3dff8a'], ['Cosmos', '#3c7bff, #b46bff, #ff4fd8']];
const FONT_SET = new Set(ED_FONTS.flatMap(g => g[1]));
export function loadFont(f) { if (!FONT_SET.has(f)) return; const id = `sbe-font-${f.replace(/\W+/g, '-')}`; if (document.getElementById(id)) return;
  const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}&display=swap`; document.head.append(l); }
export function loadFontsIn(html) {
  for (const m of String(html || '').matchAll(/font-family:\s*(?:&quot;|["'])?([^,;"'&<>]+)/gi)) loadFont(m[1].trim());
}
export const ED_HRS = { line: 'Trait fin', fade: 'Trait fondu', double: 'Double trait', diamond: 'Losange', stars: 'Trois étoiles', dots: 'Points', fleuron: 'Fleuron' };
const GT = { h: ['Gauche → droite', (a, b) => `linear-gradient(90deg, ${a}, ${b})`], v: ['Haut → bas', (a, b) => `linear-gradient(180deg, ${a}, ${b})`], d1: ['Diagonale ↘', (a, b) => `linear-gradient(135deg, ${a}, ${b})`], d2: ['Diagonale ↗', (a, b) => `linear-gradient(45deg, ${a}, ${b})`], r: ['Depuis le centre', (a, b) => `radial-gradient(circle, ${a}, ${b})`], m: ['Miroir', (a, b) => `linear-gradient(90deg, ${a}, ${b}, ${a})`] };
const PAL = ['#ff4d4d', '#ff7a3d', '#ffb03d', '#ffd23d', '#b8e03d', '#3ddc84', '#3dd6c8', '#3ccbff', '#4f8cff', '#7b6bff', '#b46bff', '#ff4fd8',
  '#ff9a9a', '#ffb999', '#ffd9a0', '#fff0a8', '#dcf0a0', '#a6f0c6', '#a0ece6', '#a6e4ff', '#aac6ff', '#bdb5ff', '#d9b5ff', '#ffa8ec',
  '#a01f2c', '#a8501a', '#a8741a', '#8a7a12', '#5f7f1a', '#1f7f4c', '#1a7a72', '#1a6f9a', '#1f3f9a', '#3a2f9a', '#63309a', '#9a2a82',
  '#ffffff', '#e6e6ea', '#c9c9d2', '#a0a4b4', '#7a7f92', '#565b6e', '#3a3f52', '#262a3a', '#151826', '#000000', '#ffd070', '#efe1c0'];
const hexOk = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
/* neuf nuances d'une couleur, de la plus claire (0) à la plus foncée (8) ; la couleur elle-même est au milieu */
const shade = (hex, i) => { const n = parseInt(hex.slice(1), 16); const t = (i - 4) / 4; return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(t < 0 ? v + (255 - v) * -t * .85 : v * (1 - t * .8)).toString(16).padStart(2, '0')).join(''); };
const swatches = () => `<div class="sbe-sw">${PAL.map(c => `<a data-c="${c}" style="background:${c}"></a>`).join('')}</div><div class="sbe-shades"></div><label class="sbe-manual"><input type="color" value="#ffd070"><span>Autre couleur…</span></label><small>Clic droit sur une couleur : ses nuances, de la plus claire à la plus foncée.</small>`;
let POPUP = null;
function closePop() { if (!POPUP) return; const p = POPUP; POPUP = null; p.el.remove(); document.removeEventListener('pointerdown', p.away, true); document.removeEventListener('keydown', p.key, true); }
function openPop(anchor, html, setup) {
  closePop(); const el = document.createElement('div'); el.className = 'sbe-pal'; el.innerHTML = html; document.body.appendChild(el);
  const b = anchor.getBoundingClientRect(); el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, b.left))}px`; el.style.top = `${b.bottom + 6 + el.offsetHeight > innerHeight - 8 ? Math.max(8, b.top - el.offsetHeight - 6) : b.bottom + 6}px`;
  el.addEventListener('mousedown', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });   /* la sélection du texte reste en place */
  el.addEventListener('contextmenu', e => { const a = e.target.closest('.sbe-sw a'); if (!a) return; e.preventDefault(); el.querySelector('.sbe-shades').innerHTML = Array.from({ length: 9 }, (_, i) => { const c = shade(a.dataset.c, i); return `<a data-c="${c}" style="background:${c}"></a>`; }).join(''); });
  setup(el);
  const away = e => { if (!el.contains(e.target) && !anchor.contains(e.target)) closePop(); }; const key = e => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } };
  setTimeout(() => { if (POPUP?.el !== el) return; document.addEventListener('pointerdown', away, true); document.addEventListener('keydown', key, true); }); POPUP = { el, away, key };
}
function colorPop(anchor, onPick) { openPop(anchor, swatches(), el => {
  el.addEventListener('click', e => { const a = e.target.closest('a[data-c]'); if (a) { closePop(); onPick(a.dataset.c); } });
  el.querySelector('.sbe-manual input').addEventListener('change', e => { const v = e.target.value; closePop(); onPick(v); }); }); }
function gradPop(anchor, onPick) { const c = ['#ffd23d', '#ff2d55']; let w = 0, t = 'h';
  openPop(anchor, `<div class="sbe-gpre">${ED_GRADS.map(([n, g]) => `<a data-g="${g}" style="background:linear-gradient(90deg, ${g})">${esc(n)}</a>`).join('')}</div>
    <div class="sbe-gcols"><a data-w="0" class="on"><i></i>Couleur 1</a><a data-w="1"><i></i>Couleur 2</a></div>${swatches()}
    <div class="sbe-gtypes">${Object.entries(GT).map(([k, v]) => `<a data-t="${k}"${k === 'h' ? ' class="on"' : ''}>${v[0]}</a>`).join('')}</div>
    <div class="sbe-gprev"><span>Aperçu du dégradé</span></div><a class="sbe-go" data-go>Appliquer au texte choisi</a>`, el => {
    const draw = () => { el.querySelectorAll('.sbe-gcols a').forEach((a, i) => { a.classList.toggle('on', i === w); a.querySelector('i').style.background = c[i]; }); el.querySelectorAll('.sbe-gtypes a').forEach(a => a.classList.toggle('on', a.dataset.t === t)); el.querySelector('.sbe-gprev span').style.backgroundImage = GT[t][1](c[0], c[1]); };
    el.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return;
      if (a.dataset.g) { closePop(); return onPick(`linear-gradient(90deg, ${a.dataset.g})`); } if (a.dataset.w) w = Number(a.dataset.w); else if (a.dataset.t) t = a.dataset.t; else if (a.dataset.c) { c[w] = a.dataset.c; w = w ? 0 : 1; } else if ('go' in a.dataset) { closePop(); return onPick(GT[t][1](c[0], c[1])); } draw(); });
    el.querySelector('.sbe-manual input').addEventListener('change', e => { c[w] = e.target.value; draw(); }); draw(); }); }
const secId = () => `secret-${foundry.utils.randomID(16)}`;
/** HTML nettoyé avant d'être enregistré : pas de script, pas d'attribut on…, pas de lien javascript:, blocs secrets avec leur identifiant */
export function cleanHTML(html) {
  try { const d = new DOMParser().parseFromString(`<div>${html ?? ''}</div>`, 'text/html'); const root = d.body.firstElementChild;
    root.querySelectorAll('script, style, iframe, object, embed, link, meta, form, input, button, textarea, select').forEach(n => n.remove());
    root.querySelectorAll('*').forEach(n => { for (const at of [...n.attributes]) { const k = at.name.toLowerCase(); if (k.startsWith('on') || ((k === 'href' || k === 'src') && /^\s*javascript:/i.test(at.value)) || k === 'contenteditable') n.removeAttribute(at.name); } });
    root.querySelectorAll('font[size="7"]').forEach(n => n.replaceWith(...n.childNodes));
    const tw = d.createTreeWalker(root, NodeFilter.SHOW_TEXT); const zw = []; while (tw.nextNode()) if (tw.currentNode.nodeValue.includes('\u200b')) zw.push(tw.currentNode); for (const n of zw) n.nodeValue = n.nodeValue.replace(/\u200b/g, '');
    root.querySelectorAll('span').forEach(n => { if (!n.textContent && !n.children.length) n.remove(); });
    root.querySelectorAll('section.secret').forEach(s => { if (!s.id) s.id = secId(); });
    if (!root.textContent.replace(/\s+/g, '') && !root.querySelector('img, hr, table')) return ''; return root.innerHTML;
  } catch (e) { return String(html ?? ''); }
}
export function editorHTML(name, html, { secret = false, ph = '' } = {}) {
  const B = (c, ic, lab) => `<a data-sbc="${c}" role="button" aria-label="${lab}"><i class="fa-solid ${ic}"></i></a>`; const SEP = '<i class="sep"></i>';
  const opt = (L, first) => `<option value="">${first}</option>` + L.map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
  const fonts = `<option value="">Police</option><option value="__sheet">Police de la fiche</option>${ED_FONTS.map(([g, L]) => `<optgroup label="${esc(g)}">${L.map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join('')}</optgroup>`).join('')}`;
  const col = (k, ic, lab) => `<a data-sbp="${k}" role="button" aria-label="${lab}"><i class="fa-solid ${ic}"></i></a>`;
  return `<div class="sbe" data-sbe="${esc(name)}"><div class="sbe-tb">
    <select data-sbs="block">${opt([['p', 'Texte'], ['h1', 'Titre 1'], ['h2', 'Titre 2'], ['h3', 'Titre 3'], ['h4', 'Sous-titre'], ['blockquote', 'Citation'], ['pre', 'Encadré'], ...(secret ? [['secret', 'Secret (caché aux joueurs)']] : [])], 'Paragraphe')}</select>
    <select data-sbs="font" class="wf">${fonts}</select>
    <select data-sbs="size" class="ws">${opt([12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64].map(n => [n, `${n} px`]), 'Taille')}</select>${SEP}
    ${B('bold', 'fa-bold', 'Gras')}${B('italic', 'fa-italic', 'Italique')}${B('underline', 'fa-underline', 'Souligné')}${B('strikeThrough', 'fa-strikethrough', 'Barré')}${SEP}
    ${col('color', 'fa-font', 'Couleur du texte')}${col('hili', 'fa-highlighter', 'Surligner')}${col('neon', 'fa-lightbulb', 'Néon')}${col('grad', 'fa-droplet', 'Dégradé')}${SEP}
    ${B('justifyLeft', 'fa-align-left', 'Aligner à gauche')}${B('justifyCenter', 'fa-align-center', 'Centrer')}${B('justifyRight', 'fa-align-right', 'Aligner à droite')}${B('justifyFull', 'fa-align-justify', 'Justifier')}${SEP}
    ${B('ul', 'fa-list-ul', 'Liste à puces')}${B('ol', 'fa-list-ol', 'Liste numérotée')}<select data-sbs="hr" class="ws">${opt(Object.entries(ED_HRS), 'Séparateur')}</select>${B('image', 'fa-image', 'Insérer une image')}${B('pop', 'fa-comment-dots', 'Mot cliquable')}${SEP}${B('clear', 'fa-text-slash', 'Texte normal')}
  </div><div class="sbe-flow sbd-text" contenteditable="true" spellcheck="true" data-ph="${esc(ph)}">${cleanHTML(html)}</div></div>`;
}
export const editorValue = (root, name) => { const f = root?.querySelector(`.sbe[data-sbe="${name}"] .sbe-flow`); return f ? cleanHTML(f.innerHTML) : undefined; };

function secretToggle(f) {
  const s = getSelection(); if (!s.rangeCount) return; let r = s.getRangeAt(0); const c = r.commonAncestorContainer; const inside = (c.nodeType === 1 ? c : c.parentElement)?.closest('section.secret');
  if (inside && f.contains(inside)) { inside.replaceWith(...inside.childNodes); return; }
  let kids = [...f.childNodes].filter(n => r.intersectsNode(n)); if (!kids.length) return;
  if (kids.some(n => n.nodeType === 3)) { document.execCommand('formatBlock', false, 'p'); r = getSelection().getRangeAt(0); kids = [...f.childNodes].filter(n => r.intersectsNode(n)); if (!kids.length) return; }
  const sec = document.createElement('section'); sec.className = 'secret'; sec.id = secId(); kids[0].before(sec); sec.append(...kids);
}
/** branche les éditeurs d'une fenêtre (une seule fois par racine : les écouteurs sont délégués) */
export function bindEditors(root) {
  if (!root || root.dataset.sbeBound) return; root.dataset.sbeBound = '1'; const RNG = new WeakMap();
  const flowOf = t => t.closest?.('.sbe')?.querySelector('.sbe-flow');
  const keep = f => { const s = getSelection(); if (s.rangeCount && f.contains(s.anchorNode)) RNG.set(f, s.getRangeAt(0).cloneRange()); };
  for (const ev of ['keyup', 'mouseup', 'focusout']) root.addEventListener(ev, e => { const f = e.target.closest?.('.sbe-flow'); if (f) keep(f); });
  const back = f => { f.focus({ preventScroll: true }); const r = RNG.get(f); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* rien */ } };
  /* habille la sélection d'un <span> : on passe par une balise repère que le navigateur sait poser sur plusieurs paragraphes */
  const wrap = (f, make) => { const s0 = getSelection();
    if (s0.rangeCount && s0.isCollapsed) { const sp = document.createElement('span'); make(sp); sp.textContent = '\u200b'; const r0 = s0.getRangeAt(0); r0.insertNode(sp); const r1 = document.createRange(); r1.setStart(sp.firstChild, 1); r1.collapse(true); s0.removeAllRanges(); s0.addRange(r1); return [sp]; }
    document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7'); const made = [];
    for (const o of f.querySelectorAll('font[size="7"]')) { const sp = document.createElement('span'); make(sp); sp.append(...o.childNodes); o.replaceWith(sp); made.push(sp); }
    if (made.length) { const r = document.createRange(); r.setStartBefore(made[0]); r.setEndAfter(made[made.length - 1]); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } return made; };
  const css = on => document.execCommand('styleWithCSS', false, on);
  const run = (f, k, v) => { back(f);
    switch (k) {
      case 'block': if (v === 'secret') secretToggle(f); else document.execCommand('formatBlock', false, v); break;
      case 'font': wrap(f, sp => { if (v === '__sheet') sp.style.fontFamily = 'inherit'; else { sp.style.fontFamily = `'${v}'`; loadFont(v); } }); break;
      case 'size': wrap(f, sp => { sp.style.fontSize = `${Number(v) || 16}px`; }); break;
      case 'color': css(true); document.execCommand('foreColor', false, v); break;
      case 'hili': css(true); document.execCommand('hiliteColor', false, v); break;
      case 'neon': wrap(f, sp => { sp.className = 'sbe-neon'; sp.style.setProperty('--n', v); }); break;
      case 'grad': wrap(f, sp => { sp.className = 'sbe-grad'; sp.style.setProperty('--gg', v); }); break;
      case 'ul': document.execCommand('insertUnorderedList'); break;
      case 'ol': document.execCommand('insertOrderedList'); break;
      case 'hr': document.execCommand('insertHTML', false, `<hr class="sbe-hr sbe-hr-${v in ED_HRS ? v : 'line'}"><p><br></p>`); break;
      case 'pop': popEdit(f, back, wrap, keep); return;
      case 'image': { const FP = foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker; new FP({ type: 'image', callback: p => { back(f); document.execCommand('insertImage', false, p); keep(f); } }).render(true); return; }
      case 'clear': { const s = getSelection(); const r = s.rangeCount ? s.getRangeAt(0) : null; if (r) for (const sp of [...f.querySelectorAll('.sbe-neon, .sbe-grad, span[style]')]) if (r.intersectsNode(sp)) sp.replaceWith(...sp.childNodes);
        css(false); document.execCommand('removeFormat'); document.execCommand('formatBlock', false, 'p'); break; }
      default: css(false); document.execCommand(k);
    }
    keep(f); };
  root.addEventListener('mousedown', e => { if (e.target.closest?.('.sbe-tb [data-sbc], .sbe-tb [data-sbp]')) e.preventDefault(); });
  root.addEventListener('click', e => { const a = e.target.closest?.('.sbe-tb [data-sbp]'); if (!a) return; e.preventDefault(); e.stopPropagation(); const f = flowOf(a); if (!f) return; const k = a.dataset.sbp;
    if (k === 'grad') gradPop(a, g => run(f, 'grad', g)); else colorPop(a, c => { a.style.setProperty('--cur', c); run(f, k, c); }); });   /* le bouton ne prend pas la sélection */
  root.addEventListener('click', e => { const a = e.target.closest?.('.sbe-tb [data-sbc]'); if (!a) return; e.preventDefault(); e.stopPropagation(); const f = flowOf(a); if (f) run(f, a.dataset.sbc); });
  root.addEventListener('change', e => { const t = e.target; if (!t.dataset?.sbs || !t.closest('.sbe-tb')) return; e.stopPropagation(); const f = flowOf(t); const v = t.value; if (t.tagName === 'SELECT') t.value = ''; if (f && v) run(f, t.dataset.sbs, v); });
  root.addEventListener('paste', e => {
    const f = e.target.closest?.('.sbe-flow');
    if (!f || e.defaultPrevented) return;
    e.preventDefault();
    const data = e.clipboardData, selection = getSelection();
    if (!data || !selection.rangeCount || !f.contains(selection.getRangeAt(0).commonAncestorContainer)) return;
    // Une seule insertion native conserve la sélection de remplacement et l'annulation.
    // Le collage sans mise en forme du navigateur fournit uniquement text/plain.
    const html = data.getData('text/html');
    let inserted = false;
    if (html) {
      try {
        const rich = pastedHTML(html, secId);
        if (rich) {
          inserted = document.execCommand('insertHTML', false, rich);
          if (inserted) loadFontsIn(rich);
        }
      } catch (err) { console.warn('sidebar-manhwa | Collage en texte brut', err); }
    }
    if (!inserted) {
      const text = data.getData('text/plain');
      if (text) document.execCommand('insertText', false, text);
    }
    keep(f);
  });
  root.addEventListener('drop', async e => { const f = e.target.closest?.('.sbe-flow'); if (!f) return; let d = null; try { d = JSON.parse(e.dataTransfer?.getData('text/plain') || ''); } catch (err) { return; }
    if (!d?.uuid) return; e.preventDefault(); e.stopPropagation(); const x = e.clientX, y = e.clientY; const doc = await fromUuid(d.uuid).catch(() => null);
    const r = document.caretRangeFromPoint?.(x, y); f.focus({ preventScroll: true }); if (r && f.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } else back(f);
    document.execCommand('insertText', false, `@UUID[${d.uuid}]{${doc?.name || 'lien'}}`); keep(f); });
}

/* ── mot cliquable : la sélection devient un mot à bulle (texte et / ou lien vers un document) ── */
async function popEdit(f, back, wrap, keep) {
  const s = getSelection(); const n = s.anchorNode; const old = (n?.nodeType === 1 ? n : n?.parentElement)?.closest?.('.sbe-pop'); const cur = old && f.contains(old) ? old : null;
  if (!cur && s.isCollapsed) return ui.notifications.warn("Sélectionne d'abord le mot (ou place le curseur dans un mot cliquable pour le modifier).");
  const r = await foundry.applications.api.DialogV2.wait({ window: { title: 'Mot cliquable', icon: 'fa-solid fa-comment-dots' }, classes: ['sbm-dialog'], position: { width: 440 }, rejectClose: false,
    content: `<div class="sbm-panel sbe-popdlg"><label>Texte de la bulle<textarea name="t" rows="4" placeholder="Ce qui s'affiche quand on passe la souris sur le mot…">${esc(cur?.dataset.pt || '')}</textarea></label><label>Lien vers un document <small>(glisse ici un acteur, un objet, un journal ou une scène)</small><input type="text" name="u" value="${esc(cur?.dataset.pu || '')}" placeholder="facultatif"></label></div>`,
    render: (ev, dlg) => { const inp = (dlg.element ?? dlg).querySelector('[name="u"]'); inp.addEventListener('dragover', e => e.preventDefault()); inp.addEventListener('drop', e => { try { const d = JSON.parse(e.dataTransfer.getData('text/plain')); if (d?.uuid) { e.preventDefault(); inp.value = d.uuid; } } catch (err) { /* autre chose qu'un document */ } }); },
    buttons: [{ action: 'ok', label: 'Enregistrer', icon: 'fa-solid fa-check', default: true, callback: (ev, b) => ({ t: b.form.elements.t.value.trim(), u: b.form.elements.u.value.trim() }) }, ...(cur ? [{ action: 'del', label: 'Retirer la bulle', icon: 'fa-solid fa-trash', callback: () => ({ del: true }) }] : []), { action: 'cancel', label: 'Annuler' }] }).catch(() => null);
  if (!r || r === 'cancel') return; const set = sp => { sp.className = 'sbe-pop'; if (r.t) sp.dataset.pt = r.t; else delete sp.dataset.pt; if (r.u) sp.dataset.pu = r.u; else delete sp.dataset.pu; };
  if (cur) { if (r.del || (!r.t && !r.u)) cur.replaceWith(...cur.childNodes); else set(cur); return; }
  if (!r.t && !r.u) return; back(f); wrap(f, set); keep(f);
}
let BUB = null;   /* { el, sp, pin } : une seule bulle à la fois */
const bubHide = () => { BUB?.el.remove(); BUB = null; };
async function bubShow(sp, pin) {
  if (BUB?.sp === sp) { if (pin) { BUB.pin = true; BUB.el.classList.add('pin'); } return; } bubHide();
  const el = document.createElement('div'); el.className = `sbe-bubble${pin ? ' pin' : ''}`; BUB = { el, sp, pin }; let doc = null; if (sp.dataset.pu) doc = await fromUuid(sp.dataset.pu).catch(() => null); if (BUB?.el !== el) return;
  el.innerHTML = `${sp.dataset.pt ? `<p>${esc(sp.dataset.pt).replace(/\n/g, '<br>')}</p>` : ''}${doc ? `<a data-open><i class="fa-solid fa-up-right-from-square"></i> ${esc(doc.name)}</a>` : ''}`; if (!el.innerHTML) return bubHide();
  document.body.appendChild(el); const b = sp.getBoundingClientRect(); el.style.left = `${Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, b.left))}px`; el.style.top = `${b.bottom + 6 + el.offsetHeight > innerHeight - 8 ? Math.max(8, b.top - el.offsetHeight - 6) : b.bottom + 6}px`;
  el.querySelector('[data-open]')?.addEventListener('click', () => doc.sheet?.render(true)); el.addEventListener('mouseleave', () => { if (!BUB?.pin) bubHide(); });
}
document.addEventListener('pointerdown', e => { if (BUB?.pin && !BUB.el.contains(e.target) && !e.target.closest?.('.sbe-pop')) bubHide(); }, true);
/** bulles des mots cliquables, à la lecture (survol = aperçu, clic = épinglée) */
export function bindPops(root) {
  if (!root || root.dataset.sbpBound) return; root.dataset.sbpBound = '1'; const live = sp => sp && !sp.closest('[contenteditable="true"]');
  root.addEventListener('mouseover', e => { const sp = e.target.closest?.('.sbe-pop'); if (live(sp) && !BUB?.pin) bubShow(sp, false); });
  root.addEventListener('mouseout', e => { const sp = e.target.closest?.('.sbe-pop'); if (!sp || BUB?.pin) return; setTimeout(() => { if (BUB && !BUB.pin && BUB.sp === sp && !BUB.el.matches(':hover') && !sp.matches(':hover')) bubHide(); }, 200); });
  root.addEventListener('click', e => { const sp = e.target.closest?.('.sbe-pop'); if (!live(sp)) return; e.preventDefault(); e.stopPropagation(); if (BUB?.pin && BUB.sp === sp) return bubHide(); bubShow(sp, true); });
}
