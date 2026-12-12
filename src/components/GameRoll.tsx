import { ChevronDown } from 'lucide-react';
import type { RollResult } from '../types/character';

export function rollOutcome(roll: RollResult, ru: boolean) {
  if (roll.isSuccess === undefined) return '';
  return roll.isSuccess ? (ru ? 'Успех' : 'Success') : (ru ? 'Провал' : 'Failure');
}

export function GameRoll({ roll, ru, caption, title = roll.title }: {
  roll: RollResult; ru: boolean; caption: string; title?: string;
}) {
  const outcome = rollOutcome(roll, ru);
  const status = roll.isSuccess === undefined ? '' : roll.isSuccess ? 'won' : 'lost';
  return <details className={'roll-out ' + status}>
    <summary>
      <strong>{roll.total}</strong>
      <span>
        <small>{caption}</small>
        <b>{title}</b>
        {(outcome || roll.targetDv !== undefined) && <small>
          {outcome && <b>{outcome}</b>}
          {roll.targetDv !== undefined && (outcome ? ' · ' : '') + (ru ? 'СЛ ' : 'DV ') + roll.targetDv}
          {roll.margin !== undefined && ' (' + (roll.margin >= 0 ? '+' : '') + roll.margin + ')'}
        </small>}
      </span>
      <ChevronDown size={17} />
    </summary>
    <p>{roll.summary}</p>
  </details>;
}
