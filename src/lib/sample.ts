// Generates clearly-marked SAMPLE data (data.sample = true) so the Insights screens can be explored
// before real data exists. Built-in patterns: short sleep, dyes, screens, and missed meds make days
// harder; outdoor time makes them easier; incidents cluster in the afternoon as medication wears off.
import type { NewEntry } from './types';
import { addDays, startOfDay } from './dates';

const SAID_UPSET = ['I had to stop my game and it wasn’t fair because I was almost done.', 'My homework was too hard and nobody helped me.', 'He took my Lego and I got really mad.', 'I don’t want to go to school tomorrow.'];
const SAID_OK = ['We played tag at recess and I won.', 'I liked when we made pancakes.', 'I’m excited for the weekend.', 'I helped my friend at school.'];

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
      data: { asleepBy: hm(asleepMin), wake: hm(wakeMin), hours: sleepH, quality: sleepH < 9 ? pick([2, 3]) : pick([3, 4, 5]), wakings: r() < 0.2 ? 2 : 0, bedtimeStruggle: r() < 0.3, sample: true },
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
  return out;
}
