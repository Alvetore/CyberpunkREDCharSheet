import type { Character, JournalEntry, Resource } from '../types/character';

export const resourceNames: Record<Resource, [string, string]> = {
  hpCurrent: ['ПЗ', 'HP'], luckCurrent: ['Удача', 'Luck'], humanityCurrent: ['Человечность', 'Humanity'],
  cashEb: ['Наличные', 'Cash'], bankEb: ['Банк', 'Bank'], ip: ['О.Р.', 'IP'],
  head: ['ОС головы', 'Head SP'], body: ['ОС тела', 'Body SP']
};
export function record(c: Character, event: Omit<JournalEntry, 'at' | 'session'>): Character {
  const at = Date.now();
  const entry = { at, session: c.session, ...event };
  return { ...c, updatedAt: at, journal: [entry, ...(c.journal ?? []).slice(0, 349)] };
}

function balance(c: Character, key: Resource) {
  return key === 'head' || key === 'body' ? c.armor[key].spCurrent : c[key] ?? 0;
}

export function recordChange(before: Character, after: Character, ru: boolean, reason = '', undo = false) {
  const changes = (Object.keys(resourceNames) as Resource[]).map(resource => ({
    resource, before: balance(before, resource), after: balance(after, resource)
  })).filter(change => change.before !== change.after);
  const items: string[] = [];
  for (const key of ['gear', 'cyberware', 'weapons', 'vehicles', 'spareArmor', 'programs'] as const) {
    if (before[key] === after[key]) continue;
    const prev = new Map((before[key] ?? []).map(item => [item.id, item]));
    for (const item of after[key] ?? []) {
      const old = prev.get(item.id);
      if (!old) items.push('+ ' + item.name);
      else if ('quantity' in item && 'quantity' in old && old.quantity !== item.quantity)
        items.push(item.name + ' ' + old.quantity + ' → ' + item.quantity);
      else if (JSON.stringify(old) !== JSON.stringify(item)) items.push(item.name);
      prev.delete(item.id);
    }
    for (const item of prev.values()) items.push('− ' + item.name);
  }
  for (const location of ['head', 'body', 'shield'] as const) {
    const current = after.armor[location];
    if (current?.id !== before.armor[location]?.id) items.push(current?.name ?? '− ' + before.armor[location]?.name);
  }
  if (!changes.length && !items.length && !reason && !undo) return after;
  const title = [undo ? (ru ? 'Отменено' : 'Undone') : '', reason, ...items].filter(Boolean).join(' · ');
  return record(after, { kind: undo ? 'undo' : 'change', title, changes });
}

export function describe(e: JournalEntry, ru: boolean) {
  const dv = e.roll?.targetDv;
  const outcome = dv === undefined ? '' : (ru ? 'СЛ ' : 'DV ') + dv + (e.roll?.isSuccess ? ' ✓' : ' ×');
  return [e.title, outcome, e.roll?.summary, ...(e.changes ?? []).map(d =>
    resourceNames[d.resource][ru ? 0 : 1] + ' ' + d.before + ' → ' + d.after + ' (' + (d.after > d.before ? '+' : '') + (d.after - d.before) + ')'
  )].filter(Boolean).join(' · ');
}

export function summarize(entries: JournalEntry[], ru: boolean) {
  const totals = new Map<Resource, number>();
  for (const e of entries) for (const d of e.changes ?? []) {
    totals.set(d.resource, (totals.get(d.resource) ?? 0) + d.after - d.before);
  }
  return [(ru ? 'Броски ' : 'Rolls ') + entries.filter(e => e.roll).length,
  (ru ? 'Записи ' : 'Notes ') + entries.filter(e => e.kind === 'note').length,
  ...Array.from(totals, ([key, n]) => resourceNames[key][ru ? 0 : 1] + ' ' + (n > 0 ? '+' : '') + n)].join(' · ');
}
