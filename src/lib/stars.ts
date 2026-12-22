import type { BehaviorData, Entry, KidData, RoutineData, StarData } from './types';
import { toolById, feelingById } from './kid';
import { dayKey } from './dates';

export interface StarItem {
  id: string;
  when: string;
  amount: number;
  reason: string;
}

/** Every star earned or spent, newest first. Stars come from star entries, starred wins, and Kid-mode check-ins / calm tools. */
export function starLedger(entries: Entry[]): { balance: number; earned: number; items: StarItem[] } {
  const items: StarItem[] = [];
  for (const e of entries) {
    if (e.type === 'star') {
      const s = e.data as StarData;
      items.push({ id: e.id, when: e.occurred_at, amount: s.amount, reason: s.reason });
    } else if (e.type === 'behavior' && (e.data as BehaviorData).kind === 'positive' && (e.data as any).star) {
      items.push({ id: e.id, when: e.occurred_at, amount: 1, reason: (e.data as BehaviorData).behaviors.join(', ') });
    } else if (e.type === 'routine' && (e.data as RoutineData).star) {
      items.push({ id: e.id, when: e.occurred_at, amount: 1, reason: `Finished his ${(e.data as RoutineData).name.toLowerCase()} routine` });
    } else if (e.type === 'kid' && (e.data as KidData).star) {
      const k = e.data as KidData;
      items.push({
        id: e.id,
        when: e.occurred_at,
        amount: 1,
        reason: k.kind === 'calm' ? `Used a calm tool: ${toolById(k.tool)?.name ?? k.tool}` : `Shared his feelings (${feelingById(k.feeling)?.label ?? k.feeling})`,
      });
    }
  }
  items.sort((a, b) => b.when.localeCompare(a.when));
  return {
    balance: items.reduce((a, i) => a + i.amount, 0),
    earned: items.filter((i) => i.amount > 0).reduce((a, i) => a + i.amount, 0),
    items,
  };
}

/** How many stars he has earned himself (Kid mode) today, for the daily cap. */
export function selfStarsToday(entries: Entry[]): number {
  const today = dayKey(new Date());
  return entries.filter((e) => e.type === 'kid' && (e.data as KidData).star && dayKey(e.occurred_at) === today).length;
}

/** Whether he already got a star for this routine today (one per routine per day). */
export function routineStarToday(entries: Entry[], routine: string): boolean {
  const today = dayKey(new Date());
  return entries.some((e) => e.type === 'routine' && (e.data as RoutineData).routine === routine && (e.data as RoutineData).star && dayKey(e.occurred_at) === today);
}
