import { Skill, StatKey } from '../types/character';

export const BASIC_SKILL_IDS = ['athletics','brawling','concentration','conversation','education','evasion','first_aid','human_perception','language_streetslang','local_expert','perception','persuasion','stealth'];

export function creationErrors(method: 'streetrat' | 'edgerunner' | 'pointbuy', stats: Record<StatKey, number>, skills: Skill[], careerSkills: Record<string, number>, budget: number): string[] {
  return creationIssues(method,stats,skills,careerSkills,budget,false).map(issue=>issue.text);
}

export function creationIssues(method:'streetrat'|'edgerunner'|'pointbuy',stats:Record<StatKey,number>,skills:Skill[],careerSkills:Record<string,number>,budget:number,ru:boolean) {
  const errors:{step:number;text:string}[]=[];
  if (Object.values(stats).some(value => !Number.isInteger(value) || value < 2 || value > 8)) errors.push({step:2,text:ru?'Каждая характеристика от 2 до 8':'STAT: 2–8'});
  if (method === 'pointbuy' && Object.values(stats).reduce((sum, value) => sum + value, 0) !== 62) errors.push({step:2,text:ru?'Распределите ровно 62 очка ХАР':'STAT: 62 points'});
  if (skills.reduce((sum, skill) => sum + skill.level * skill.multiplier, 0) !== 86) errors.push({step:3,text:ru?'Распределите 86 очков навыков с учётом множителей':'Skills: 86 points'});
  if (skills.some(skill => !Number.isInteger(skill.level) || skill.level < 0 || skill.level > 6)) errors.push({step:3,text:ru?'Ранг навыка от 0 до 6':'Skills: 0–6'});
  if (BASIC_SKILL_IDS.some(id => (skills.find(skill => skill.id === id)?.level ?? 0) < 2)) errors.push({step:3,text:ru?'Минимальный ранг базовых навыков 2':'Basic Skills: minimum 2'});
  if (method === 'edgerunner' && skills.some(skill => skill.id in careerSkills ? skill.level < 2 : skill.level !== 0)) errors.push({step:3,text:ru?'Для метода «Бегущий по грани» нужны 20 навыков роли от 2':'Edgerunner: 20 career skills, minimum 2'});
  if (budget < 0) errors.push({step:4,text:ru?'Превышен бюджет':'Budget exceeded'});
  return errors;
}
