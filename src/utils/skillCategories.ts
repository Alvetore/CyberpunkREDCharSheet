import {
  Activity,
  Crosshair,
  Eye,
  GraduationCap,
  MessagesSquare,
  Route,
  Sparkles,
  Swords,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { CPR_SKILLS } from '../data/initialData';
import type { translations } from '../locales/i18n';
import type { Skill, SkillCategory, StatKey } from '../types/character';

export interface SkillCategoryConfig {
  key: SkillCategory;
  translationKey: keyof typeof translations['ru'];
}

export const SKILL_CATEGORIES: SkillCategoryConfig[] = [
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

export const SKILL_CATEGORY_ICONS: Record<SkillCategory, LucideIcon> = {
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

export const STAT_DISPLAY_RU: Record<StatKey, string> = {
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

const CANONICAL_ORDER = new Map(CPR_SKILLS.map((skill, index) => [skill.id, index]));

export function sortCategorySkills(skills: Skill[]): Skill[] {
  return [...skills].sort((a, b) => {
    const idxA = CANONICAL_ORDER.get(a.id);
    const idxB = CANONICAL_ORDER.get(b.id);
    if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
    if (idxA !== undefined) return -1;
    if (idxB !== undefined) return 1;
    return a.nameRu.localeCompare(b.nameRu);
  });
}
