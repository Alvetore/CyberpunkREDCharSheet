import React, { useState } from 'react';
import { Character, Skill, SkillCategory, StatKey } from '../types/character';
import { Language, translations } from '../locales/i18n';
import { CPR_SKILLS } from '../data/initialData';
import { roleName } from '../locales/roles';
import { CPR_ROLE_PACKAGES } from '../data/roleTemplates';
import { sfx } from '../utils/audio';
import { armorPenalty as getArmorPenalty, isTrainedSkill, martialArtsLevel, skillParts, woundPenalty as getWoundPenalty } from '../utils/rules';
import {
  BookOpen, Search, ShieldAlert, HeartPulse, Trash2, Plus, Wand2, X, Dices,
  Eye, Activity, Route, GraduationCap, Swords, Sparkles, Crosshair, MessagesSquare, Wrench, type LucideIcon
} from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

interface SkillsSectionProps {
  character: Character;
  onUpdateCharacter: (char: Character) => void;
  onRollSkill: (skill: Skill, effectiveBase: number) => void;
  lang: Language;
  dualTerms: boolean;
}

interface CategoryConfig {
  key: SkillCategory;
  translationKey: keyof typeof translations['ru'];
}

const CATEGORY_MAP: CategoryConfig[] = [
  { key: 'Awareness', translationKey: 'catAwareness' },
  { key: 'Body', translationKey: 'catBody' },
  { key: 'Control', translationKey: 'catControl' },
  { key: 'Education', translationKey: 'catEducation' },
  { key: 'Fighting', translationKey: 'catFighting' },
  { key: 'Performance', translationKey: 'catPerformance' },
  { key: 'Ranged', translationKey: 'catRanged' },
  { key: 'Social', translationKey: 'catSocial' },
  { key: 'Technique', translationKey: 'catTechnique' },
];

export const CATEGORY_ICON_MAP: Record<SkillCategory, LucideIcon> = {
  Awareness: Eye,
  Body: Activity,
  Control: Route,
  Education: GraduationCap,
  Fighting: Swords,
  Performance: Sparkles,
  Ranged: Crosshair,
  Social: MessagesSquare,
  Technique: Wrench,
};

const STAT_DISPLAY_RU: Record<StatKey, string> = {
  INT: 'ИНТ',
  REF: 'РЕФ',
  DEX: 'ЛВК',
  TECH: 'ТЕХ',
  COOL: 'КРУТ',
  WILL: 'ВОЛЯ',
  LUCK: 'УДЧ',
  MOVE: 'СКО',
  BODY: 'ТЕЛО',
  EMP: 'ЭМП',
};

export const SkillsSection: React.FC<SkillsSectionProps> = ({
  character,
  onUpdateCharacter,
  onRollSkill,
  lang,
  dualTerms
}) => {
  const t = translations[lang];
  const ru = lang === 'ru';
  const [editing, setEditing] = useState(false);
  const filterKey = 'cpr_skills:' + character.id;
  const [filters] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(filterKey) || '{}'); } catch { return {}; }
  });
  const [selectedCategory, setSelectedCategory] = useState<'all' | SkillCategory>(
    CATEGORY_MAP.find(c=>c.key===filters?.category)?.key ?? 'all');
  const [searchQuery, setSearchQuery] = useState<string>(typeof filters?.query==='string'?filters.query:'');
  const [trainedOnly, setTrainedOnly] = useState(filters?.trained===true);
  React.useEffect(() => {
    try { sessionStorage.setItem(filterKey,JSON.stringify({category:selectedCategory,query:searchQuery,trained:trainedOnly})); }
    catch { /* filters still work in memory */ }
  },[filterKey,selectedCategory,searchQuery,trainedOnly]);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [confirmRolePkg, setConfirmRolePkg] = useState(false);

  // Count skills with training (rank > 0 or active role bonus)
  const trainedSkillsCount = character.skills.filter(
    (s) => isTrainedSkill(character, s)
  ).length;

  // New custom skill inputs
  const [customNameRu, setCustomNameRu] = useState('');
  const [customNameEn, setCustomNameEn] = useState('');
  const [customStat, setCustomStat] = useState<StatKey>('INT');
  const [customCategory, setCustomCategory] = useState<SkillCategory>('Education');
  const [customMultiplier, setCustomMultiplier] = useState<1 | 2>(1);

  // Wound penalties
  const woundPenalty = getWoundPenalty(character);

  // Armor penalty (applies to REF and DEX)
  const armorPenalty = getArmorPenalty(character);

  const handleLevelChange = (skillId: string, delta: number) => {
    sfx.playClick();
    if (skillId === 'martial_arts') {
      const style = character.martialArtsStyle || 'Karate';
      onUpdateCharacter({ ...character, legacyMartialArtsStyle: character.legacyMartialArtsStyle || style, martialArtsLevels: { ...character.martialArtsLevels, [style]: Math.max(0, Math.min(10, martialArtsLevel(character) + delta)) } }); return;
    }
    const updated = character.skills.map((s) => {
      if (s.id === skillId) {
        return { ...s, level: Math.max(0, Math.min(10, s.level + delta)) };
      }
      return s;
    });
    onUpdateCharacter({ ...character, skills: updated });
  };

  const handleAddCustomSkill = () => {
    if (!customNameRu.trim() && !customNameEn.trim()) return;
    sfx.playClick();
    const newSkill: Skill = {
      id: 'custom-' + Date.now(),
      nameRu: customNameRu.trim() || customNameEn.trim(),
      nameEn: customNameEn.trim() || customNameRu.trim(),
      stat: customStat,
      level: 0,
      category: customCategory,
      multiplier: customMultiplier,
      isCustom: true
    };
    onUpdateCharacter({
      ...character,
      skills: [...character.skills, newSkill]
    });
    setSelectedCategory(customCategory);
    setTrainedOnly(false);
    setSearchQuery('');
    setCustomNameRu('');
    setCustomNameEn('');
    setShowAddCustom(false);
  };

  const handleDeleteCustomSkill = (skillId: string) => {
    sfx.playClick();
    const updated = character.skills.filter((s) => s.id !== skillId);
    onUpdateCharacter({ ...character, skills: updated });
  };

  const handleApplyRolePackage = () => {
    sfx.playClick();
    if (!CPR_ROLE_PACKAGES[character.role]) return;
    setConfirmRolePkg(true);
  };

  const applyRolePackageConfirmed = () => {
    const pkg = CPR_ROLE_PACKAGES[character.role];
    if (!pkg) return;
    const customSkills = character.skills.filter((s) => s.isCustom);
    const updated = [
      ...CPR_SKILLS.map((s) => ({
        ...s,
        level: pkg.streetratSkills[s.id] || 0
      })),
      ...customSkills
    ];
    onUpdateCharacter({ ...character, skills: updated });
  };

  // Helper to get canonical name and details for a skill
  const getSkillDetails = (skill: Skill) => {
    const canonical = CPR_SKILLS.find((c) => c.id === skill.id);
    const nameRu = canonical ? canonical.nameRu : skill.nameRu;
    const nameEn = canonical ? canonical.nameEn : skill.nameEn;
    const multiplier = canonical ? canonical.multiplier : (skill.multiplier || 1);

    return { nameRu, nameEn, multiplier };
  };

  // Check if a skill matches search query
  const matchesSearch = (skill: Skill) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.trim().toLowerCase();
    const { nameRu, nameEn } = getSkillDetails(skill);
    const statRu = STAT_DISPLAY_RU[skill.stat]?.toLowerCase() || '';
    return (
      nameRu.toLowerCase().includes(query) ||
      nameEn.toLowerCase().includes(query) ||
      skill.stat.toLowerCase().includes(query) ||
      statRu.includes(query)
    );
  };

  // Render an individual category table
  const renderCategoryTable = (catConfig: CategoryConfig) => {
    const categoryTitle = (t[catConfig.translationKey] as string) || catConfig.key;
    const CategoryIcon = CATEGORY_ICON_MAP[catConfig.key] || BookOpen;

    // Filter and sort skills belonging to this category
    const skillsInCat = character.skills.filter((s) => s.category === catConfig.key).map(skill => skill.id === 'martial_arts' ? { ...skill, level: martialArtsLevel(character) } : skill);

    // Sort to match official sheet order (canonical order from CPR_SKILLS)
    const sortedSkills = [...skillsInCat].sort((a, b) => {
      const idxA = CPR_SKILLS.findIndex((cs) => cs.id === a.id);
      const idxB = CPR_SKILLS.findIndex((cs) => cs.id === b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.nameRu.localeCompare(b.nameRu);
    });

    const visibleSkills = sortedSkills.filter((s) => {
      if (!matchesSearch(s)) return false;
      if (trainedOnly && !isTrainedSkill(character, s)) return false;
      return true;
    });

    if (!visibleSkills.length) return null;
    return <section className="ui-panel skill-category" key={catConfig.key}>
      <h3><CategoryIcon size={16}/> {categoryTitle} <small>{visibleSkills.length}</small></h3>
      {visibleSkills.map(skill => {
        const {nameRu, nameEn, multiplier} = getSkillDetails(skill);
        const name = ru ? nameRu : nameEn;
        const parts = skillParts(character, skill, lang);
        const value = parts.reduce((sum, p) => sum + p.value, 0);
        const initial = character.stats[skill.stat];
        const stat = parts[0].value;
        const title = (ru ? 'Бросить ' : 'Roll ') + name + ': 1d10 + ' + value;
        const modified = initial === stat ? undefined :
          (ru ? 'Исходная: ' + initial + ', текущая: ' : 'Original: ' + initial + '; current: ') + stat;
        return <div className="skill-row" key={skill.id}>
          <div className="skill-name">
            <b>{name}</b>
            {multiplier === 2 && <em title={t.x2Notice}> ×2</em>}
            {dualTerms && nameEn !== nameRu && <small>{ru ? nameEn : nameRu}</small>}
          </div>
          <div className="skill-parts" title={modified}>
            {parts.map(({label,value},index) => <span key={index}>
              {index > 0 && (value < 0 ? ' − ' : ' + ')}{label} {Math.abs(value)}
            </span>)}
          </div>
          {editing ? <div className="level-tools">
            {skill.isCustom && <button className="ui-btn" aria-label={(ru?'Удалить ':'Delete ') + name}
              onClick={() => handleDeleteCustomSkill(skill.id)}><Trash2 size={16}/></button>}
            <small>{skill.level < 10 ? (skill.level + 1) * 20 * multiplier + ' IP' : (ru?'Макс.':'Max')}</small>
            <button className="ui-btn" disabled={skill.level <= 0} onClick={() => handleLevelChange(skill.id,-1)} aria-label={name+' −1'}>−</button>
            <b>{skill.level}</b>
            <button className="ui-btn" disabled={skill.level >= 10} onClick={() => handleLevelChange(skill.id,1)} aria-label={name+' +1'}>+</button>
          </div> : <button className="ui-btn skill-roll" title={title} aria-label={title} onClick={() => onRollSkill(skill,value)}>
            <Dices size={16}/>{value}
          </button>}
        </div>;
      })}
    </section>;
  };

  const groups = CATEGORY_MAP.filter(c => selectedCategory === 'all' || c.key === selectedCategory)
    .map(renderCategoryTable).filter(Boolean);
  return (
    <div className="skill-list">
      <div className="ui-heading">
        <h2>{ru ? 'Навыки' : 'Skills'}</h2>
        <button className="ui-btn" aria-pressed={editing} onClick={()=>{setEditing(!editing); setShowAddCustom(false);}}>
          {editing ? (ru ? 'Готово' : 'Done') : (ru ? 'Изменить уровни' : 'Edit levels')}
        </button>
      </div>
      <div className="skill-filters">
        <label><Search size={16}/>
          <input type="search" aria-label={t.searchSkills} placeholder={t.searchSkills}
            value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
        </label>
        <select aria-label={ru ? 'Категория' : 'Category'} value={selectedCategory}
          onChange={event=>setSelectedCategory(event.target.value as typeof selectedCategory)}>
          <option value="all">{ru ? 'Все категории' : 'All categories'}</option>
          {CATEGORY_MAP.map(c => <option key={c.key} value={c.key}>{t[c.translationKey] as string}</option>)}
        </select>
        <button className="ui-btn" aria-pressed={trainedOnly} onClick={()=>setTrainedOnly(!trainedOnly)}>
          {ru ? 'Изученные' : 'Trained'} · {trainedSkillsCount}
        </button>
      </div>
      {editing && <div className="ui-actions">
        <button onClick={()=>setShowAddCustom(!showAddCustom)} aria-expanded={showAddCustom}><Plus size={16}/>{t.addCustomSkill}</button>
        <button onClick={handleApplyRolePackage}><Wand2 size={16}/>{ru?'Пакет роли':'Role package'} · {roleName(character.role,lang)}</button>
      </div>}

      {/* Warnings & Modifiers notices */}
      {(woundPenalty < 0 || armorPenalty < 0) && (
        <div className="flex flex-wrap gap-2">
          {woundPenalty < 0 && (
            <span className="ui-badge danger">
              <HeartPulse size={13} />
              {lang === 'ru'
                ? `Штраф ранений: ${woundPenalty} ко всем навыкам`
                : `Wound penalty: ${woundPenalty} to all skills`}
            </span>
          )}
          {armorPenalty < 0 && (
            <span className="ui-badge money">
              <ShieldAlert size={13} />
              {lang === 'ru'
                ? `Штраф брони: ${armorPenalty} к навыкам РЕФ и ЛВК`
                : `Armor penalty: ${armorPenalty} to REF & DEX skills`}
            </span>
          )}
        </div>
      )}

      {/* Add Custom Skill Form */}
      {showAddCustom && (
        <div className="ui-section animate-fade-in">
          <div className="ui-heading">
            <h3 className="text-base font-bold text-[var(--ui-text)]">{t.addCustomSkill}</h3>
            <button
              type="button"
              aria-label={ru ? 'Закрыть' : 'Close'}
              onClick={() => setShowAddCustom(false)}
              className="ui-btn icon-btn min-h-[36px] min-w-[36px]"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 items-end">
            <label className="ui-field">
              <span>{lang === 'ru' ? 'Название (RU)' : 'Name (RU)'}</span>
              <input
                type="text"
                placeholder={lang === 'ru' ? 'Название (RU)' : 'Name (RU)'}
                value={customNameRu}
                onChange={(e) => setCustomNameRu(e.target.value)}
              />
            </label>
            <label className="ui-field">
              <span>Name (EN)</span>
              <input
                type="text"
                placeholder="Name (EN)"
                value={customNameEn}
                onChange={(e) => setCustomNameEn(e.target.value)}
              />
            </label>
            <label className="ui-field">
              <span>{ru ? 'Характеристика' : 'Stat'}</span>
              <select
                aria-label={ru?'Характеристика':'Stat'} value={customStat}
                onChange={(e) => setCustomStat(e.target.value as StatKey)}
              >
                {(['INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP'] as StatKey[]).map((st) => (
                  <option key={st} value={st}>
                    {st} ({STAT_DISPLAY_RU[st]})
                  </option>
                ))}
              </select>
            </label>
            <label className="ui-field">
              <span>{ru ? 'Категория' : 'Category'}</span>
              <select
                aria-label={ru?'Категория навыка':'Skill category'} value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as SkillCategory)}
              >
                {CATEGORY_MAP.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {t[cat.translationKey] as string}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2 items-end">
              <label className="ui-field flex-1">
                <span>IP</span>
                <select
                  aria-label={ru?'Множитель IP':'IP multiplier'} value={customMultiplier}
                  onChange={(e) => setCustomMultiplier(parseInt(e.target.value, 10) as 1 | 2)}
                >
                  <option value={1}>1× IP</option>
                  <option value={2}>2× IP</option>
                </select>
              </label>
              <button
                type="button"
                onClick={handleAddCustomSkill}
                className="ui-btn primary shrink-0"
              >
                {lang === 'ru' ? 'Создать' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {groups.length ? <div className={editing || groups.length === 1 ? 'skill-groups' : 'skill-groups split'}>{groups}</div> : <div className="ui-panel ui-heading p-4">
        <p role="status">{ru?'Навыков не найдено':'No matching skills'}</p>
        <button className="ui-btn" onClick={()=>{setSelectedCategory('all');setSearchQuery('');setTrainedOnly(false);}}>
          {ru?'Сбросить фильтры':'Reset filters'}
        </button>
      </div>}
      {confirmRolePkg && (
        <ConfirmModal
          title={ru ? `Пакет роли · ${roleName(character.role, lang)}` : `Role package · ${roleName(character.role, lang)}`}
          message={
            ru
              ? `Пересчитать распределение навыков под текущую роль «${roleName(character.role, lang)}» (официальный пакет правил Cyberpunk RED, 86 очков)?\n\nПользовательские навыки сохранятся.`
              : `Recalculate skills for "${roleName(character.role, lang)}" (official Cyberpunk RED Streetrat package, 86 pts)?\n\nCustom skills will be preserved.`
          }
          confirmLabel={ru ? 'Применить пакет' : 'Apply package'}
          cancelLabel={ru ? 'Отмена' : 'Cancel'}
          onClose={() => setConfirmRolePkg(false)}
          onConfirm={applyRolePackageConfirmed}
        />
      )}
    </div>
  );
};
