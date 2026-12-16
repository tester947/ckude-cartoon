/**
 * Worked examples the model is shown, picked to match each request ("retrieval").
 * They come from the training dataset, so the app and the dataset can never disagree.
 */
import edits from '../../ai-training/datasets/edits.json' with { type: 'json' };
import stories from '../../ai-training/datasets/stories.json' with { type: 'json' };

export interface Example { id: string; task: string; prompt: string; scene?: { characters?: string[]; props?: string[] }; target: unknown }
export const EDITS = edits as Example[];
export const STORIES = stories as Example[];

const SKIP = new Set(['a', 'an', 'the', 'and', 'to', 'in', 'on', 'at', 'of', 'it', 'is', 'make', 'add', 'with', 'for', 'about', 'some', 'them', 'they']);
const words = (text: string) => new Set(text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !SKIP.has(w)));

/** The examples sharing the most words with the request, best first. */
export function closest<T extends Example>(request: string, pool: T[], count: number): T[] {
  const asked = words(request);
  return pool
    .map((e, i) => ({ e, i, score: [...words(e.prompt)].filter((w) => asked.has(w)).length }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, count)
    .map((x) => x.e);
}

/** One example as a single compact line for the prompt. */
export const shown = (e: Example) => `"${e.prompt}" -> ${JSON.stringify(e.target)}`;
