const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { load, mount, nodes, button, label, randomSequence } = require('./helpers.cjs');

const { createEmptyCharacter } = load('src/data/initialData.ts');
const { GEAR_CATALOG } = load('src/data/gearCatalog.ts');
const { AGENT_APPS_CATALOG, PREINSTALLED_AGENT_APPS, AGENT_HACKING_DVS } = load('src/data/agentAppsCatalog.ts');
const {
  isAgentApp,
  detectCharacterAgents,
  getAgentSummary,
  addAgentApp,
  installPreinstalledAgentApps,
  toggleAgentAppActive,
  removeAgentApp,
  payMonthlyAppSubscriptions,
  rollHusToolGig,
  rollEncouragerTherapy,
  displayAgentAppName,
} = load('src/utils/agentApps.ts');
const { addGearToInventory } = load('src/utils/gear.ts');
const { isCharacter } = load('src/utils/characterValidation.ts');
const storage = load('src/utils/storage.ts');
const { GearSection } = load('src/components/GearSection.tsx');
const { AgentAppsSection } = load('src/components/AgentAppsSection.tsx');
const { PrintSheet } = load('src/components/PrintSheet.tsx');
const { TherapyModal } = load('src/components/TherapyModal.tsx');

const fresh = () => ({ ...createEmptyCharacter('Agent Test'), gear: [], cyberware: [], cashEb: 1000 });
const findGear = (name) => GEAR_CATALOG.find((item) => item.name === name);

beforeEach(() => {
  const data = new Map();
  global.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  global.alert = () => {};
});

test('agent apps catalog aligns 1-to-1 with GEAR_CATALOG software section and uses Interface Kr45n1y translations', () => {
  const softwareItems = GEAR_CATALOG.filter((item) => item.section === 'software');
  assert.equal(AGENT_APPS_CATALOG.length, softwareItems.length);
  for (const sw of softwareItems) {
    assert.ok(AGENT_APPS_CATALOG.some((entry) => entry.id === sw.id), `Missing app for ${sw.name}`);
  }
  assert.equal(PREINSTALLED_AGENT_APPS.length, 4);
  assert.deepEqual(
    PREINSTALLED_AGENT_APPS.map((a) => a.nameRu),
    ['Сразу Спроси Сашу', 'Вавилон Чат', 'Garden', 'Z-Почта']
  );
  // Book translations from Interface Kr45n1y v2.0 (DLC «Все об агентах», «Затихая», «Мешая напитки»)
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Больше САИИ' && a.costEb === 100));
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Вдохновитель' && a.costEb === 50 && a.billingPeriod === 'monthly'));
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Охранный Бокс' && a.externalOnly === true));
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Сканер отпечатков ладони'));
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Ретинальный сканер'));
  assert.ok(AGENT_APPS_CATALOG.some((a) => a.nameRu === 'Сияющий Палец' && a.billingPeriod === 'monthly'));
  assert.deepEqual(AGENT_HACKING_DVS, {
    Poor: { remote: 17, physical: 15 },
    Standard: { remote: 21, physical: 17 },
    Excellent: { remote: 24, physical: 21 },
  });
});

test('agent detection identifies external and internal agents, computes hacking DVs, and ignores Agent Crackers', () => {
  let c = fresh();
  c = addGearToInventory(c, findGear('Взломщик'), 1, false).character;
  c = addGearToInventory(c, findGear('Свисток для Обработки'), 1, false).character;
  assert.equal(detectCharacterAgents(c).length, 0);

  c = addGearToInventory(c, findGear('Segotari Double Agent'), 1, false).character;
  c = addGearToInventory(c, findGear('Zetatech Grade A'), 1, false).character;
  c = addGearToInventory(c, findGear('Wyzard Technologies Merlyn'), 1, false).character;
  c.cyberware.push({
    id: 'cw-int-agent',
    name: 'Внутренний агент',
    category: 'Cyberaudio',
    installLocation: 'Кибераудио',
    humanityCost: 3,
    description: 'Внутренний агент стандартного качества.',
    isInstalled: true,
  });

  const agents = detectCharacterAgents(c);
  assert.equal(agents.length, 4);
  const poor = agents.find((a) => a.name === 'Segotari Double Agent');
  const std = agents.find((a) => a.name === 'Zetatech Grade A');
  const merlyn = agents.find((a) => a.name === 'Wyzard Technologies Merlyn');
  const internal = agents.find((a) => a.source === 'cyberware');

  assert.equal(poor.hackDvRemote, 17);
  assert.equal(poor.hackDvPhysical, 15);
  assert.equal(std.hackDvRemote, 21);
  assert.equal(std.hackDvPhysical, 17);
  assert.equal(merlyn.hackDvRemote, 24);
  assert.equal(merlyn.hackDvPhysical, 21);
  assert.equal(merlyn.hasMerlynBonus, true);
  assert.equal(internal.isInternal, true);
  assert.equal(internal.hackDvRemote, null);
});

test('active apps compute MoarSAAI bonus, GuardBox internal warning, and monthly subscriptions accurately', () => {
  let c = fresh();
  // Internal agent only
  c.cyberware.push({
    id: 'cw-int-1',
    name: 'Rocklin Augmentics Neuron',
    category: 'Cyberaudio',
    installLocation: 'Кибераудио',
    humanityCost: 3,
    description: 'Внутренний агент отличного качества.',
    isInstalled: true,
  });

  assert.equal(getAgentSummary(c).librarySearchBonus, 2);

  // Buy Больше САИИ, Охранный Бокс, Вдохновитель
  const moar = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Больше САИИ');
  const guard = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Охранный Бокс');
  const enc = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Вдохновитель');
  const sf = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Сияющий Палец');

  c = addAgentApp(c, { catalogId: moar.id, name: moar.nameRu, costEb: moar.costEb, notes: moar.descriptionRu }, true).character;
  c = addAgentApp(c, { catalogId: guard.id, name: guard.nameRu, costEb: guard.costEb, notes: guard.descriptionRu }, true).character;
  c = addAgentApp(c, { catalogId: enc.id, name: enc.nameRu, costEb: enc.costEb, billingPeriod: 'monthly', notes: enc.descriptionRu }, true).character;
  c = addAgentApp(c, { catalogId: sf.id, name: sf.nameRu, costEb: sf.costEb, billingPeriod: 'monthly', notes: sf.descriptionRu }, true).character;

  assert.equal(c.cashEb, 750); // 1000 - 100 - 50 - 50 - 50
  let summary = getAgentSummary(c);
  assert.equal(summary.librarySearchBonus, 3);
  assert.equal(summary.guardBoxBlocked, true);
  assert.equal(summary.monthlySubscriptionEb, 100);
  assert.equal(summary.hasEncourager, true);

  // Disabling Больше САИИ returns Library Search bonus to +2
  const moarItem = c.gear.find((g) => g.catalogId === moar.id);
  c = toggleAgentAppActive(c, moarItem.id);
  assert.equal(getAgentSummary(c).librarySearchBonus, 2);

  // Adding an external Agent unblocks Охранный Бокс
  c = addGearToInventory(c, findGear('Zetatech Grade A'), 1, false).character;
  assert.equal(getAgentSummary(c).guardBoxBlocked, false);

  // Paying subscriptions deducts cash
  const paid = payMonthlyAppSubscriptions(c);
  assert.equal(paid.paidEb, 100);
  assert.equal(paid.character.cashEb, 650);

  // Validation and save/load preserve isActive flag
  assert.ok(isCharacter(paid.character));
  assert.equal(storage.saveCharactersToStorage([paid.character]), true);
  const restored = storage.loadStoredCharacters()[0];
  assert.equal(restored.gear.find((g) => g.catalogId === moar.id).isActive, false);
  assert.equal(isCharacter({ ...paid.character, gear: [{ ...paid.character.gear[0], isActive: 'yes' }] }), false);
});

test('preinstalled apps install once, duplicate purchases and insufficient funds are rejected cleanly', () => {
  let c = fresh();
  const first = installPreinstalledAgentApps(c, 'ru');
  assert.equal(first.addedCount, 4);
  assert.equal(first.character.cashEb, 1000);
  const second = installPreinstalledAgentApps(first.character, 'ru');
  assert.equal(second.addedCount, 0);

  const moar = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Больше САИИ');
  const poorChar = { ...first.character, cashEb: 50 };
  assert.equal(addAgentApp(poorChar, { catalogId: moar.id, name: moar.nameRu, costEb: 100, notes: '' }, true).error, 'funds');

  const bought = addAgentApp(first.character, { catalogId: moar.id, name: moar.nameRu, costEb: 100, notes: moar.descriptionRu }, true);
  assert.ok(bought.character);
  assert.equal(addAgentApp(bought.character, { catalogId: moar.id, name: moar.nameRu, costEb: 100, notes: moar.descriptionRu }, false).error, 'duplicate');

  // Removing an app works cleanly
  const removed = removeAgentApp(bought.character, bought.character.gear.find((g) => g.catalogId === moar.id).id);
  assert.equal(removed.gear.filter(isAgentApp).length, 4);
});

test('HusTool and Encourager DLC rolls follow Interface Kr45n1y v2.0 rules', () => {
  const fail = randomSequence([0.0], () => rollHusToolGig('ru'));
  assert.equal(fail.die, 1);
  assert.equal(fail.failed, true);
  assert.equal(fail.earnedEb, 0);

  const normal = randomSequence([0.45], () => rollHusToolGig('ru'));
  assert.equal(normal.die, 5);
  assert.equal(normal.failed, false);
  assert.equal(normal.trouble, false);
  assert.equal(normal.earnedEb, 10);

  const trouble = randomSequence([0.99], () => rollHusToolGig('ru'));
  assert.equal(trouble.die, 10);
  assert.equal(trouble.trouble, true);
  assert.equal(trouble.earnedEb, 10);
  assert.match(trouble.message, /Встречи в Найт-Сити/);

  const even = randomSequence([0.35], () => rollEncouragerTherapy('ru'));
  assert.equal(even.die, 4);
  assert.equal(even.dayDelta, -1);

  const odd = randomSequence([0.25], () => rollEncouragerTherapy('ru'));
  assert.equal(odd.die, 3);
  assert.equal(odd.dayDelta, 1);
});

test('GearSection separates Agent apps from physical inventory and supports buying, rolling, and printing', () => {
  let c = fresh();
  c = addGearToInventory(c, findGear('Агент (обычного качества)'), 1, false).character;
  // Buying via regular DataPool gearCatalog (e.g. old name "Сканер отпечатков рук") maps to book title "Сканер отпечатков ладони"
  c = addGearToInventory(c, findGear('Сканер отпечатков рук'), 1, false).character;
  assert.equal(displayAgentAppName(c.gear.find(isAgentApp), 'ru'), 'Сканер отпечатков ладони');

  const rolls = [];
  const gearView = mount(GearSection, {
    character: c,
    lang: 'ru',
    onShop: () => {},
    onUpdateCharacter: (next) => {
      c = next;
      gearView.props.character = next;
    },
    onAddRollResult: (roll) => rolls.push(roll),
  });

  // Physical inventory renders the Agent and excludes the app, while embedding AgentAppsSection
  const gearTree = gearView.render();
  const gearText = label(gearTree);
  assert.match(gearText, /Агент \(обычного качества\)/);
  assert.doesNotMatch(gearText, /Сканер отпечатков рук/);
  const embeddedApps = nodes(gearTree, (n) => n.type === AgentAppsSection);
  assert.equal(embeddedApps.length, 1);

  const view = mount(AgentAppsSection, {
    character: c,
    lang: 'ru',
    onUpdateCharacter: (next) => {
      c = next;
      view.props.character = next;
    },
    onAddRollResult: (roll) => rolls.push(roll),
  });

  const appsText = label(view.render());
  assert.match(appsText, /Приложения для Агента/);
  assert.match(appsText, /Сканер отпечатков ладони/);

  // Install preinstalled apps via button in AgentAppsSection
  button(view.render(), 'Базовые (0 eb').props.onClick();
  assert.equal(c.gear.filter(isAgentApp).length, 5);

  // Open apps modal, select HusTool, buy it, then roll PAY ME and claim +10 eb
  button(view.render(), 'Добавить приложение').props.onClick();
  nodes(view.render(), (n) => n.props['aria-label'] === 'Выбрать приложение: HusTool')[0].props.onClick();
  button(view.render(), 'Купить').props.onClick();
  assert.equal(c.cashEb, 980);
  button(view.render(), 'Закрыть').props.onClick();

  randomSequence([0.55], () => {
    button(view.render(), 'ЗАПЛАТИ МНЕ (1d10)').props.onClick();
  });
  assert.equal(rolls.length, 1);
  button(view.render(), '+10 eb в наличные').props.onClick();
  assert.equal(c.cashEb, 990);

  // PrintSheet includes dedicated Agent Apps heading
  const printTree = PrintSheet({ c, lang: 'ru' });
  const printText = label(printTree);
  assert.match(printText, /Приложения для Агента/);
  assert.match(printText, /HusTool/);
  assert.match(printText, /Сканер отпечатков ладони/);

  // TherapyModal displays Encourager hint when installed
  const enc = AGENT_APPS_CATALOG.find((a) => a.nameRu === 'Вдохновитель');
  const withEnc = addAgentApp(c, { catalogId: enc.id, name: enc.nameRu, costEb: enc.costEb, billingPeriod: 'monthly', notes: enc.descriptionRu }, false).character;
  const therapyTree = mount(TherapyModal, {
    isOpen: true,
    onClose: () => {},
    character: withEnc,
    onUpdateCharacter: () => {},
    lang: 'ru',
  }).render();
  assert.match(label(therapyTree), /Вдохновитель/);
});

test('AgentAppsSection supports creating a custom Tech application', () => {
  let c = fresh();
  const view = mount(AgentAppsSection, {
    character: c,
    lang: 'ru',
    onUpdateCharacter: (next) => {
      c = next;
      view.props.character = next;
    },
  });

  button(view.render(), 'Добавить приложение').props.onClick();
  button(view.render(), 'Своё приложение (Техник)').props.onClick();
  nodes(view.render(), (n) => n.props['aria-label'] === 'Название своего приложения')[0].props.onChange({
    target: { value: 'Сканер маячков v2' },
  });
  nodes(view.render(), (n) => n.props['aria-label'] === 'Цена своего приложения')[0].props.onChange({
    target: { value: '150' },
  });
  nodes(view.render(), (n) => n.props['aria-label'] === 'Описание своего приложения')[0].props.onChange({
    target: { value: 'Ищет скрытые маячки в радиусе 10 м.' },
  });
  button(view.render(), 'Купить').props.onClick();
  assert.equal(c.cashEb, 850);
  assert.equal(c.gear.filter(isAgentApp).length, 1);
  assert.equal(c.gear[0].name, 'Сканер маячков v2');
  assert.ok(isCharacter(c));
});
