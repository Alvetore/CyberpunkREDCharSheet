import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Coins,
  Dices,
  Download,
  Plus,
  Power,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Character, GearItem, RollResult } from '../types/character';
import { Language } from '../locales/i18n';
import { sfx } from '../utils/audio';
import { gearPrice } from '../utils/gear';
import { Modal } from './Modal';
import { useCatalogNotice } from './CatalogNotice';
import {
  AGENT_APP_GROUPS,
  AGENT_APPS_CATALOG,
  AgentAppCatalogEntry,
  AgentAppGroup,
  PREINSTALLED_AGENT_APPS,
} from '../data/agentAppsCatalog';
import {
  addAgentApp,
  agentAppErrorMessage,
  displayAgentAppDescription,
  displayAgentAppName,
  getAgentAppDefinition,
  getAgentSummary,
  installPreinstalledAgentApps,
  isEncouragerApp,
  isGuardBoxApp,
  isHusToolApp,
  payMonthlyAppSubscriptions,
  removeAgentApp,
  rollEncouragerTherapy,
  rollHusToolGig,
  toggleAgentAppActive,
} from '../utils/agentApps';

interface AgentAppsSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onAddRollResult?: (roll: RollResult) => void;
  lang: Language;
}

type AppFeedback = {
  tone: 'info' | 'success' | 'warning';
  text: string;
  payoutEb?: number;
};

const QUALITY_LABELS = {
  Poor: { ru: 'Плохое к-во', en: 'Poor' },
  Standard: { ru: 'Стандартное к-во', en: 'Standard' },
  Excellent: { ru: 'Отличное к-во', en: 'Excellent' },
} as const;

export const AgentAppsSection: React.FC<AgentAppsSectionProps> = ({
  character,
  onUpdateCharacter,
  onAddRollResult,
  lang,
}) => {
  const ru = lang === 'ru';
  const summary = useMemo(() => getAgentSummary(character), [character]);
  const ownedCatalogIds = useMemo(
    () => new Set(summary.apps.map((app) => app.catalogId).filter(Boolean)),
    [summary.apps]
  );
  const missingPreinstalledCount = useMemo(
    () => PREINSTALLED_AGENT_APPS.filter((entry) => !ownedCatalogIds.has(entry.id)).length,
    [ownedCatalogIds]
  );

  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [groupFilter, setGroupFilter] = useState<'all' | AgentAppGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<AgentAppCatalogEntry | null>(AGENT_APPS_CATALOG[5] ?? null);
  const [customDraft, setCustomDraft] = useState({
    name: '',
    costEb: 0,
    monthly: false,
    notes: '',
  });
  const [useCustomMode, setUseCustomMode] = useState(false);
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState<AppFeedback | null>(null);
  const notice = useCatalogNotice(lang);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AGENT_APPS_CATALOG.filter((entry) => {
      if (groupFilter !== 'all' && entry.group !== groupFilter) return false;
      if (!q) return true;
      return [
        entry.nameRu,
        entry.nameEn,
        entry.developerRu ?? '',
        entry.developerEn ?? '',
        entry.summaryRu,
        entry.summaryEn,
        entry.descriptionRu,
        entry.sourceRu,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [groupFilter, searchQuery]);

  const handleOpenModal = () => {
    sfx.playClick();
    setShowCatalogModal(true);
    setModalError('');
    setUseCustomMode(false);
    notice.reset();
  };

  const handleInstallPreinstalled = () => {
    sfx.playClick();
    const { character: next, addedCount } = installPreinstalledAgentApps(character, lang);
    if (addedCount > 0) {
      onUpdateCharacter(next);
      setFeedback({
        tone: 'success',
        text: ru
          ? `Установлены базовые приложения Ziggurat (${addedCount} шт., 0 eb): Сразу Спроси Сашу, Вавилон Чат, Garden, Z-Почта.`
          : `Installed preinstalled Ziggurat apps (${addedCount}, 0 eb): Just Ask Sasha, BabelChat, Garden, ZMail.`,
      });
    }
  };

  const handleCommitApp = (purchase: boolean) => {
    sfx.playClick();
    const draft = useCustomMode
      ? {
          name: customDraft.name,
          costEb: Number(customDraft.costEb),
          billingPeriod: customDraft.monthly ? ('monthly' as const) : undefined,
          notes: customDraft.notes,
        }
      : selectedEntry
      ? {
          catalogId: selectedEntry.id,
          name: ru ? selectedEntry.nameRu : selectedEntry.nameEn,
          costEb: selectedEntry.costEb,
          billingPeriod: selectedEntry.billingPeriod,
          notes: ru ? selectedEntry.descriptionRu : selectedEntry.descriptionEn,
          sourceUrl: selectedEntry.sourceUrl,
          priceLabel: `${selectedEntry.costEb} eb (${ru ? selectedEntry.priceCategoryRu : selectedEntry.priceCategoryEn})`,
        }
      : { name: '', costEb: 0, notes: '' };

    const result = addAgentApp(character, draft, purchase);
    if (!result.character) {
      setModalError(agentAppErrorMessage(result.error!, lang));
      return;
    }

    onUpdateCharacter(result.character);
    setModalError('');
    notice.added(draft.name.trim(), 1);
    if (useCustomMode) {
      setCustomDraft({ name: '', costEb: 0, monthly: false, notes: '' });
    }
  };

  const handlePaySubscriptions = () => {
    sfx.playClick();
    const result = payMonthlyAppSubscriptions(character);
    if (!result.character) {
      setFeedback({
        tone: 'warning',
        text: ru
          ? `Недостаточно наличных для оплаты подписок (${summary.monthlySubscriptionEb.toLocaleString(lang)} eb).`
          : `Not enough cash to pay app subscriptions (${summary.monthlySubscriptionEb.toLocaleString(lang)} eb).`,
      });
      return;
    }
    onUpdateCharacter(result.character);
    setFeedback({
      tone: 'success',
      text: ru
        ? `Подписки на приложения оплачены (−${result.paidEb.toLocaleString(lang)} eb из наличных).`
        : `App subscriptions paid (−${result.paidEb.toLocaleString(lang)} eb from cash).`,
    });
  };

  const handleHusToolRoll = () => {
    sfx.playDiceRoll();
    const outcome = rollHusToolGig(lang);
    onAddRollResult?.(outcome.roll);
    setFeedback({
      tone: outcome.failed ? 'warning' : outcome.trouble ? 'warning' : 'success',
      text: outcome.message,
      payoutEb: outcome.earnedEb > 0 ? outcome.earnedEb : undefined,
    });
  };

  const handleEncouragerRoll = () => {
    sfx.playDiceRoll();
    const outcome = rollEncouragerTherapy(lang);
    onAddRollResult?.(outcome.roll);
    setFeedback({
      tone: outcome.dayDelta < 0 ? 'success' : 'warning',
      text: outcome.message,
    });
  };

  const handleClaimPayout = (amount: number) => {
    sfx.playClick();
    onUpdateCharacter({ ...character, cashEb: character.cashEb + amount });
    setFeedback({
      tone: 'success',
      text: ru
        ? `Зачислено +${amount} eb в наличные за поручение HusTool.`
        : `Added +${amount} eb to cash from HusTool gig.`,
    });
  };

  const activeDraftCost = useCustomMode ? Number(customDraft.costEb) || 0 : selectedEntry?.costEb ?? 0;
  const activeDraftMonthly = useCustomMode ? customDraft.monthly : selectedEntry?.billingPeriod === 'monthly';

  return (
    <section className="ui-section" aria-label={ru ? 'Приложения для Агента' : 'Agent apps'}>
      {/* Section Header */}
      <div className="ui-heading">
        <div>
          <h2 className="ui-section-slash flex items-center gap-2">
            <Smartphone size={18} className="text-[var(--ui-info)] shrink-0" />
            <span>{ru ? 'Приложения для Агента' : 'Agent Apps'}</span>
            <small className="ui-badge">{summary.apps.length}</small>
            {summary.monthlySubscriptionEb > 0 && (
              <small className="ui-badge money font-mono">
                {summary.monthlySubscriptionEb.toLocaleString(lang)} eb{ru ? '/мес.' : '/mo.'}
              </small>
            )}
          </h2>
          <p className="ui-heading-sub">
            {ru
              ? 'Купленные и предустановленные приложения по правилам DLC «Все об агентах» (Interface Kr45n1y v2.0).'
              : 'Owned and preinstalled apps following the All About Agents DLC rules.'}
          </p>
        </div>

        <div className="ui-actions">
          {missingPreinstalledCount > 0 && (
            <button
              type="button"
              onClick={handleInstallPreinstalled}
              title={
                ru
                  ? 'Бесплатные приложения Ziggurat: Сразу Спроси Сашу, Вавилон Чат, Garden, Z-Почта'
                  : 'Free Ziggurat apps: Just Ask Sasha, BabelChat, Garden, ZMail'
              }
            >
              <Download size={15} />
              <span>{ru ? `Базовые (0 eb · +${missingPreinstalledCount})` : `Basic (0 eb · +${missingPreinstalledCount})`}</span>
            </button>
          )}
          <button type="button" onClick={handleOpenModal} className="primary">
            <Plus size={15} />
            <span>{ru ? 'Добавить приложение' : 'Add app'}</span>
          </button>
        </div>
      </div>

      {/* Agent Hardware Status & Active Bonuses */}
      <div className="ui-inset space-y-2.5 text-xs">
        {summary.hasAgent ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--ui-text)]">
              {ru ? 'Устройства:' : 'Devices:'}
            </span>
            {summary.agents.map((agent) => (
              <span
                key={agent.id}
                className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-[var(--ui-line)] bg-[var(--ui-panel)] px-2 py-1 text-[var(--ui-text)]"
              >
                <strong>{agent.name}</strong>
                <span className="text-[var(--ui-muted)]">
                  · {QUALITY_LABELS[agent.quality][lang]}
                </span>
                {agent.isInternal ? (
                  <span className="text-[var(--ui-info)]">
                    {ru ? '· Внутренний (не взламывается Взломщиком)' : '· Internal (immune to Cracker)'}
                  </span>
                ) : (
                  <span className="font-mono text-[var(--ui-muted)]">
                    {ru
                      ? `· Взлом СЛ ${agent.hackDvRemote} удал. / ${agent.hackDvPhysical} физ.`
                      : `· Hack DV${agent.hackDvRemote} remote / DV${agent.hackDvPhysical} phys.`}
                  </span>
                )}
              </span>
            ))}
          </div>
        ) : (
          <div className="flex items-start gap-2 text-[var(--ui-money)]">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>
              {ru
                ? 'Агент не найден в инвентаре или киберимплантах. Добавьте Агент (например, Zetatech Grade A или внутренний Агент), чтобы получать бонус +2 к Поиску информации и использовать приложения.'
                : 'No Agent detected in inventory or cyberware. Add an Agent (e.g. Zetatech Grade A or Internal Agent) for +2 Library Search and app access.'}
            </span>
          </div>
        )}

        {/* Active mechanical bonuses & subscription action */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--ui-line)]/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {summary.hasAgent && (
              <span className={`ui-badge ${summary.hasMoarSaai ? 'success' : 'info'}`}>
                <Sparkles size={12} />
                {ru
                  ? `Поиск информации +${summary.librarySearchBonus}${summary.hasMoarSaai ? ' (Больше САИИ)' : ' (Агент)'}`
                  : `Library Search +${summary.librarySearchBonus}${summary.hasMoarSaai ? ' (MoarSAAI)' : ' (Agent)'}`}
              </span>
            )}
            {summary.hasAgent && (
              <span className="ui-badge">
                {ru ? 'Гардероб и стиль +2 (по совету Агента)' : 'Wardrobe & Style +2 (Agent advice)'}
              </span>
            )}
            {summary.wardrobeMerlynBonus > 0 && (
              <span className="ui-badge info">
                {ru ? 'Гардероб и стиль +1 (Merlyn)' : 'Wardrobe & Style +1 (Merlyn)'}
              </span>
            )}
            {summary.localExpertBonus > 0 && (
              <span className="ui-badge success">
                {ru ? 'Знание района +1 (Городская База Данных)' : 'Local Expert +1 (City Database)'}
              </span>
            )}
            {summary.hasEncourager && (
              <span className="ui-badge info">
                {ru ? 'Вдохновитель: ±1 день к терапии' : 'Encourager: ±1 day therapy'}
              </span>
            )}
          </div>

          {summary.monthlySubscriptionEb > 0 && (
            <button
              type="button"
              onClick={handlePaySubscriptions}
              className="ui-btn money min-h-[32px] py-1 px-2.5 text-xs"
            >
              <Coins size={13} />
              <span>
                {ru
                  ? `Оплатить подписки (−${summary.monthlySubscriptionEb.toLocaleString(lang)} eb)`
                  : `Pay subscriptions (−${summary.monthlySubscriptionEb.toLocaleString(lang)} eb)`}
              </span>
            </button>
          )}
        </div>

        {/* DLC quick reference */}
        <details className="pt-1">
          <summary className="cursor-pointer text-[var(--ui-muted)] hover:text-[var(--ui-text)] inline-flex items-center gap-1.5 font-medium">
            <BookOpen size={13} />
            <span>{ru ? 'Справка по правилам DLC «Все об агентах»' : 'All About Agents DLC quick reference'}</span>
          </summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 text-[11px] text-[var(--ui-muted)] leading-relaxed">
            <div className="rounded-lg border border-[var(--ui-line)] bg-[var(--ui-panel)] p-2.5 space-y-1">
              <div className="font-semibold text-[var(--ui-text)]">
                {ru ? 'Взлом Агента (Электроника/Безопасность, 1 мин)' : 'Hacking an Agent (Electronics/Security, 1 min)'}
              </div>
              <p>
                {ru
                  ? 'Удалённо (нужен Взломщик, до 20 м, только внешние Агенты): Плохой СЛ17 · Стандарт СЛ21 · Отличный СЛ24.'
                  : 'Remote (requires Cracker, ≤20 m, external Agents only): Poor DV17 · Standard DV21 · Excellent DV24.'}
              </p>
              <p>
                {ru
                  ? 'Физически (в руках): Плохой СЛ15 · Стандарт СЛ17 · Отличный СЛ21. Соц. инженерия даёт +2; Свисток для Обработки добавляет Интерфейс.'
                  : 'Physical access: Poor DV15 · Standard DV17 · Excellent DV21. Social engineering +2; Processing Whistle adds Interface.'}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--ui-line)] bg-[var(--ui-panel)] p-2.5 space-y-1">
              <div className="font-semibold text-[var(--ui-text)]">
                {ru ? 'Команды, защита и хранение' : 'Commands, defense & storage'}
              </div>
              <p>
                {ru
                  ? 'Внедрение 1 команды: базовая 3 сек (1 раунд), основная 1 мин (запуск приложения/звонок/файл), защитная 5 мин (слежка/бэкдор до 24 ч).'
                  : 'Inject 1 command: Basic 3s (1 rnd), Core 1 min (launch app/call/file), Security 5 min (tracking/backdoor up to 24h).'}
              </p>
              <p>
                {ru
                  ? 'Перезагрузка (5 мин) отключает Взломщик и снимает активные команды. Автоматического облачного бэкапа не существует.'
                  : 'Rebooting (5 min) kicks the Cracker and clears active commands. No automatic cloud backup exists.'}
              </p>
            </div>
          </div>
        </details>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`ui-alert ${feedback.tone} flex flex-wrap items-center justify-between gap-2 text-xs`}
        >
          <span>{feedback.text}</span>
          <div className="flex items-center gap-2">
            {feedback.payoutEb && (
              <button
                type="button"
                onClick={() => handleClaimPayout(feedback.payoutEb!)}
                className="ui-btn success min-h-[30px] py-1 px-2.5 text-xs"
              >
                <Coins size={13} />
                <span>{ru ? `+${feedback.payoutEb} eb в наличные` : `+${feedback.payoutEb} eb to cash`}</span>
              </button>
            )}
            <button
              type="button"
              aria-label={ru ? 'Скрыть уведомление' : 'Dismiss notice'}
              onClick={() => setFeedback(null)}
              className="ui-btn icon-btn min-h-[28px] min-w-[28px]"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Owned Apps Grid */}
      {summary.apps.length === 0 ? (
        <div className="ui-inset text-sm text-[var(--ui-muted)] flex flex-wrap items-center justify-between gap-3">
          <span>
            {ru
              ? 'На Агенте пока нет сохранённых приложений. Установите бесплатный базовый набор Ziggurat или купите приложения из каталога DLC.'
              : 'No Agent apps saved yet. Install the free Ziggurat starter bundle or buy apps from the DLC catalog.'}
          </span>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-3">
          {summary.apps.map((item: GearItem) => {
            const def = getAgentAppDefinition(item);
            const active = item.isActive !== false;
            const title = displayAgentAppName(item, lang);
            const description = displayAgentAppDescription(item, lang);
            const isGuardBox = isGuardBoxApp(item);
            const guardBoxWarning = isGuardBox && summary.hasOnlyInternalAgent;
            const isHusTool = isHusToolApp(item);
            const isEncourager = isEncouragerApp(item);

            return (
              <article
                key={item.id}
                className="ui-inset flex flex-col justify-between gap-2.5 transition"
                style={!active ? { opacity: 0.68 } : undefined}
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="text-sm text-[var(--ui-text)] block leading-snug">
                        {title}
                      </strong>
                      {(def?.developerRu || def?.sourceRu) && (
                        <span className="text-[11px] text-[var(--ui-muted)] block">
                          {[ru ? def.developerRu : def.developerEn, ru ? def.sourceRu : def.sourceEn]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <span className={`ui-badge font-mono ${item.costEb === 0 ? 'success' : 'money'}`}>
                        {gearPrice(item, lang)}
                      </span>
                      <span className={`ui-badge ${active ? 'info' : ''}`}>
                        {active
                          ? ru
                            ? 'Установлено'
                            : 'Active'
                          : ru
                          ? 'Отключено'
                          : 'Disabled'}
                      </span>
                    </div>
                  </div>

                  {def && (
                    <p className="text-xs text-[var(--ui-text)] leading-relaxed">
                      {ru ? def.summaryRu : def.summaryEn}
                    </p>
                  )}

                  {guardBoxWarning && (
                    <p className="text-[11px] text-[var(--ui-danger)] flex items-center gap-1.5">
                      <ShieldAlert size={13} className="shrink-0" />
                      <span>
                        {ru
                          ? 'Охранный Бокс не работает с внутренними агентами (нужен внешний Агент).'
                          : 'GuardBox does not work with Internal Agents (requires an external Agent).'}
                      </span>
                    </p>
                  )}

                  {description && (
                    <details className="text-xs text-[var(--ui-muted)]">
                      <summary className="cursor-pointer hover:text-[var(--ui-text)]">
                        {ru ? 'Описание по книге' : 'Full rules'}
                      </summary>
                      <p className="whitespace-pre-line mt-1.5 leading-relaxed max-h-44 overflow-y-auto">
                        {description}
                      </p>
                    </details>
                  )}
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ui-line)]/80">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isHusTool && active && (
                      <button
                        type="button"
                        onClick={handleHusToolRoll}
                        className="ui-btn money min-h-[32px] py-1 px-2.5 text-xs"
                      >
                        <Dices size={13} />
                        <span>{ru ? 'ЗАПЛАТИ МНЕ (1к10)' : 'PAY ME (1d10)'}</span>
                      </button>
                    )}
                    {isEncourager && active && (
                      <button
                        type="button"
                        onClick={handleEncouragerRoll}
                        className="ui-btn info min-h-[32px] py-1 px-2.5 text-xs"
                      >
                        <Dices size={13} />
                        <span>{ru ? 'Эффект терапии (1к10)' : 'Therapy roll (1d10)'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={`${active ? (ru ? 'Отключить' : 'Disable') : ru ? 'Включить' : 'Enable'} ${title}`}
                      onClick={() => {
                        sfx.playClick();
                        onUpdateCharacter(toggleAgentAppActive(character, item.id));
                      }}
                      className="ui-btn subtle min-h-[32px] py-1 px-2.5 text-xs"
                    >
                      <Power size={13} />
                      <span>{active ? (ru ? 'Отключить' : 'Disable') : ru ? 'Включить' : 'Enable'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={`${ru ? 'Удалить приложение' : 'Remove app'} ${title}`}
                    onClick={() => {
                      sfx.playClick();
                      onUpdateCharacter(removeAgentApp(character, item.id));
                    }}
                    className="ui-btn icon-btn min-h-[32px] min-w-[32px] text-[var(--ui-muted)] hover:text-[var(--ui-danger)]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Agent Apps Catalog Modal */}
      {showCatalogModal && (
        <Modal
          label={ru ? 'Каталог приложений для Агента' : 'Agent Apps Catalog'}
          onClose={() => setShowCatalogModal(false)}
        >
          <div className="ui-modal-shell wide">
            <div className="ui-modal-head">
              <h3>
                <Smartphone size={18} className="text-[var(--ui-info)]" />
                <span>{ru ? 'Каталог приложений для Агента' : 'Agent Apps Catalog'}</span>
              </h3>
              <button
                type="button"
                aria-label={ru ? 'Закрыть каталог приложений' : 'Close apps catalog'}
                onClick={() => setShowCatalogModal(false)}
                className="ui-btn icon-btn"
              >
                <X size={18} />
              </button>
            </div>

            <div className="ui-modal-body space-y-3">
              {/* Mode Switch: Catalog vs Custom */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={!useCustomMode}
                  onClick={() => {
                    setUseCustomMode(false);
                    setModalError('');
                  }}
                  className="ui-btn min-h-[36px] text-xs"
                >
                  {ru ? 'Каталог DLC и книг' : 'DLC & Book Catalog'}
                </button>
                <button
                  type="button"
                  aria-pressed={useCustomMode}
                  onClick={() => {
                    setUseCustomMode(true);
                    setModalError('');
                  }}
                  className="ui-btn min-h-[36px] text-xs"
                >
                  {ru ? 'Своё приложение (Техник)' : 'Custom App (Tech)'}
                </button>
              </div>

              {!useCustomMode ? (
                <>
                  {/* Filter pills + search */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={groupFilter === 'all'}
                      onClick={() => setGroupFilter('all')}
                      className="ui-btn min-h-[32px] py-1 px-2.5 text-xs"
                    >
                      {ru ? `Все (${AGENT_APPS_CATALOG.length})` : `All (${AGENT_APPS_CATALOG.length})`}
                    </button>
                    {AGENT_APP_GROUPS.map((group) => {
                      const count = AGENT_APPS_CATALOG.filter((item) => item.group === group.id).length;
                      return (
                        <button
                          key={group.id}
                          type="button"
                          aria-pressed={groupFilter === group.id}
                          onClick={() => setGroupFilter(group.id)}
                          className="ui-btn min-h-[32px] py-1 px-2.5 text-xs"
                        >
                          {group[lang]} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <label className="ui-field">
                    <span>{ru ? 'Поиск приложения' : 'Search apps'}</span>
                    <div className="relative flex items-center">
                      <Search size={15} className="absolute left-3 text-[var(--ui-muted)] pointer-events-none" />
                      <input
                        type="search"
                        aria-label={ru ? 'Поиск приложения' : 'Search apps'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={ru ? 'Название, разработчик или эффект...' : 'Name, developer or effect...'}
                        style={{ paddingLeft: '2.1rem' }}
                      />
                    </div>
                  </label>

                  {/* Catalog Cards */}
                  <div
                    role="region"
                    aria-label={ru ? 'Список приложений' : 'Apps list'}
                    className="grid md:grid-cols-2 gap-2 max-h-[32dvh] overflow-y-auto pr-1"
                  >
                    {filteredCatalog.map((entry) => {
                      const isSelected = selectedEntry?.id === entry.id;
                      const isOwned = ownedCatalogIds.has(entry.id);
                      const entryName = ru ? entry.nameRu : entry.nameEn;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${ru ? 'Выбрать приложение' : 'Select app'}: ${entryName}`}
                          onClick={() => {
                            setSelectedEntry(entry);
                            setModalError('');
                          }}
                          className="text-left rounded-lg border p-2.5 min-w-0 transition space-y-1"
                          style={
                            isSelected
                              ? { background: 'var(--ui-tint-info)', borderColor: 'var(--ui-border-info)' }
                              : { background: 'var(--ui-canvas)', borderColor: 'var(--ui-line)' }
                          }
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--ui-text)] leading-tight">
                              {entryName}
                            </span>
                            <span className={`text-xs font-mono shrink-0 ${entry.costEb === 0 ? 'text-[var(--ui-success)]' : 'text-[var(--ui-money)]'}`}>
                              {gearPrice(entry, lang)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ui-muted)]">
                            {entry.developerRu && <span>{ru ? entry.developerRu : entry.developerEn}</span>}
                            <span>· {ru ? entry.sourceRu : entry.sourceEn}</span>
                            {isOwned && (
                              <span className="inline-flex items-center gap-0.5 text-[var(--ui-success)] font-semibold">
                                <Check size={11} />
                                {ru ? 'Уже есть' : 'Owned'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--ui-muted)] line-clamp-2">
                            {ru ? entry.summaryRu : entry.summaryEn}
                          </p>
                        </button>
                      );
                    })}
                    {filteredCatalog.length === 0 && (
                      <p className="text-xs text-[var(--ui-muted)] py-4 col-span-full">
                        {ru ? 'Приложения не найдены.' : 'No apps found.'}
                      </p>
                    )}
                  </div>

                  {/* Selected App Preview */}
                  {selectedEntry && (
                    <div className="ui-inset space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-[var(--ui-info)]">
                          {ru ? selectedEntry.nameRu : selectedEntry.nameEn}
                        </p>
                        <span className="ui-badge money font-mono">
                          {gearPrice(selectedEntry, lang)}
                        </span>
                      </div>
                      <p className="text-[var(--ui-muted)] whitespace-pre-line max-h-32 overflow-y-auto leading-relaxed">
                        {ru ? selectedEntry.descriptionRu : selectedEntry.descriptionEn}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid gap-3">
                  <p className="text-xs text-[var(--ui-muted)]">
                    {ru
                      ? 'По правилам DLC «Все об агентах» (стр. 132), компетентный Техник может написать пользовательское приложение для конкретной задачи.'
                      : 'Per All About Agents DLC, a skilled Tech can write custom applications for specific purposes.'}
                  </p>
                  <label className="ui-field">
                    <span>{ru ? 'Название приложения' : 'App name'}</span>
                    <input
                      type="text"
                      aria-label={ru ? 'Название своего приложения' : 'Custom app name'}
                      value={customDraft.name}
                      onChange={(e) => {
                        setCustomDraft({ ...customDraft, name: e.target.value });
                        setModalError('');
                      }}
                      placeholder={ru ? 'Например: Сканер маячков v2' : 'e.g. Beacon Scanner v2'}
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                    <label className="ui-field">
                      <span>{ru ? 'Цена (eb)' : 'Price (eb)'}</span>
                      <input
                        type="number"
                        min={0}
                        aria-label={ru ? 'Цена своего приложения' : 'Custom app price'}
                        value={customDraft.costEb}
                        onChange={(e) => {
                          setCustomDraft({ ...customDraft, costEb: Number(e.target.value) });
                          setModalError('');
                        }}
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[var(--ui-text)] pb-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={customDraft.monthly}
                        onChange={(e) => setCustomDraft({ ...customDraft, monthly: e.target.checked })}
                        className="w-4 h-4 rounded"
                      />
                      <span>{ru ? 'Ежемесячная подписка (/мес.)' : 'Monthly subscription (/mo.)'}</span>
                    </label>
                  </div>
                  <label className="ui-field">
                    <span>{ru ? 'Описание и эффект' : 'Description & rules'}</span>
                    <textarea
                      rows={3}
                      aria-label={ru ? 'Описание своего приложения' : 'Custom app description'}
                      value={customDraft.notes}
                      onChange={(e) => setCustomDraft({ ...customDraft, notes: e.target.value })}
                      placeholder={ru ? 'Что делает приложение...' : 'What the app does...'}
                    />
                  </label>
                </div>
              )}

              {/* Cost summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ui-muted)]">
                <span>
                  {ru ? 'Стоимость:' : 'Cost:'}{' '}
                  <b className="font-mono text-[var(--ui-money)]">
                    {activeDraftCost === 0
                      ? ru
                        ? 'Бесплатно'
                        : 'Free'
                      : `${activeDraftCost.toLocaleString(lang)} eb${activeDraftMonthly ? (ru ? ' / мес.' : ' / mo.') : ''}`}
                  </b>
                </span>
                <span className="font-mono">
                  {ru ? 'Наличные:' : 'Cash:'} {character.cashEb.toLocaleString(lang)} eb
                </span>
              </div>

              {modalError && (
                <p role="alert" className="ui-alert text-xs">
                  {modalError}
                </p>
              )}
              {notice.notice}
            </div>

            <div className="ui-modal-foot">
              <button type="button" onClick={() => setShowCatalogModal(false)} className="ui-btn">
                {ru ? 'Закрыть' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => handleCommitApp(false)}
                className="ui-btn subtle"
              >
                {ru ? 'Добавить без покупки' : 'Add owned'}
              </button>
              <button
                type="button"
                onClick={() => handleCommitApp(true)}
                className="ui-btn primary"
              >
                {activeDraftCost === 0
                  ? ru
                    ? 'Установить (0 eb)'
                    : 'Install (0 eb)'
                  : ru
                  ? 'Купить'
                  : 'Buy'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
};
