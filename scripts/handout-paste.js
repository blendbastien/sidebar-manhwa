/* Le presse-papiers est externe au journal. Reconstruire uniquement les éléments
 * de texte dans un template inerte, sans importer d'actions ni de CSS de page. */
const TAGS = new Set(('p div span h1 h2 h3 h4 h5 h6 blockquote pre code br hr a ' +
  'b strong i em u s strike del sub sup mark small q ol ul li dl dt dd ' +
  'table caption thead tbody tfoot tr th td').split(' '));
const IGNORE = new Set(('script style link meta title base iframe object embed template noscript ' +
  'input textarea select button video audio canvas source img').split(' '));
const TYPOGRAPHY = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-caps',
  'color', 'background-color', 'line-height', 'letter-spacing', 'text-transform',
  'text-align', 'text-decoration-line', 'text-decoration-color', 'text-decoration-style',
  'vertical-align', 'white-space', 'list-style-type'
];

// Certains traitements de texte fournissent des classes dans le fragment copié.
// Lire les règles simples sans attacher la feuille à la fenêtre Foundry.
function styleRules(fragment) {
  const sheets = fragment.querySelectorAll('style');
  if (!sheets.length || !globalThis.CSSStyleSheet?.prototype.replaceSync) return null;
  const rules = new Map(), sheet = new CSSStyleSheet();
  let order = 0;
  for (const style of sheets) {
    sheet.replaceSync(style.textContent);
    for (const rule of sheet.cssRules) {
      if (!rule.selectorText) continue;
      for (const selector of rule.selectorText.split(',')) {
        const key = selector.trim();
        if (!/^(?:[a-z][\w-]*)?(?:\.[\w-]+)?$/i.test(key)) continue;
        if (!rules.has(key)) rules.set(key, []);
        rules.get(key).push({ style: rule.style, order: order++ });
      }
    }
  }
  return rules;
}

function applyTextStyle(target, style) {
  for (const prop of TYPOGRAPHY) {
    const value = style.getPropertyValue(prop);
    if (!value || /(?:url|var|attr|env|expression)\s*\(|[\\{};]/i.test(value)) continue;
    if (prop === 'white-space' && value === 'nowrap') continue;
    target.setProperty(prop, prop === 'white-space' && value === 'pre' ? 'pre-wrap' : value);
  }
}

function copyStyle(src, out, rules) {
  const style = out.style;
  if (src.localName === 'font') {
    style.fontFamily = src.getAttribute('face') || '';
    style.color = src.getAttribute('color') || '';
    const size = src.getAttribute('size');
    if (/^[1-7]$/.test(size)) style.fontSize = ['', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large', 'xxx-large'][size];
  }
  if (src.hasAttribute('align')) style.textAlign = src.getAttribute('align');
  if (rules) {
    // Balise, puis classe, puis balise.classe. À poids égal, respecter l'ordre de la feuille.
    for (const rule of rules.get(src.localName) || []) applyTextStyle(style, rule.style);
    if (src.classList.length) for (const prefix of ['', src.localName]) {
      const matches = [...src.classList].flatMap(c => rules.get(prefix + '.' + c) || []);
      for (const rule of matches.sort((a, b) => a.order - b.order)) applyTextStyle(style, rule.style);
    }
  }
  if (src.hasAttribute('style')) applyTextStyle(style, src.style);
}

// Conserver les effets de l'éditeur sans reprendre des classes ou attributs arbitraires.
function copyEffects(src, out) {
  if (out.localName === 'hr') {
    for (const c of src.classList) if (/^sbe-hr(?:-\w+)?$/.test(c)) out.classList.add(c);
  }
  if (out.localName !== 'span') return;
  const neon = src.style.getPropertyValue('--n').trim();
  const grad = src.style.getPropertyValue('--gg').trim();
  if (src.classList.contains('sbe-neon') && /^#[\da-f]{6}$/i.test(neon)) {
    out.classList.add('sbe-neon');
    out.style.setProperty('--n', neon);
  }
  if (src.classList.contains('sbe-grad') && /^(linear|radial)-gradient\([#\w.,%\s-]+\)$/i.test(grad)) {
    out.classList.add('sbe-grad');
    out.style.setProperty('--gg', grad);
  }
  if (src.classList.contains('sbe-pop')) {
    out.classList.add('sbe-pop');
    if (src.dataset.pt) out.dataset.pt = src.dataset.pt;
    if (/^[\w.-]+$/.test(src.dataset.pu || '')) out.dataset.pu = src.dataset.pu;
  }
}

export function pastedHTML(html, newSecretId) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content, doc = fragment.ownerDocument;
  const rules = styleRules(fragment);
  const root = doc.createElement('div');
  // En lecture, une sélection limitée au contenu du secret peut inclure son
  // bouton de visibilité mais perdre le <section> qui le rend privé.
  const orphanSecret = [...fragment.querySelectorAll('.sbd-secbtn')].some(b => !b.closest('section.secret'));
  if (orphanSecret) {
    const section = doc.createElement('section');
    section.className = 'secret';
    section.append(fragment);
    fragment.append(section);
  }
  function copy(src, parent) {
    if (src.nodeType === Node.TEXT_NODE) { parent.append(src.cloneNode()); return; }
    if (src.nodeType !== Node.ELEMENT_NODE || src.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
    const tag = src.localName;
    if (src.hidden || src.style.display === 'none' || src.classList.contains('sbd-secbtn')) return;
    if (tag === 'img' && src.alt) parent.append(src.alt);
    if (IGNORE.has(tag)) return;
    // Google Docs entoure parfois plusieurs paragraphes d'une unique balise <b>.
    if (tag === 'b' && src.id.startsWith('docs-internal-guid-')) {
      for (const child of src.childNodes) copy(child, parent);
      return;
    }
    const secret = tag === 'section' && src.classList.contains('secret');
    const level = src.getAttribute('role') === 'heading' ? src.getAttribute('aria-level')
      : tag === 'p' && src.className.match(/\b(?:MsoHeading|Titre)([1-6])\b/i)?.[1];
    let name = TAGS.has(tag) ? tag : 'span';
    if (secret) name = 'section';
    else if (/^[1-6]$/.test(level)) name = 'h' + level;
    else if (['section', 'article', 'main', 'header', 'footer'].includes(tag)) name = 'div';
    else if (tag === 'a' && !/^(?:https?:\/\/|mailto:|#)/i.test(src.getAttribute('href')?.trim() || '')) name = 'span';
    const out = doc.createElement(name);
    if (secret) { out.className = 'secret'; out.id = newSecretId(); }
    if (name === 'a') out.setAttribute('href', src.getAttribute('href').trim());
    if (name === 'ol' && /^-?\d+$/.test(src.getAttribute('start'))) out.start = src.start;
    if (name === 'td' || name === 'th') {
      if (src.colSpan > 1) out.colSpan = src.colSpan;
      if (src.rowSpan > 1) out.rowSpan = src.rowSpan;
    }
    copyStyle(src, out, rules);
    // Les thèmes de fiche redéfinissent la police et la couleur des titres.
    // Conserver aussi celles héritées d'un conteneur dans le fragment source.
    if (/^h[1-6]$/.test(name)) {
      for (let p = parent; p && (!out.style.color || !out.style.fontFamily); p = p.parentElement) {
        if (!out.style.color && p.style.color) out.style.color = p.style.color;
        if (!out.style.fontFamily && p.style.fontFamily) out.style.fontFamily = p.style.fontFamily;
      }
    }
    if (src.hasAttribute('class')) copyEffects(src, out);
    const dest = name === 'span' && !out.attributes.length ? parent : out;
    if (dest === out) parent.append(out);
    for (const child of src.childNodes) copy(child, dest);
  }
  for (const child of fragment.childNodes) copy(child, root);
  return root.textContent.trim() || root.querySelector('hr, table') ? root.innerHTML : '';
}
