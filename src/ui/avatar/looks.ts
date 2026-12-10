// What a character looks like (and sounds like), worked out from who they are.
// "a barista at a busy campus café" gets a green apron; "a university professor"
// gets glasses and a tweed blazer. The same role always gets the same person, so
// the barista doesn't change face between turns.

export type Gender = 'female' | 'male';
export type Age = 'young' | 'adult' | 'mature';
export type Hair = 'long' | 'ponytail' | 'bun' | 'bob' | 'curly' | 'short' | 'buzz' | 'side' | 'bald';
export type Outfit =
  | 'coach'
  | 'apron'
  | 'vest'
  | 'polo'
  | 'labcoat'
  | 'scrubs'
  | 'blazer'
  | 'suit'
  | 'cardigan'
  | 'hoodie'
  | 'flannel'
  | 'sweater'
  | 'shirt'
  | 'uniform'
  | 'jacket';
export type Extra = 'glasses' | 'headset' | 'badge' | 'lanyard' | 'cap' | 'backpack' | 'tie' | 'mic' | 'earrings' | 'beard';

export type Look = {
  gender: Gender;
  age: Age;
  hair: Hair;
  hairColor: string;
  skin: string;
  outfit: Outfit;
  /** Main garment colour. */
  color: string;
  /** Shirt or sleeve colour under it. */
  under: string;
  extras: Extra[];
  /** Voice key understood by /api/voice. */
  voice: string;
  /** Short role name, for screen readers. */
  role: string;
};

const SKINS = ['#F2C7A5', '#E0A47E', '#C98B63', '#A86F4C', '#8A5A3B', '#6B4430'];
const HAIR_COLORS = ['#1F1A24', '#3A2A1E', '#5B3A24', '#8A5A2E', '#2B2230'];
const GREY = '#A9A6AE';

type Rule = {
  test: RegExp;
  outfit: Outfit;
  color: string;
  under?: string;
  extras?: Extra[];
  age?: Age;
  /** Hair styles that suit the role, picked per gender. */
  hairF?: Hair[];
  hairM?: Hair[];
};

// First match wins, so more specific roles come first.
const RULES: Rule[] = [
  { test: /barista|caf[eé]|coffee/i, outfit: 'apron', color: '#1E6B4A', under: '#F4F1EA', extras: ['badge'], age: 'young', hairF: ['ponytail', 'bun'], hairM: ['short', 'curly'] },
  { test: /pharmac/i, outfit: 'labcoat', color: '#FFFFFF', under: '#7FA7D9', extras: ['badge'], age: 'adult' },
  { test: /receptionist|front[- ]desk|reception/i, outfit: 'cardigan', color: '#8FA8D8', under: '#FFFFFF', extras: ['headset', 'lanyard'], age: 'adult', hairF: ['bob', 'long'] },
  { test: /doctor|physician|nurse/i, outfit: 'scrubs', color: '#5AA9A3', under: '#5AA9A3', extras: ['badge'], age: 'adult' },
  { test: /cashier|checkout|grocery/i, outfit: 'vest', color: '#D6453D', under: '#FFFFFF', extras: ['badge'], age: 'young', hairF: ['ponytail', 'curly'], hairM: ['short', 'buzz'] },
  { test: /clerk|store|shop|retail/i, outfit: 'polo', color: '#2F6FB0', under: '#2F6FB0', extras: ['badge'], age: 'young' },
  { test: /professor|lecturer|teacher|instructor|advisor|tutor/i, outfit: 'blazer', color: '#7A5B45', under: '#EADFC8', extras: ['glasses'], age: 'mature', hairF: ['bob', 'bun'], hairM: ['side', 'bald'] },
  { test: /bus driver|driver/i, outfit: 'uniform', color: '#2E4A7A', under: '#C9D6EA', extras: ['cap'], age: 'adult' },
  { test: /agent|airline|gate|flight|travel/i, outfit: 'uniform', color: '#23395B', under: '#FFFFFF', extras: ['badge'], age: 'adult', hairF: ['bun'], hairM: ['side'] },
  { test: /moderator|host|emcee|presenter/i, outfit: 'blazer', color: '#2C2C3A', under: '#FFFFFF', extras: ['mic'], age: 'adult' },
  { test: /hiring manager|interview|recruit/i, outfit: 'suit', color: '#2F3A4F', under: '#FFFFFF', extras: ['lanyard'], age: 'adult', hairF: ['bob', 'long'], hairM: ['side', 'short'] },
  { test: /director|boss|executive|manager/i, outfit: 'suit', color: '#3A3A48', under: '#DCE6F2', extras: ['tie'], age: 'mature', hairM: ['side', 'bald'], hairF: ['bob'] },
  { test: /landlord|property/i, outfit: 'flannel', color: '#A2413A', under: '#3A3A3A', age: 'mature', hairM: ['short', 'bald'], extras: ['beard'] },
  { test: /teammate|coworker|colleague|co-worker|office/i, outfit: 'shirt', color: '#6E8FBF', under: '#6E8FBF', extras: ['lanyard'], age: 'adult' },
  { test: /alum|mentor|graduate/i, outfit: 'sweater', color: '#4F6B5A', under: '#FFFFFF', age: 'adult' },
  { test: /classmate|student|group member|study|new person|another student/i, outfit: 'hoodie', color: '#6A5ACD', under: '#6A5ACD', extras: ['backpack'], age: 'young', hairF: ['long', 'curly', 'ponytail'], hairM: ['curly', 'short'] },
  { test: /friend|roommate|buddy/i, outfit: 'hoodie', color: '#E07A3F', under: '#E07A3F', age: 'young' },
  { test: /neighbo|stranger|passer|guest|audience|skeptic|opponent/i, outfit: 'jacket', color: '#5C6B7A', under: '#E6E1D8', age: 'adult' },
];

const FEMALE_HINT = /\b(she|her|woman|lady|girl|mrs|ms|mom|mother|aunt|dana|maya|sarah|emma|olivia|priya|lisa|anna|jessica|amy|mia|sophia|grace|linda)\b/i;
const MALE_HINT = /\b(he|him|his|man|guy|boy|mr|dad|father|uncle|mike|jordan|james|john|david|tom|chris|alex|daniel|ben|sam|josh|ryan|kevin|mark)\b/i;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T,>(xs: T[], h: number, salt: number) => xs[(h >>> salt) % xs.length];

const VOICE: Record<Gender, Record<Age, string>> = {
  female: { young: 'f-young', adult: 'f-adult', mature: 'f-mature' },
  male: { young: 'm-young', adult: 'm-adult', mature: 'm-mature' },
};

/** The coach: Maya (long hair) with the female voice, Jordan (short hair) with the male one. */
export function coachLook(voice: string): Look {
  const male = voice === 'Male voice';
  return {
    gender: male ? 'male' : 'female',
    age: 'adult',
    hair: male ? 'short' : 'long',
    hairColor: male ? '#2B2230' : '#2A2038',
    skin: male ? '#C98B63' : '#E0A47E',
    outfit: 'coach',
    color: '#FF6A3D',
    under: '#FFFFFF',
    extras: male ? [] : ['earrings'],
    voice,
    role: 'Coach',
  };
}

export const isCoach = (speaker: string) => /\bcoach\b/i.test(speaker);

/** Looks for anyone the coach plays, from their role text (also works for a learner's own description). */
export function lookFor(speaker: string, coachVoice = 'Female voice'): Look {
  if (isCoach(speaker)) return coachLook(coachVoice);
  const h = hash(speaker.toLowerCase().trim());
  const rule = RULES.find((r) => r.test.test(speaker));
  const gender: Gender = FEMALE_HINT.test(speaker) ? 'female' : MALE_HINT.test(speaker) ? 'male' : h % 2 ? 'female' : 'male';
  const age: Age = /\b(old|older|elderly|senior|retired)\b/i.test(speaker) ? 'mature' : /\b(young|teen|kid)\b/i.test(speaker) ? 'young' : rule?.age ?? pick<Age>(['young', 'adult'], h, 3);
  const hairs: Hair[] = (gender === 'female' ? rule?.hairF : rule?.hairM) ?? (gender === 'female' ? ['long', 'ponytail', 'bob', 'curly', 'bun'] : ['short', 'curly', 'buzz', 'side']);
  const extras = [...(rule?.extras ?? [])].filter((e) => !(e === 'beard' && gender === 'female') && !(e === 'tie' && gender === 'female'));
  if (gender === 'female' && !extras.includes('headset') && h % 3 === 0) extras.push('earrings');
  if (gender === 'male' && age !== 'young' && !extras.includes('beard') && h % 4 === 1) extras.push('beard');
  if (!extras.includes('glasses') && h % 7 === 2) extras.push('glasses');
  return {
    gender,
    age,
    hair: pick(hairs, h, 5),
    hairColor: age === 'mature' && h % 2 ? GREY : pick(HAIR_COLORS, hash(speaker + '#hair'), 0),
    skin: pick(SKINS, hash(speaker + '#skin'), 0),
    outfit: rule?.outfit ?? pick<Outfit>(['shirt', 'sweater', 'jacket'], h, 17),
    color: rule?.color ?? pick(['#5C7FA3', '#7A6A9C', '#4F8A6E', '#B0654A'], h, 19),
    under: rule?.under ?? '#F4F1EA',
    extras,
    voice: VOICE[gender][age],
    role: speaker.replace(/^(a|an|the|your)\s+/i, '').split(/[,.]/)[0],
  };
}
