import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOODS, WIPES, SPEEDS } from '../scripts/fx/moods.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const hooks = new Map(), regs = new Map();
const listen = (event, f) => {
  if (!hooks.has(event)) hooks.set(event, []);
  hooks.get(event).push(f);
};
globalThis.Hooks = {
  on: listen, once: listen,
  callAll(event, ...args) { for (const f of hooks.get(event) || []) f(...args); }
};
const register = (id, name, options) => regs.set(name, options);
const data = {
  fxStore: { def: { title: true }, folders: { P: { mood: 'aube' }, F: { tr: 'portail' } }, scenes: {} },
  jDirMap: { F: { group: 'Archives', short: 'Cartes', icon: 'fa-map', color: '#99ffaa' } },
  fdecor: { P: { frame: 'givre', sub: true }, F: { color: '#112233' } }
};
let dialog;
globalThis.game = {
  user: { isGM: true }, settings: {
    register, registerMenu: register, get: (id, key) => data[key] ?? regs.get(key)?.default,
    set() { assert.fail('Écriture inattendue pendant la consultation'); }
  }
};
globalThis.foundry = {
  applications: { api: { ApplicationV2: class {}, DialogV2: { wait(o) { dialog = o; return 'cancel'; } } } },
  utils: { deepClone: structuredClone }
};
globalThis.canvas = { scene: null };
const { openFx } = await import('../scripts/scene-fx.js');
await import('../scripts/scenenav.js');
const { folderLook } = await import('../scripts/frames.js');
await import('../scripts/folders-view.js');
Hooks.callAll('init');
const parent = { id: 'P', type: 'JournalEntry', name: 'Éos' };
const folder = { id: 'F', type: 'JournalEntry', name: 'Quartiers', folder: parent };

test('Les ressources du manifeste et les imports relatifs sont présents', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'module.json'), 'utf8'));
  const files = new Set(readdirSync(root, { recursive: true }).map(name => resolve(root, name)));
  for (const path of [...manifest.esmodules, ...manifest.styles]) assert.ok(files.has(resolve(root, path)), path);
  for (const file of files) if (file.endsWith('.js')) {
    const source = readFileSync(file, 'utf8');
    for (const [, path] of source.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g)) {
      assert.ok(files.has(resolve(dirname(file), path)), file + ' → ' + path);
    }
  }
});

test('Les réglages existants gardent leur portée et le fondu reste proposé au MJ', () => {
  for (const [k, scope] of Object.entries({
    fxStore: 'world', fadeGm: 'world', fadeName: 'world', fxQuality: 'client',
    jDirMap: 'world', jDirFold: 'user', jDirView: 'user', fdecor: 'world'
  })) assert.equal(regs.get(k).scope, scope, k);
  assert.equal(regs.get('fadeGm').default, true);
  assert.equal(regs.get('fxConfig').restricted, true);
  assert.equal(MOODS.flatMap(([, items]) => items).length, 28);
  assert.equal(Object.values(WIPES).filter(w => w[1]).length, 8);
  assert.ok(WIPES.fondu);
  assert.equal(Object.keys(SPEEDS).length, 3);
});

test('Une scène hérite séparément du parent, du dossier et du monde', async () => {
  const before = structuredClone(data);
  const scene = { id: 'S', name: 'Rive <est>', folder: { ...folder, type: 'Scene' } };
  await openFx(scene);
  assert.match(dialog.content, /Éos · Aube/);
  assert.match(dialog.content, /Quartiers · Portail/);
  assert.match(dialog.content, /réglage général · Affiché/);
  assert.match(dialog.content, /Rive &lt;est&gt;/);
  assert.match(dialog.content, /data-tr="fondu"/);
  assert.match(dialog.content, /name="txt"/);
  assert.deepEqual(data, before);
});

test('Les dossiers conservent leur présentation et leur héritage', () => {
  const before = structuredClone(data);
  const info = globalThis.SidebarManhwaFolders.looks([folder], 'JournalEntry').get('F');
  for (const [k, v] of Object.entries(data.jDirMap.F)) assert.equal(info[k], v);
  assert.deepEqual(folderLook(folder), { frame: 'givre', color: '#112233', ownColor: true });
  assert.equal(folderLook(folder, { P: { frame: 'givre', sub: false } }).frame, 'aucun');
  assert.deepEqual(data, before);
});

test('Le menu d’apparence reste dans le Journal et la transition dans les scènes', () => {
  for (const documentName of ['JournalEntry', 'Actor', 'Item', 'Scene', 'Playlist']) {
    const menu = [];
    Hooks.callAll('getFolderContextOptions', { documentName }, menu);
    assert.equal(menu.some(o => o.sbfr), documentName === 'JournalEntry');
    assert.equal(menu.some(o => o.name.includes('Ambiance et transition')), documentName === 'Scene');
  }
});
