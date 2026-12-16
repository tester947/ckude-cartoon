/** A fixed set of test prompts, run on the phone from the AI model settings, to compare models fairly. */
import prompts from '../../ai-training/bench/prompts.json' with { type: 'json' };
import type { Action } from './actions.ts';

export interface BenchPrompt { id: string; task: 'edit' | 'story'; prompt: string; expect?: Record<string, unknown>[] }
export const BENCH = prompts as BenchPrompt[];
/** The plan's pass mark: 24 of 30 edits right. */
export const PASS = 0.8;

const same = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string' ? a.trim().toLowerCase() === b.trim().toLowerCase() : a === b;

/** Right when every expected step appears among the actions, with at least the expected values. */
export function scoreEdit(expect: Record<string, unknown>[], actions: Action[]): boolean {
  return expect.every((want) => actions.some((a) => Object.entries(want).every(([k, v]) => same((a as unknown as Record<string, unknown>)[k], v))));
}
