const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load, mount, nodes, label } = require('./helpers.cjs');
const { createEmptyCharacter } = load('src/data/initialData');
const { GameView } = load('src/components/GameView.tsx');
const { DATAPOOL_GEAR, DATAPOOL_CYBERWARE } = load('src/data/datapoolCatalog');
const { record, recordChange, summarize } = load('src/utils/journal');
const { parseImportedJson } = load('src/utils/storage');
const { checkout, previewImplant } = load('src/utils/shop');
const { skillBase, skillParts } = load('src/utils/rules');
const { addGearToInventory } = load('src/utils/gear');

const fresh = () => createEmptyCharacter('Demo');
const imported = c => parseImportedJson(JSON.stringify(c));
test('old sheets load, optional journal and dossier survive JSON, malformed nested data fails closed', () => {
  const base = fresh();
  assert.ok(imported(base));
  const dossier = {
    contacts: [{ id: 'joe', name: 'Joe', kind: 'ally', details: '' }],
    missions: [{ id: 'm', title: 'Train', done: false, contact: 'joe', details: '' }],
    timeline: [], progress: [{ at: 4, delta: 20, reason: 'Session' }],
  };
  const roll = { id: 'a', timestamp: 12, title: 'ABC', total: 7, type: 'skill', summary: '1d10', modifiers: [{ name: 'm', val: 2 }] };
  const sheet = record({ ...base, dossier, ip: 20, favorites: ['initiative'], accent: '#50c8ff' }, { kind: 'roll', title: 'ABC', roll });
  assert.deepEqual(imported(sheet).dossier, dossier);
  for (const patch of [
    { journal: [{ ...sheet.journal[0], roll: { ...roll, modifiers: [{}] } }] },
    { journal: [{ ...sheet.journal[0], changes: [{ resource: 'other', before: 3, after: 2 }] }] },
    { dossier: { ...dossier, contacts: [] } }, { dossier: { ...dossier, progress: [{ delta: 'x' }] } },
    { shortcuts: [{ name: '?', id: 'x', base: '12' }] }, { accent: 'url(abc)' }, { ip: -10 },
    { gear: [{ ...base.gear[0], storage: 'unknown' }] }
  ]) assert.equal(imported({ ...sheet, ...patch }), null);
});

test('session totals include refunds and undo, entries stay bounded', () => {
  const base = { ...fresh(), session: 's' };
  const paid = recordChange(base, { ...base, cashEb: base.cashEb - 50, hpCurrent: base.hpCurrent - 3 }, true);
  assert.equal(paid.journal[0].session, 's');
  assert.match(summarize(paid.journal, true), /Наличные -50/);
  let c = recordChange(paid, { ...base, journal: paid.journal }, true, '', true);
  assert.match(summarize(c.journal, true), /Наличные 0/);
  for (let i = 0; i < 355; i++)c = record(c, { kind: 'note', title: String(i) });
  assert.equal(c.journal.length, 350);
  assert.equal(c.journal[0].title, '354');
  assert.ok(imported(c));
});

test('checkout rejects a partial order and separates newly purchased gear from home storage', () => {
  const template = DATAPOOL_GEAR.find(g => g.id === 'cat-gear-87');
  const line = { item: { id: 'bag', name: template.name, type: 'gear', gearData: template, costEb: template.costEb } };
  const c = { ...fresh(), cashEb: template.costEb, gear: [] };
  const before = JSON.stringify(c);
  assert.equal(typeof checkout(c, [line, line], false, 'en'), 'string');
  assert.equal(JSON.stringify(c), before);
  const two = checkout({ ...c, cashEb: c.cashEb * 2 }, [line, line], false, 'en');
  assert.equal(two.cashEb, 0);
  assert.equal(two.gear[0].quantity, 2);
  two.gear[0].storage = 'home';
  const next = addGearToInventory(two, template, 1, false).character;
  assert.equal(next.gear.length, 2);
  assert.equal(next.gear[0].quantity, 2);
  assert.ok(imported(next));
});

test('implant preview applies installation to an isolated copy and reports humanity and slots', () => {
  const c = { ...fresh(), cyberware: [], humanityCurrent: 60 };
  const before = JSON.stringify(c);
  const item = DATAPOOL_CYBERWARE.find(i => i.id === 'cat-cyber-12');
  const preview = previewImplant(c, item, 'en');
  assert.equal(preview.compatible, true);
  assert.match(preview.text, /Humanity 60 →/);
  assert.match(preview.text, /EMP/);
  assert.equal(JSON.stringify(c), before);
});

test('expanded skill base contains each wound and injury penalty once', () => {
  const c = { ...fresh(), hpCurrent: 1 };
  c.criticalInjuries = [{ location: 'head', rollNumber: 3, isActive: true }];
  const skill = c.skills.find(s => s.id === 'stealth');
  const parts = skillParts(c, skill, 'en');
  assert.equal(parts.filter(p => p.value === -2).length, 2);
  assert.equal(skillBase(c, 'stealth'), c.stats.DEX + skill.level - 4);
  assert.equal(parts.reduce((sum, p) => sum + p.value, 0), skillBase(c, 'stealth'));
});

test('play mode Skills tab groups skills by sheet categories and excludes initiative, gear, stats, role and shortcuts', () => {
  const c = fresh();
  c.gear = [
    { id: 'cloth-1', name: 'Куртка кочевника', category: 'Clothing', quantity: 1, costEb: 50, notes: '' },
    { id: 'gear-1', name: 'Агент', category: 'Gear', quantity: 1, costEb: 100, notes: '' },
  ];
  c.shortcuts = [{ id: 'sc-1', name: 'Быстрый бросок', base: 12 }];
  c.favorites = ['skill:perception', 'initiative', 'role', 'custom:sc-1'];

  const noop = () => {};
  const skillsView = mount(GameView, {
    c,
    characters: [c],
    lang: 'ru',
    saved: true,
    onSelect: noop,
    onSheet: noop,
    onShop: noop,
    onDice: noop,
    update: noop,
    onRoll: noop,
    onNotes: noop,
    rolls: [],
    journal: null,
    onAction: noop,
    page: 'skills',
    onPage: noop,
  });

  const tree = skillsView.render();
  const sections = nodes(tree, n => n.type === 'section' && n.props.className === 'game-skill-group');
  assert.equal(sections.length, 9);

  const runButtons = nodes(tree, n => n.type === 'button' && n.props.className === 'run');
  const names = runButtons.map(b => label(b));
  assert.equal(runButtons.length, c.skills.length);
  assert.ok(!names.some(text => text.includes('Инициатива')));
  assert.ok(!names.some(text => text.includes('Куртка кочевника')));
  assert.ok(!names.some(text => text.includes('Агент')));
  assert.ok(!names.some(text => text.includes('Быстрый бросок')));
  assert.ok(!names.some(text => text.includes('Способности роли')));
  assert.ok(!names.some(text => /\bREF\b.*Характеристика/.test(text)));
  assert.ok(!label(tree).includes('Компактно'));

  // Category select filters to a single skill section
  const catSelect = nodes(tree, n => n.type === 'select' && n.props['aria-label'] === 'Категория навыков')[0];
  assert.ok(catSelect);
  catSelect.props.onChange({ target: { value: 'Fighting' } });
  const filtered = skillsView.render();
  const filteredSections = nodes(filtered, n => n.type === 'section' && n.props.className === 'game-skill-group');
  assert.equal(filteredSections.length, 1);
  assert.equal(filteredSections[0].props['aria-label'], 'Навыки рукопашного боя');

  // Favorites on Play tab still resolve initiative, role, skills and custom shortcuts
  const playView = mount(GameView, {
    c,
    characters: [c],
    lang: 'ru',
    saved: true,
    onSelect: noop,
    onSheet: noop,
    onShop: noop,
    onDice: noop,
    update: noop,
    onRoll: noop,
    onNotes: noop,
    rolls: [],
    journal: null,
    onAction: noop,
    page: 'play',
    onPage: noop,
  });
  const favNames = nodes(playView.render(), n => n.type === 'button' && n.props.className === 'run').map(b => label(b));
  assert.equal(favNames.length, 4);
  assert.ok(favNames.some(text => text.includes('Инициатива')));
  assert.ok(favNames.some(text => text.includes('Быстрый бросок')));
});
