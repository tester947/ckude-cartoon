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
  King: ['king', 'రాజు'],
  Wizard: ['wizard', 'మాంత్రికుడు'],
  'Captain Star': ['superhero', 'hero', 'సూపర్ హీరో', 'హీరో'],
  // English names match by themselves; these are other words and Telugu.
  Lion: ['సింహ', 'simham'], Tiger: ['పులి', 'puli'], Elephant: ['ఏనుగు', 'enugu'], Monkey: ['కోతి', 'kothi', 'koti'],
  Cow: ['ఆవు', 'aavu'], Buffalo: ['గేదె', 'gede', 'bull'], Goat: ['మేక', 'meka'], Sheep: ['గొర్రె', 'gorre'], Horse: ['గుర్ర', 'gurram'],
  Donkey: ['గాడిద', 'gadida'], Camel: ['ఒంటె', 'onte'], Deer: ['జింక', 'jinka'], Giraffe: ['జిరాఫీ'], Zebra: ['జీబ్రా'], Fox: ['నక్క', 'nakka'],
  Wolf: ['తోడేలు', 'thodelu'], Panda: ['పాండా'], Pig: ['పంది'], Kangaroo: ['కంగారూ'], Squirrel: ['ఉడత', 'udatha'], Mouse: ['ఎలుక', 'eluka', 'rat'],
  Frog: ['మండూక', 'kappa'], Crocodile: ['మొసలి', 'mosali'],
  Parrot: ['చిలుక', 'chiluka'], Crow: ['కాకి', 'kaki'], Pigeon: ['పావురం', 'pavuram'], Sparrow: ['పిచ్చుక', 'pichuka'], Peacock: ['నెమలి', 'nemali'],
  Eagle: ['గద్ద', 'gadda'], Owl: ['గుడ్లగూబ'], Duck: ['బాతు', 'bathu'], Swan: ['హంస', 'hamsa'], Hen: ['కోడి', 'kodi', 'chicken'], Rooster: ['పుంజు', 'punju'],
  Butterfly: ['సీతాకోక'], Bee: ['తేనెటీగ', 'honeybee'], Ant: ['చీమ', 'cheema'], Spider: ['సాలీడు'],
  Apple: ['ఆపిల్', 'యాపిల్'], Orange: ['నారింజ'], Mango: ['మామిడి', 'mamidi'], Banana: ['అరటి', 'arati'], Grapes: ['ద్రాక్ష'], Watermelon: ['పుచ్చకాయ'],
  Pineapple: ['అనాస'], Coconut: ['కొబ్బరి', 'kobbari'], Papaya: ['బొప్పాయి'], Lemon: ['నిమ్మ'],
  Tomato: ['టమాట', 'టొమాటో', 'tamata'], Brinjal: ['వంకాయ', 'vankaya', 'eggplant'], Potato: ['బంగాళాదుంప', 'ఆలూ'], Onion: ['ఉల్లి', 'ulli'],
  Carrot: ['క్యారెట్'], Pumpkin: ['గుమ్మడి'], Chilli: ['మిరప', 'mirapa', 'chili'], Cabbage: ['క్యాబేజీ'], Corn: ['మొక్కజొన్న', 'maize'],
  Ghost: ['దెయ్య', 'dayyam'], Monster: ['రాక్షస', 'rakshasa'], Robot: ['రోబో'], Alien: ['ఏలియన్'], Dragon: ['డ్రాగన్'], Fairy: ['దేవకన్య'],
  Farmer: ['రైతు', 'raithu', 'rythu'], Chef: ['cook', 'వంటవాడు'], Baby: ['పాపాయి', 'శిశువు', 'papayi'], Nurse: ['నర్సు'], Astronaut: ['వ్యోమగామి'],
  Firefighter: ['fireman'], Soldier: ['సైనికు'], Witch: ['మంత్రగత్తె'],
};

export function findCharacter(wanted: string, characters: Character[]): Character | undefined {
  const q = wanted.trim().toLowerCase();
  if (!q) return undefined;
  const exact = characters.find((c) => c.name.toLowerCase() === q);
  if (exact) return exact;
  const alias = Object.entries(CHARACTER_WORDS).find(([, words]) => words.includes(q))?.[0];
  return characters.find((c) => c.name === alias) ?? characters.find((c) => c.name.toLowerCase().split(' ').includes(q));
}
