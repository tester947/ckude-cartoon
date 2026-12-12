/** Words people use for things, in English, Telugu script and Telugu typed in English letters. */
import type { Character } from '../characters.ts';

/** Ready-made character name, then other words for it. */
export const CHARACTER_WORDS: Record<string, string[]> = {
  Bunny: ['rabbit', 'bunny', 'కుందేలు', 'kundelu'],
  'Mimi Cat': ['cat', 'పిల్లి', 'pilli'],
  'Bruno Dog': ['dog', 'puppy', 'కుక్క', 'kukka'],
  'Bholu Bear': ['bear', 'ఎలుగుబంటి', 'elugubanti'],
  Arjun: ['boy', 'అబ్బాయి', 'బాలుడు', 'abbayi'],
  Anu: ['girl', 'అమ్మాయి', 'బాలిక', 'ammayi'],
  Ravi: ['man', 'రవి'],
  Meena: ['woman', 'lady', 'మీనా', 'aunty'],
  Dada: ['grandfather', 'grandpa', 'old man', 'తాత', 'thatha', 'tatayya'],
  Dadi: ['grandmother', 'grandma', 'old woman', 'అవ్వ', 'అమ్మమ్మ', 'నానమ్మ', 'ammamma', 'nanamma', 'avva'],
  'Teacher Priya': ['teacher', 'టీచర్', 'ఉపాధ్యాయ'],
  'Doctor Neha': ['doctor', 'డాక్టర్', 'వైద్యు'],
  'Officer Khan': ['police', 'officer', 'పోలీస్'],
  Princess: ['princess', 'యువరాణి', 'yuvarani'],
  King: ['king', 'రాజు', 'raju'],
  Wizard: ['wizard', 'మాంత్రికుడు'],
  'Captain Star': ['superhero', 'hero', 'సూపర్ హీరో', 'హీరో'],
};

export function findCharacter(wanted: string, characters: Character[]): Character | undefined {
  const q = wanted.trim().toLowerCase();
  if (!q) return undefined;
  const exact = characters.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;
  const alias = Object.entries(CHARACTER_WORDS).find(([, words]) => words.includes(q))?.[0];
  return characters.find((c) => c.name === alias) ?? characters.find((c) => c.name.toLowerCase().split(' ').includes(q));
}
