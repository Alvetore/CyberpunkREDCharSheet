// Optional browser tests. See README for the Playwright environment.
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { load } = require('../helpers.cjs');
const { createEmptyCharacter } = load('src/data/initialData.ts');

const origin = 'http://localhost:34653/';
const key = 'cpr_characters_v1';
const backupKey = 'cpr_characters_previous_v1';
const recoveryKey = 'cpr_characters_recovery_v1';
const characters = ['Alpha', 'Bravo'].map(name => ({
  ...createEmptyCharacter(name), id: name, handle: name, notes: 'Note ' + name,
}));
let browser, output;

before(async () => {
  const { build } = await import('vite');
  ({ output } = await build({ logLevel: 'error', build: { write: false } }));
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
});
after(async () => { await browser?.close(); });

async function openSheet(t, initial = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  t.after(() => context.close());
  context.setDefaultTimeout(10000);
  // Serve the production bundle in memory. No real site or user profile is accessed.
  await context.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(origin)) return route.abort();
    const file = output.find(asset => asset.fileName === (url.slice(origin.length) || 'index.html'));
    if (!file) return route.fulfill({ status: 404 });
    const contentType = file.fileName.endsWith('.html') ? 'text/html; charset=utf-8'
      : file.fileName.endsWith('.js') ? 'text/javascript' : 'text/css';
    return route.fulfill({ contentType, body: file.code ?? file.source });
  });
  await context.addInitScript(data => {
    if (localStorage.getItem('seeded')) return;
    for (const [k,v] of Object.entries(data)) localStorage.setItem(k,v);
    localStorage.setItem('seeded', '1');
  }, { [key]: JSON.stringify(characters), cpr_section_nav_mode: 'grid', ...initial });
  return openTab(context);
}

async function openTab(context) {
  const page = await context.newPage();
  await page.goto(origin);
  await page.locator('header select').first().waitFor();
  await waitForWrites(page);
  return page;
}

const waitForWrites = page => page.evaluate(k => navigator.locks.request(k, () => {}), key);
const read = (page, k = key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
const nameField = page => page.locator('main input[type=text]').first();
const select = (page, id) => page.locator('header select').first().selectOption(id);
async function notes(page) {
  await page.getByRole('button', { name: /Заметки/ }).last().click();
  const editor = page.locator('[contenteditable=true]').first();
  await editor.waitFor();
  return editor;
}

test('switching characters isolates undo, notes and concurrent HP edits', async t => {
  const p = await openSheet(t);
  const editor = await notes(p);
  await editor.press('End');
  await editor.press('x');
  await p.getByRole('button', { name: '-5', exact: true }).first().click();
  await select(p, 'Bravo');
  await editor.press('Control+z');
  assert.equal(await editor.innerText(), 'Note Bravo');
  await waitForWrites(p);
  assert.deepEqual((await read(p)).map(c => [c.notes, c.hpCurrent]), [['Note Alphax', 35], ['Note Bravo', 40]]);
});

test('a same-ID replacement resets the editor, and reload keeps the last character', async t => {
  const p = await openSheet(t);
  const editor = await notes(p);
  p.on('dialog', dialog => dialog.type() === 'beforeunload' ? dialog.dismiss() : dialog.accept());
  await p.locator('input[type=file]').first().setInputFiles({
    name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify([{ ...characters[0], notes: 'Restored' }])),
  });
  await p.getByText('Restored', { exact: true }).first().waitFor();
  await editor.press('Control+z');
  assert.equal(await editor.innerText(), 'Restored');
  await editor.press('End');
  await editor.press('x');
  await waitForWrites(p);
  await p.reload();
  assert.equal((await read(p))[0].notes, 'Restoredx');
});

test('removing a BODY implant at full health saves the reduced HP on reload', async t => {
  const { installCyberware } = load('src/utils/cyberware.ts');
  const graft = load('src/data/datapoolCatalog.ts').DATAPOOL_CYBERWARE.find(item => item.id === 'cat-cyber-66');
  const hero = { ...characters[0], cyberware: [{ ...graft, isInstalled: false }] };
  const { character } = installCyberware(hero, graft.id, ['body:internal']);
  character.hpCurrent = 45;
  const p = await openSheet(t, { [key]: JSON.stringify([character, characters[1]]) });
  await p.getByRole('button', { name: /Киберимпланты/ }).first().click();
  await p.getByRole('button', { name: 'Снять в инвентарь' }).click();
  await waitForWrites(p);
  await p.reload();
  const [saved, other] = await read(p);
  assert.equal(saved.hpCurrent, 40);
  assert.equal(saved.cyberware[0].isInstalled, false);
  assert.equal(other.name, 'Bravo');
});

test('the recovery button still restores a good backup after editing the fallback sheet', async t => {
  const p = await openSheet(t, { [key]: '[broken', [backupKey]: JSON.stringify(characters) });
  await nameField(p).fill('Edited fallback');
  await waitForWrites(p);
  assert.equal((await read(p, backupKey))[0].name, 'Alpha');
  assert.equal(await p.evaluate(k => localStorage.getItem(k), recoveryKey), '[broken');
  p.once('dialog', dialog => dialog.accept());
  await p.getByRole('button', { name: /Восстановить предыдущую/ }).click();
  await waitForWrites(p);
  assert.equal((await read(p))[0].name, 'Alpha');
  assert.equal(await read(p, recoveryKey), null);
});

test('a clean second tab follows edits without losing the first character', async t => {
  const a = await openSheet(t);
  const b = await openTab(a.context());
  await nameField(a).fill('Edited Alpha');
  await b.waitForFunction(() => document.querySelector('main input[type=text]').value === 'Edited Alpha');
  await select(b, 'Bravo');
  await nameField(b).fill('Edited Bravo');
  await waitForWrites(b);
  assert.deepEqual((await read(a)).map(c => c.name), ['Edited Alpha', 'Edited Bravo']);
});

test('concurrent writers keep both versions and expose the unsaved copy', async t => {
  const a = await openSheet(t);
  const b = await openTab(a.context());
  // Hold the real lock so that both edits start from the same version.
  await a.evaluate(k => new Promise(ready => {
    navigator.locks.request(k, () => new Promise(release => {
      window.releaseWrite = release;
      ready();
    }));
  }), key);
  await nameField(a).fill('First writer');
  await nameField(b).fill('Second writer');
  await a.evaluate(() => window.releaseWrite());
  await waitForWrites(b);
  await b.getByRole('alert').getByText(/Другая вкладка/).waitFor();
  assert.equal((await read(b))[0].name, 'First writer');
  assert.equal(await nameField(b).inputValue(), 'Second writer');
  assert.ok(await b.getByRole('alert').getByRole('button', { name: /Экспортировать всех/ }).isVisible());
});

const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();

test('Boosty stays in the top bar and opens independently in both layouts', async t => {
  const p = await openSheet(t);
  const target = 'https://boosty.to/alvetor';
  await p.context().route(target, route => route.fulfill({ contentType: 'text/html', body: 'Boosty' }));
  const link = p.getByRole('link', { name: /Поддержать на Boosty/ });
  assert.equal(await link.innerText(), 'Поддержать');
  const bar = p.locator('header > div').first();
  assert.equal(await bar.getByRole('link', { name: /Поддержать на Boosty/ }).count(), 1);
  const popup = p.waitForEvent('popup');
  await link.click();
  const destination = await popup;
  assert.equal(destination.url(), target);
  assert.equal(await destination.evaluate(() => window.opener), null);
  await destination.close();
  assert.equal(p.url(), origin);
  for (const width of [1280, 1152, 1024, 768, 640, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 820 });
    assert.ok(await bar.evaluate(el => el.scrollWidth <= el.clientWidth), 'header width ' + width);
    assert.ok(await link.isVisible());
  }
  await click(p, 'Игра');
  await link.waitFor();
  const box = await link.boundingBox();
  assert.ok(box.width >= 40 && box.x + box.width <= 320);
  await click(p, 'Лист');
  assert.ok(await link.isVisible());
  await p.setViewportSize({ width: 1440, height: 820 });
  assert.equal(await link.innerText(), 'Поддержать');
  await p.emulateMedia({ media: 'print' });
  assert.equal(await link.isVisible(), false);
});

test('mobile sheet keeps skill filters, logs a single balance edit and separates stored gear',async t=>{
  const p=await openSheet(t);
  await p.setViewportSize({width:390,height:844});
  const tab=name=>p.locator('nav').getByRole('button',{name}).first().click();
  await tab(/Навыки/);
  const search=p.getByPlaceholder('Поиск навыка...');
  await search.fill('Скрытность');
  await tab(/Снаряж/);
  const cash=p.getByLabel('Наличные (eb)',{exact:true});
  await cash.fill('');
  await cash.pressSequentially('1234');
  await cash.press('Enter');
  const stored=p.locator('select[aria-label^="Где хранится"]:visible').first();
  await stored.selectOption('home');
  await waitForWrites(p);
  const [a]=await read(p);
  assert.equal(a.cashEb,1234);
  assert.equal(a.journal.filter(e=>e.changes?.some(d=>d.resource==='cashEb')).length,1);
  assert.equal(a.gear[0].storage,'home');
  await tab(/Навыки/);
  assert.equal(await search.inputValue(),'Скрытность');
});

test('play keeps actions in place on desktop and bonuses readable on a narrow phone', async t => {
  const p = await openSheet(t);
  await click(p, 'Игра');
  const actions = p.locator('.game .run');
  const first = await actions.first().boundingBox();
  const second = await actions.nth(1).boundingBox();
  assert.ok(first.y === second.y && first.x < second.x);
  await actions.first().click();
  await p.locator('.roll-out').waitFor();
  assert.deepEqual(await actions.first().boundingBox(), first);
  await click(p, 'Выбрать действия');
  await p.setViewportSize({ width: 320, height: 720 });
  assert.ok(await actions.count() > 20);
  assert.ok(await actions.evaluateAll(buttons => buttons.every(button => {
    const box = button.getBoundingClientRect();
    const bonus = button.querySelector('strong');
    return box.left >= 0 && box.right <= innerWidth && button.scrollWidth <= button.clientWidth &&
      (!bonus || bonus.clientHeight < 2 * parseFloat(getComputedStyle(bonus).lineHeight));
  })));
  await p.evaluate(() => window.scrollTo(0, 900));
  const search = p.getByRole('searchbox');
  assert.ok((await search.boundingBox()).y >= 0);
  await search.fill('zzzz-test-no-such-skill');
  assert.equal(await actions.count(), 0);
  await click(p, 'Сбросить фильтры');
  assert.equal(await search.inputValue(), '');
  assert.ok(await actions.count() > 20);
});

test('play keeps a quick roll, Luck, undo, session backups and per-character favorites',async t=>{
  const p=await openSheet(t);
  await p.setViewportSize({width:320,height:820});
  await click(p,'Журнал сессий');
  await click(p,'Начать сессию');
  await p.getByPlaceholder('Заметка в журнал').fill('Контракт');
  await click(p,'Записать');
  await click(p,'Игра');
  assert.ok(await p.locator('.game nav').evaluate(nav=>Array.from(nav.children).every(b=>{
    const r=b.getBoundingClientRect();return r.left>=0&&r.right<=window.innerWidth&&r.bottom<=window.innerHeight;
  })));
  await click(p,'-5');
  await click(p,'Отменить последнее изменение');
  await click(p,'Навыки');
  const search=p.getByPlaceholder('Найти навык или действие');
  await search.fill('Скрытность');
  await p.locator('.pin').click();
  await click(p,'Игра');
  await click(p,'Навыки');
  assert.equal(await search.inputValue(),'Скрытность');
  await click(p,'Без СЛ');
  await p.getByLabel('Удача').fill('2');
  await p.getByLabel('Поправка').fill('-1');
  await click(p,'15');
  await p.locator('.run').click();
  await waitForWrites(p);
  const [a,b]=await read(p);
  assert.equal(a.hpCurrent,40);
  assert.equal(a.luckCurrent,4);
  assert.ok(!a.favorites.includes('skill:stealth'));
  const roll=a.journal[0].roll;
  assert.equal(roll.targetDv,15);
  assert.equal(roll.total,roll.diceTotal+roll.baseVal+1);
  assert.equal(b.journal,undefined);
  await p.reload();
  assert.match(await p.locator('.roll-out').innerText(),/Скрытность/);
  await click(p,'Журнал');
  const entry=p.locator('.journal .roll-out').first();
  assert.equal(await entry.locator('strong').innerText(),String(roll.total));
  assert.match(await entry.locator('summary').innerText(),roll.isSuccess?/Успех/:/Провал/);
  assert.equal(await entry.locator('p').isVisible(),false);
  await entry.locator('summary').click();
  assert.equal(await entry.locator('p').innerText(),roll.summary);
  await click(p,'Завершить сессию');
  const download=p.waitForEvent('download');
  await click(p,'Markdown');
  const file=await download;
  assert.match(file.suggestedFilename(),/\.md$/);
  const chunks=[];
  for await(const chunk of await file.createReadStream())chunks.push(chunk);
  const markdown=Buffer.concat(chunks).toString('utf8');
  assert.match(markdown,/Контракт/);
  assert.match(markdown,/Скрытность · СЛ 15/);
  assert.match(markdown,/Удача -2/);
  await p.getByText(/Резервные копии · 2/).click();
  await click(p,'Восстановить копию');
  await waitForWrites(p);
  const restored=await read(p);
  assert.equal(restored.length,3);
  assert.notEqual(restored[0].id,restored[2].id);
  await p.locator('.player select').selectOption('Bravo');
  await click(p,'Игра');
  assert.equal(await p.locator('.roll-out').count(),0);
});

test('Streetrat draft resumes and locked STATs survive reroll, then successful save clears draft',async t=>{
  const p=await openSheet(t);
  const open=()=>p.locator('header [title^=Конструктор]').first().click();
  await open();
  await p.locator('input[value="Новый бегущий"]').fill('Демо');
  await click(p,'Случайный Streetrat');
  await p.getByLabel('STAT + роль').check();
  const before=await read(p,'cpr_wizard_v1');
  await p.reload();
  await open();
  await p.getByText('Черновик восстановлен').waitFor();
  await click(p,'Случайный Streetrat');
  await click(p,'СОЗДАТЬ ПЕРСОНАЖА');
  await waitForWrites(p);
  const created=(await read(p))[2];
  assert.equal(created.name,'Демо');
  assert.deepEqual(created.stats,before.stats);
  assert.equal(created.role,before.role);
  assert.equal(await read(p,'cpr_wizard_v1'),null);
});

test('wishlist and cart keep correct totals and log one payment',async t=>{
  const p=await openSheet(t);
  await click(p,'Игра');await click(p,'Магазин');
  await p.locator('[aria-label="DataPool"] input[placeholder*="Поиск"]').fill('Сумка Медтеха');
  await p.getByRole('button',{name:/В избранное Сумка/}).first().click();
  await click(p,'Сравнить');
  await click(p,'+ В корзину');await click(p,'+ В корзину');
  await p.getByRole('button',{name:/Корзина \(2\).*200 eb/}).click();
  await click(p,'Оформить заказ');await waitForWrites(p);
  const [a]=await read(p);
  assert.equal(a.cashEb,300);
  assert.equal(a.wishlist.length,1);
  assert.equal(a.journal.filter(e=>e.changes?.some(d=>d.resource==='cashEb')).length,1);
});

test('a failed creation write keeps the wizard draft for recovery',async t=>{
  const p=await openSheet(t);
  await p.locator('header [title^=Конструктор]').first().click();
  await p.locator('input[value="Новый бегущий"]').fill('Резерв');
  await click(p,'Случайный Streetrat');
  await p.evaluate(k=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(name,value){
      if(name===k)throw new DOMException('Quota exceeded','QuotaExceededError');
      write.call(this,name,value);
    };
  },key);
  await click(p,'СОЗДАТЬ ПЕРСОНАЖА');
  await waitForWrites(p);
  await p.getByText(/Не удалось сохранить лист/).waitFor();
  assert.equal((await read(p,'cpr_wizard_v1')).name,'Резерв');
  assert.equal((await read(p)).length,2);
});

test('profile, linked mission and IP survive reload and transfer to notes',async t=>{
  const p=await openSheet(t);
  await click(p,'Игра');await click(p,'Досье');
  await p.getByText('Портрет и цвет',{exact:true}).click();
  await p.locator('.dossier input[type=file]').setInputFiles('public/app-192.png');
  await p.locator('img.portrait').waitFor();
  await click(p,'Цвет #50c8ff');
  await p.getByPlaceholder('Имя или организация').fill('Ли');await click(p,'Добавить контакт');
  await p.getByPlaceholder('Название задания').fill('Сделка');
  await p.getByLabel('Связанный контакт').selectOption({label:'Ли'});
  await click(p,'Добавить задание');
  await p.getByPlaceholder('Что произошло').fill('Встреча');await click(p,'Добавить событие');
  await p.getByPlaceholder('+ / − IP').fill('60');await p.getByPlaceholder('За что').fill('Контракт');
  await click(p,'Записать · 60 IP');
  await waitForWrites(p);
  await p.reload();await click(p,'Досье');
  const [c]=await read(p);
  assert.equal(c.dossier.missions[0].contact,c.dossier.contacts[0].id);
  assert.equal(c.ip,60);
  assert.equal(c.accent,'#50c8ff');
  assert.match(c.avatarUrl,/^data:image\/jpeg;base64,/);
  await p.getByRole('button',{name:'В заметки'}).nth(1).click();
  assert.match(await p.locator('.tiptap').first().innerText(),/Сделка · Ли/);
});
