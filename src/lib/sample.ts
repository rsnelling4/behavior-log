// Generates clearly-marked SAMPLE data (data.sample = true) so the Insights screens can be explored
// before real data exists. Built-in patterns: short sleep, dyes, screens, and missed meds make days
// harder; outdoor time makes them easier; incidents cluster in the afternoon as medication wears off.
import type { NewEntry } from './types';
import { addDays, dayKey, startOfDay } from './dates';

const SAID_UPSET = ['I had to stop my game and it wasn’t fair because I was almost done.', 'My homework was too hard and nobody helped me.', 'He took my Lego and I got really mad.', 'I don’t want to go to school tomorrow.'];
const SAID_OK = ['We played tag at recess and I won.', 'I liked when we made pancakes.', 'I’m excited for the weekend.', 'I helped my friend at school.'];

// Per-portion nutrients from USDA FoodData Central (rounded)
type SF = { name: string; portion: string; n: Record<string, number>; flags?: ('dyes' | 'caffeine')[] };
const F: Record<string, SF> = {
  cereal: { name: 'Cheerios Cereal', portion: '1 bowl (28 g)', n: { kcal: 100, protein: 4, fiber: 3, iron: 9, zinc: 1.1, calcium: 90, potassium: 180, vitD: 2.8, b6: 0.17, b12: 0.24, folate: 40, vitA: 54, vitC: 5.4, addedSugar: 1, sugar: 1, sodium: 140 } },
  milk: { name: 'Milk, 2%', portion: '1 cup (244 g)', n: { kcal: 122, protein: 8, iron: 0.05, zinc: 1.2, magnesium: 27, calcium: 293, potassium: 342, vitD: 2.9, b6: 0.09, b12: 1.3, folate: 12, vitA: 134, sugar: 12, sodium: 115 } },
  eggs: { name: 'Egg, scrambled', portion: '2 eggs (122 g)', n: { kcal: 182, protein: 12, iron: 1.6, zinc: 1.3, magnesium: 12, calcium: 80, potassium: 162, vitD: 2.4, b6: 0.15, b12: 0.9, folate: 37, vitA: 160, omega3: 55, sodium: 290 } },
  toast: { name: 'Bread, whole wheat, toasted', portion: '1 slice (28 g)', n: { kcal: 80, protein: 4, fiber: 2, iron: 0.8, zinc: 0.6, magnesium: 24, calcium: 45, potassium: 80, b6: 0.06, folate: 14, thiamin: 0.1, addedSugar: 2, sugar: 2, sodium: 135 } },
  banana: { name: 'Banana, raw', portion: '1 medium (118 g)', n: { kcal: 105, protein: 1.3, fiber: 3.1, iron: 0.3, zinc: 0.2, magnesium: 32, calcium: 6, potassium: 422, b6: 0.43, folate: 24, vitC: 10, sugar: 14 } },
  pbj: { name: 'Peanut butter and jelly sandwich', portion: '1 sandwich (93 g)', n: { kcal: 345, protein: 11, fiber: 3, iron: 2.4, zinc: 1.2, magnesium: 52, calcium: 70, potassium: 250, b6: 0.15, folate: 60, thiamin: 0.3, addedSugar: 13, sugar: 17, sodium: 410 } },
  nuggets: { name: 'Chicken nuggets', portion: '6 nuggets (96 g)', n: { kcal: 295, protein: 15, fiber: 0.9, iron: 0.8, zinc: 0.6, magnesium: 23, calcium: 11, potassium: 241, vitD: 0.2, b6: 0.14, b12: 0.3, folate: 14, sodium: 570 } },
  fries: { name: 'French fries', portion: 'Small order (71 g)', n: { kcal: 222, protein: 2.4, fiber: 2.7, iron: 0.5, zinc: 0.3, magnesium: 22, calcium: 9, potassium: 390, b6: 0.25, vitC: 3, sodium: 160 } },
  pasta: { name: 'Macaroni and cheese', portion: '1 cup (200 g)', n: { kcal: 380, protein: 14, fiber: 2, iron: 2, zinc: 1.7, magnesium: 40, calcium: 300, potassium: 200, vitD: 0.5, b12: 0.6, folate: 120, thiamin: 0.4, vitA: 90, sugar: 6, sodium: 760 } },
  salmon: { name: 'Salmon, baked', portion: '3 oz (85 g)', n: { kcal: 175, protein: 19, iron: 0.3, zinc: 0.4, magnesium: 26, calcium: 13, potassium: 326, vitD: 11.1, b6: 0.55, b12: 2.6, folate: 22, omega3: 1240, sodium: 50 } },
  rice: { name: 'Rice, white, cooked', portion: '1 cup (158 g)', n: { kcal: 205, protein: 4.3, fiber: 0.6, iron: 1.9, zinc: 0.8, magnesium: 19, calcium: 16, potassium: 55, b6: 0.15, folate: 92, thiamin: 0.26 } },
  broccoli: { name: 'Broccoli, cooked', portion: '½ cup (78 g)', n: { kcal: 27, protein: 1.9, fiber: 2.6, iron: 0.5, zinc: 0.4, magnesium: 16, calcium: 31, potassium: 229, b6: 0.16, folate: 84, vitC: 50, vitA: 60 } },
  apple: { name: 'Apple, raw', portion: '1 small (149 g)', n: { kcal: 77, protein: 0.4, fiber: 3.6, iron: 0.2, magnesium: 7, calcium: 9, potassium: 159, vitC: 7, sugar: 15 } },
  candy: { name: 'Fruit snacks', portion: '1 pouch (23 g)', n: { kcal: 80, addedSugar: 11, sugar: 11, sodium: 15, vitC: 23 }, flags: ['dyes'] },
  yogurt: { name: 'Yogurt, strawberry', portion: '1 cup (170 g)', n: { kcal: 150, protein: 6, calcium: 200, magnesium: 18, potassium: 270, zinc: 1, b12: 0.6, vitD: 2, addedSugar: 12, sugar: 18, sodium: 80 } },
};
type Meal = ['breakfast' | 'lunch' | 'dinner' | 'snack', number, SF[]];
const MENUS: Meal[][] = [
  [['breakfast', 8, [F.cereal, F.milk, F.banana]], ['lunch', 12, [F.pbj, F.apple]], ['snack', 15, [F.candy]], ['dinner', 18, [F.nuggets, F.fries, F.milk]]],
  [['breakfast', 8, [F.eggs, F.toast]], ['lunch', 12, [F.pasta]], ['snack', 15, [F.yogurt]], ['dinner', 18, [F.salmon, F.rice, F.broccoli]]],
  [['breakfast', 8, [F.cereal, F.milk]], ['lunch', 12, [F.nuggets, F.apple]], ['dinner', 18, [F.pasta, F.broccoli, F.milk]]],
];

export function makeSampleData(days = 70): NewEntry[] {
  let seed = 42;
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const some = <T,>(xs: T[], n: number) => [...xs].sort(() => r() - 0.5).slice(0, n);
  const at = (d: Date, h: number, m = 0) => {
    const x = new Date(d);
    x.setHours(h, m, 0, 0);
    return x.toISOString();
  };
  const out: NewEntry[] = [];
  const today = startOfDay(new Date());

  for (let i = days; i >= 1; i--) {
    const d = addDays(today, -i);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const sleepH = Math.round((8 + r() * 2.5) * 10) / 10;
    const dyes = r() < 0.25;
    const outdoor = r() < (weekend ? 0.7 : 0.45);
    const screensHigh = r() < (weekend ? 0.6 : 0.3);
    const medMissed = !weekend && r() < 0.1;

    const asleepMin = 20 * 60 + 30 + Math.floor(r() * 60);
    const wakeMin = (asleepMin + Math.round(sleepH * 60)) % (24 * 60);
    const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    out.push({
      type: 'sleep',
      occurred_at: at(d, Math.floor(wakeMin / 60), wakeMin % 60),
      data: { asleepBy: hm(asleepMin), wake: hm(wakeMin), hours: sleepH, quality: sleepH < 9 ? pick([2, 3]) : pick([3, 4, 5]), wakings: r() < 0.2 ? 2 : 0, bedtimeStruggle: r() < 0.3, snoring: i % 5 === 0 ? 'some' : 'none', sample: true },
    });
    if (!weekend || r() < 0.5)
      out.push({ type: 'medication', occurred_at: at(d, 7, 30), data: { name: 'Sample med', dose: '10 mg', taken: !medMissed, sample: true } });
    out.push({ type: 'food', occurred_at: at(d, 7, 45), data: { meal: 'breakfast', tags: some(['Protein', 'Whole grains', 'Fruit / veggies', 'Candy / sweets'], 2), sample: true } });
    out.push({
      type: 'food',
      occurred_at: at(d, 15, 30),
      data: { meal: 'snack', tags: dyes ? ['Artificial dyes', 'Candy / sweets'] : [pick(['Fruit / veggies', 'Dairy', 'Protein'])], sample: true },
    });
    out.push({
      type: 'context',
      occurred_at: at(d, 19),
      data: {
        tags: [weekend ? 'No school' : 'School day', ...(r() < 0.08 ? ['Routine changed'] : []), ...(i % 7 === 2 ? ['Neurofeedback session'] : [])],
        screenMin: screensHigh ? 150 : 60,
        outdoorMin: outdoor ? 60 : 10,
        sample: true,
      },
    });

    // expected incidents
    let lambda = 1.2 + (sleepH < 9 ? 1.4 : 0) + (dyes ? 0.9 : 0) + (screensHigh ? 0.6 : 0) + (medMissed ? 1.5 : 0) - (outdoor ? 0.7 : 0);
    lambda = Math.max(0.2, lambda);
    let n = 0;
    let L = Math.exp(-lambda), p = 1;
    do {
      n++;
      p *= r();
    } while (p > L);
    n -= 1;

    for (let k = 0; k < n; k++) {
      const hour = r() < 0.55 ? 15 + Math.floor(r() * 3) : pick([7, 8, 12, 18, 19, 20]);
      const trig =
        hour >= 15 && hour <= 17
          ? some(['Homework / schoolwork', 'Medication wearing off', 'Screens turned off', 'Hungry'], 2)
          : hour <= 8
            ? some(['Rushed', 'Transition (leaving / arriving)', 'Tired'], 2)
            : some(['Told “no”', 'Asked to stop something fun', 'Sibling conflict', 'Tired', 'Asked to do a chore / task'], 2);
      const calm = some(['Deep breathing', 'Calm-down corner', 'Hug / squeeze', 'Ran / jumped / moved', 'Snack / water', 'Screen time'], 1 + Math.floor(r() * 2));
      const good = calm.some((c) => c === 'Ran / jumped / moved' || c === 'Hug / squeeze' || c === 'Snack / water');
      const intensity = Math.min(5, Math.max(1, Math.round(1.5 + r() * 2.5 + (sleepH < 9 ? 0.6 : 0))));
      out.push({
        type: 'behavior',
        occurred_at: at(d, hour, Math.floor(r() * 60)),
        data: {
          kind: 'challenging',
          behaviors: some(['Meltdown / tantrum', 'Refused / defiant', 'Argued / talked back', 'Yelled / screamed', 'Hyper / couldn’t stay still', 'Threw / broke things'], 1 + Math.floor(r() * 2)),
          intensity,
          durationMin: 5 + Math.floor(r() * 25),
          setting: r() < 0.8 ? 'Home' : pick(['Car', 'Store / public', 'School']),
          people: some(['Mom', 'Dad', 'Sibling'], 1 + Math.floor(r() * 2)),
          triggers: trig,
          warningSigns: r() < 0.6 ? some(['Restless / fidgety', 'Voice getting louder', 'Whining'], 1) : [],
          responses: some(['Calm reminder / warning', 'Gave choices', 'Break / calm-down time', 'Let him skip the task', 'Raised voice / yelled', 'Named his feeling'], 2),
          calming: calm,
          worked: good ? (r() < 0.75 ? 'yes' : 'partly') : r() < 0.35 ? 'yes' : r() < 0.6 ? 'partly' : 'no',
          recoveryMin: good ? 5 + Math.floor(r() * 10) : 10 + Math.floor(r() * 25),
          sample: true,
        },
      });
    }
    const wins = Math.floor(r() * 3) + (outdoor ? 1 : 0);
    for (let k = 0; k < wins; k++)
      out.push({
        type: 'behavior',
        occurred_at: at(d, pick([8, 13, 17, 19]), Math.floor(r() * 60)),
        data: { kind: 'positive', behaviors: some(['Listened the first time', 'Calmed himself down', 'Shared / took turns', 'Finished homework / task', 'Accepted “no”'], 1), responses: ['Praised specifically'], sample: true },
      });
    out.push({
      type: 'checkin',
      occurred_at: at(d, 20, 30),
      data: { part: 'day', dayRating: Math.max(1, Math.min(5, Math.round(4.3 - n * 0.6 + r()))), school: weekend ? 'none' : pick(['great', 'ok', 'ok', 'rough']), sample: true },
    });
  }
  out.push({ type: 'note', occurred_at: addDays(today, -35).toISOString(), data: { text: 'Started neurofeedback (sample)', milestone: true, sample: true } });
  // Kid-mode entries from the last 3 weeks
  const tools = ['balloon', 'flower', 'squeeze', 'move', 'jar', 'senses', 'sounds'];
  for (let i = 21; i >= 1; i--) {
    const d = addDays(today, -i);
    if (r() < 0.25) continue;
    const upset = r() < 0.5;
    const feeling = upset ? pick(['mad', 'frustrated', 'worried', 'sad']) : pick(['happy', 'calm', 'excited', 'silly']);
    const size = upset ? 2 + Math.floor(r() * 4) : 1 + Math.floor(r() * 4);
    out.push({
      type: 'kid',
      occurred_at: at(d, pick([16, 17, 19]), Math.floor(r() * 60)),
      data: { kind: 'checkin', feeling, size, reasons: upset ? some(['Homework', 'Someone said no', 'Something was unfair', 'Brother or sister', 'Games or screens'], 1 + Math.floor(r() * 2)) : [], body: upset ? some(['Tummy', 'Hands', 'Head'], 1) : [], ...(i % 3 === 0 ? { words: (upset ? SAID_UPSET : SAID_OK)[i % 4] } : {}), star: true, sample: true },
    });
    if (upset) {
      const tool = pick(tools);
      const good = tool === 'move' || tool === 'balloon' || tool === 'jar';
      out.push({
        type: 'kid',
        occurred_at: at(d, 20, 5),
        data: { kind: 'calm', tool, feeling, size, after: good ? pick(['better', 'better', 'little']) : pick(['little', 'same', 'same', 'worse']), durationSec: 120 + Math.floor(r() * 200), star: true, sample: true },
      });
    }
  }
  out.push({ type: 'star', occurred_at: addDays(today, -3).toISOString(), data: { amount: -5, reason: '🎮 15 min extra game time', sample: true } });
  // Foods with nutrition for the last 10 days (fixed menu, so the Nutrition page has something to show)
  for (let i = 0; i < 10; i++) {
    const d = addDays(today, -i);
    const day = MENUS[i % MENUS.length];
    for (const [meal, hour, foods] of day) out.push({ type: 'food', occurred_at: at(d, hour, 10), data: { meal, tags: [], foods: foods.map((f) => ({ ...f, source: 'usda' as const, qty: 1 })), sample: true } });
  }
  // Bowel log for the last 28 days: mostly normal, a few hard/painful days, one smear
  for (let i = 28; i >= 1; i--) {
    const d = addDays(today, -i);
    if (r() < 0.22) {
      if (r() < 0.6) out.push({ type: 'bowel', occurred_at: at(d, 20, 15), data: { kind: 'none', signs: r() < 0.3 ? ['Held it in / avoided going'] : [], sample: true } });
      continue;
    }
    const x = r();
    const bristol = x < 0.16 ? 2 : x < 0.4 ? 3 : x < 0.8 ? 4 : x < 0.93 ? 5 : 6;
    const signs = bristol <= 2 ? some(['Hurt to go', 'Strained / pushed hard'], 1 + Math.floor(r() * 2)) : [];
    out.push({ type: 'bowel', occurred_at: at(d, pick([7, 8, 18, 19]), Math.floor(r() * 60)), data: { kind: 'bm', bristol, color: 'brown', signs, sample: true } });
    if (i === 9) out.push({ type: 'bowel', occurred_at: at(d, 16, 0), data: { kind: 'accident', accident: 'streaks', signs: [], sample: true } });
  }

  // Doctor & meds: two checklists (before and after a dose change), side-effect checks, growth, a visit and questions
  const ans = (base: number, ids: string[]) => Object.fromEntries(ids.map((id, k) => [id, Math.max(0, Math.min(3, base + ((k * 7) % 3) - 1))]));
  const ids = (p: string, n: number) => Array.from({ length: n }, (_, k) => `${p}${k + 1}`);
  const scale = (daysAgo: number, b: number) => ({
    type: 'scale' as const,
    occurred_at: at(addDays(today, -daysAgo), 20, 30),
    data: { kind: 'adhd', rater: 'Mom', answers: { ...ans(b, ids('ia', 9)), ...ans(b, ids('hi', 9)), ...ans(b - 0.5 > 0 ? b - 1 : 0, ids('od', 8)), ...ans(0, ids('am', 7)), ...Object.fromEntries(ids('pf', 8).map((id, k) => [id, k < 2 ? b + 2 : 3])) }, sample: true },
  });
  out.push(scale(60, 2), scale(8, 1));
  out.push({ type: 'scale', occurred_at: at(addDays(today, -8), 20, 40), data: { kind: 'irritability', rater: 'Mom', answers: { ir1: 1, ir2: 1, ir3: 0, ir4: 0, ir5: 1, ir6: 1, ir7: 1 }, sample: true } });
  for (const i of [13, 11, 9, 6, 4, 2]) {
    out.push({ type: 'sidefx', occurred_at: at(addDays(today, -i), 19, 0), data: { items: { appetite: i % 2 ? 2 : 1, sleep: i < 7 ? 1 : 0, rebound: i % 3 === 0 ? 2 : 0, stomach: i === 11 ? 1 : 0 }, wearOff: i % 3 === 0 ? '16:15' : undefined, sample: true } });
  }
  out.push({ type: 'growth', occurred_at: at(addDays(today, -200), 10, 0), data: { heightCm: 119.5, weightKg: 22.4, where: 'clinic', sys: 98, dia: 60, hr: 88, sample: true } });
  out.push({ type: 'growth', occurred_at: at(addDays(today, -30), 10, 0), data: { heightCm: 122.6, weightKg: 22.9, where: 'clinic', sys: 102, dia: 62, hr: 96, sample: true } });
  out.push({ type: 'visit', occurred_at: at(addDays(today, -30), 11, 0), data: { provider: 'Pediatrician', reason: 'Medication check', medChange: 'Methylphenidate ER 18 mg → 27 mg', decisions: 'Recheck in 4 weeks with a new checklist and the teacher form.', next: dayKey(addDays(today, 6)), sample: true } });
  out.push({ type: 'question', occurred_at: at(addDays(today, -5), 21, 0), data: { text: 'Meltdowns cluster around 4–5 pm. Could that be the dose wearing off?', for: 'Pediatrician', sample: true } });
  out.push({ type: 'question', occurred_at: at(addDays(today, -3), 21, 0), data: { text: 'He has been snoring some nights. Should we check for sleep apnea?', sample: true } });
  // Parent coach: special time on most of the last 10 days
  for (let i = 10; i >= 1; i--) {
    if (i % 4 === 0) continue;
    out.push({ type: 'coach', occurred_at: at(addDays(today, -i), 18, 30), data: { kind: 'special', minutes: 10, counts: { praise: 8 + (i % 5), reflect: 5, describe: 9, question: 4, command: 2 }, enjoyed: 4, sample: true } });
  }
  out.push({ type: 'coach', occurred_at: at(addDays(today, -1), 21, 0), data: { kind: 'tally', counts: { praise: 14, command: 6, criticism: 2 }, sample: true } });
  // An experiment that finished: no dyes
  out.push({ type: 'experiment', occurred_at: addDays(today, -28).toISOString(), data: { name: 'No artificial food dyes', template: 'dyes', start: dayKey(addDays(today, -28)), baselineDays: 14, trialDays: 21, reintroDays: 7, notes: 'Cut out artificial colors completely.', sample: true } });
  // Kid routines
  for (let i = 6; i >= 1; i--) out.push({ type: 'routine', occurred_at: at(addDays(today, -i), 7, 40), data: { routine: 'morning', name: 'Morning', done: [], total: 6, complete: true, star: true, sample: true } });
  return out;
}
