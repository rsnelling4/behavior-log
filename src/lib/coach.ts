import type { CoachData, Entry } from './types';
import { addDays, dayKey, startOfDay } from './dates';

/**
 * An 8-step parent-training program built from the common core of the evidence-based programs:
 * Parent-Child Interaction Therapy (PCIT), Barkley's Defiant Children, the Kazdin Method, Incredible Years,
 * and Ross Greene's Collaborative & Proactive Solutions. One step a week is the usual pace; each step builds on the last.
 */
export interface Lesson {
  id: string;
  week: number;
  emoji: string;
  title: string;
  goal: string;
  why: string;
  how: string[];
  say: { do: string; not: string }[];
  practice: string;
  watch: string[];
  source: string;
}

export const LESSONS: Lesson[] = [
  {
    id: 'special',
    week: 1,
    emoji: '🧸',
    title: 'Special time',
    goal: '5–15 minutes a day of play where he is the boss and you are his biggest fan.',
    why: 'Kids with ADHD and ODD hear far more corrections than praise, and the relationship starts to feel like a battle. A few minutes a day of warm, child-led attention refills that account. It is the foundation of every program here: commands and consequences work much better once it is in place.',
    how: [
      'Pick a time you can keep most days, when you are not rushed and his siblings are busy. 5 minutes counts; 10–15 is great.',
      'Put your phone away. Offer 2–3 toys that build or create: blocks, LEGO, crayons, play-doh, toy figures. Skip screens, board games with rules, and rough-and-tumble play.',
      'Say: “It’s special time! You get to choose what we play.” Then follow his lead. Copy what he does.',
      'Use PRIDE: Praise specific things he does, Reflect (repeat back) what he says, Imitate his play, Describe what he is doing like a sportscaster, and show Enjoyment.',
      'Avoid the three things that take the lead away from him: questions, commands, and criticism. That includes “don’t” and “no”.',
      'If he does something mildly annoying, turn away and play with your own toy for a few seconds, then come back as soon as he stops. If he hits or breaks things, end calmly: “Special time is over because you hit. We’ll try again tomorrow.”',
      'Give a 2-minute warning, then end with a specific praise. Never take special time away as a punishment for something that happened earlier.',
    ],
    say: [
      { do: '“You’re putting the red block on top of the tower.”', not: '“What are you building?”' },
      { do: '“You’re drawing a really big sun.”', not: '“Draw a house next.”' },
      { do: 'He says “This is a dragon.” You: “It’s a dragon!”', not: '“That doesn’t look like a dragon.”' },
    ],
    practice: 'Do special time on at least 5 days this week. Use the guided timer below; it counts your praises and reminds you what to say.',
    watch: ['It feels awkward at first. Describing instead of asking takes practice for everyone.', 'If he tests you at first, keep going. Most kids start asking for special time within a week or two.'],
    source: 'PCIT “Child-Directed Interaction” (Eyberg); Barkley, Defiant Children, step 2.',
  },
  {
    id: 'praise',
    week: 2,
    emoji: '👏',
    title: 'Labeled praise all day',
    goal: 'Catch him being good, and say exactly what he did.',
    why: 'Behavior that gets attention happens more. “Good job” is nice, but labeled praise (“Thank you for putting your shoes on the first time I asked”) tells him exactly what to repeat. ADHD brains need more frequent, more immediate feedback than other kids.',
    how: [
      'Pick the opposite of the behavior that bugs you most. Grabbing → praise gentle hands and waiting. Yelling → praise inside voice. Arguing → praise “okay, Mom”.',
      'Praise within seconds, while he is still doing it. Be specific and warm, and get close (a hand on the shoulder helps).',
      'No “but”. “You cleaned your room, but you missed the socks” erases the praise.',
      'Praise small steps and partial efforts, not just perfection.',
      'Use the tally on this page: tap 👏 every time you praise and 👉/🚫 every time you correct or give an order. Aim for more praise than corrections; many programs suggest at least 3 or 4 to 1.',
    ],
    say: [
      { do: '“You shared the iPad with your sister without me asking. That was really kind.”', not: '“Good boy.”' },
      { do: '“You stopped when I said stop. Thank you for listening.”', not: '“Finally!”' },
    ],
    practice: 'Keep the praise tally for 3 days this week. Look at your ratio, then try to beat it.',
    watch: ['Most parents are surprised how many corrections they give. That is normal, and it is exactly what the tally is for.'],
    source: 'Kazdin, The Kazdin Method; Incredible Years; PCIT labeled praise.',
  },
  {
    id: 'ignore',
    week: 3,
    emoji: '🙈',
    title: 'Planned ignoring',
    goal: 'Stop feeding minor attention-seeking behavior, and pay it all back when he is behaving.',
    why: 'For many kids, even a scolding is a reward. Whining, sighing, back-talk and fake crying often keep going because they get a reaction. Taking the reaction away, and adding attention for the opposite, shrinks them.',
    how: [
      'Only ignore minor, safe behavior: whining, sulking, sass, noises, tantrums with no danger. Never ignore hitting, breaking things or danger.',
      'Ignore fully: no eye contact, no talking, no sighing. Calmly turn away or busy yourself.',
      'The moment he stops or does something okay, turn back with warm attention and praise: “Thanks for using your regular voice. What do you need?”',
      'Look at Insights → “How we respond”. If “Gave in”, “Argued back” or “Lectured” come up often, those are the reactions to replace.',
    ],
    say: [{ do: '(silence, turn away) … then “I like how calmly you asked.”', not: '“Stop whining! I said stop whining!”' }],
    practice: 'Pick one minor behavior and ignore it every time this week, while praising its opposite.',
    watch: [
      'Expect an “extinction burst”: it often gets louder for a few days before it fades. Giving in during the burst teaches him that louder works. Stay steady.',
      'Ignoring only works when there is plenty of positive attention at other times (steps 1 and 2).',
    ],
    source: 'Barkley, Defiant Children; PCIT; Kazdin.',
  },
  {
    id: 'commands',
    week: 4,
    emoji: '🎯',
    title: 'Instructions that work',
    goal: 'Give fewer, clearer instructions, and follow through on every one.',
    why: 'Kids with ADHD often truly don’t register an instruction shouted from another room, or the third of three. Clear instructions given up close raise compliance a lot, and following through every time teaches him that your words mean something.',
    how: [
      'Get close. Say his name and get eye contact. Turn off the TV or pause the game first.',
      'Tell, don’t ask: “Please put your shoes on.” Not “Can you…?”, “Let’s…”, or “Would you like to…?”',
      'One step at a time, short and specific, saying what TO do: “Walk, please” instead of “Don’t run”.',
      'Then wait 5 seconds quietly. Don’t repeat it.',
      'If he does it: labeled praise right away. If not: one calm warning (“If you don’t put your shoes on, then you’ll have a time-out”), wait 5 more seconds, then follow through.',
      'Only give instructions you are willing and able to follow through on. Fewer, better instructions beat many ignored ones.',
    ],
    say: [
      { do: '“{name}, please put your cup in the sink.” (wait 5 s) “Thank you for listening the first time!”', not: '“Can you clean up? Come on. I’ve asked you five times!”' },
      { do: '“Please use gentle hands with the dog.”', not: '“Stop being rough!”' },
    ],
    practice: 'Use this exact sequence for 3 everyday instructions this week (shoes, teeth, coming to dinner).',
    watch: ['Warnings repeated 3–4 times teach him that the first ones don’t count. One warning, then follow through.'],
    source: 'PCIT Parent-Directed Interaction; Barkley, Defiant Children, step 3.',
  },
  {
    id: 'whenthen',
    week: 5,
    emoji: '⭐',
    title: 'When-then, and the star chart',
    goal: 'Make good things come after the hard thing, and reward the behaviors you want most.',
    why: 'ADHD makes it hard to work for a reward that is far away. Immediate, concrete payoffs (a star now, a small prize soon) bridge the gap. Token systems are one of the best-studied tools for ADHD behavior.',
    how: [
      'When-then: “When your homework is done, then you can play Minecraft.” Say it calmly and let it do the work; no nagging.',
      'Pick 2–3 target behaviors for the star chart (Settings → star goals). Make them specific: “Shoes on before the timer ends”, not “Be good”.',
      'Give stars right away, with labeled praise. Start easy so he earns a lot in the first week.',
      'Keep rewards small and frequent at first (3–5 stars), with a bigger one further away. Let him help choose the rewards.',
      'Start with earning only. Most programs hold off on taking stars away until the earning system has worked for a few weeks.',
    ],
    say: [{ do: '“When your pajamas are on, then we’ll read the dragon book.”', not: '“If you don’t get your pajamas on, no story!”' }],
    practice: 'Set up 2–3 star goals and give at least 5 stars a day this week.',
    watch: ['If he stops caring about stars, the rewards may be too far away or too hard to earn. Make them easier and faster.'],
    source: 'Kazdin; Barkley, step 4 (home token system); Pelham, evidence-based behavioral treatment for ADHD.',
  },
  {
    id: 'timeout',
    week: 6,
    emoji: '⏱️',
    title: 'Calm, predictable consequences',
    goal: 'A short, boring, consistent consequence for not listening or for hurting, with no yelling.',
    why: 'Consequences work through consistency, not size. Yelling, long lectures and spanking make defiance worse over time (AAP policy, 2018). A brief time-out from attention, done the same way every time, is one of the most effective tools in PCIT and Barkley’s program.',
    how: [
      'Use it for not following an instruction after a warning (step 4), and right away for hitting or breaking things.',
      'Say once, calmly: “You didn’t put your shoes on, so you have to go to time-out.” Walk him to a boring spot: a chair away from toys and screens.',
      'Keep it short: about 3 minutes for this age (some programs use 1 minute per year of age), ending only after a few seconds of quiet.',
      'No talking, no eye contact during time-out. Don’t argue about it.',
      'Afterwards, give the original instruction again. When he does it, praise him. Then move on, warmly; no lecture.',
      'Have a back-up you have planned in advance if he won’t stay (for example losing a privilege for the rest of the day), rather than wrestling him.',
    ],
    say: [{ do: '“You hit your brother. Time-out.” (3 quiet minutes) “Okay, time-out is done.”', not: '“How many times have I told you?! Go to your room, and no TV for a week!”' }],
    practice: 'Explain the time-out plan to him at a calm moment, practice it once as a game, then use it the same way every time this week.',
    watch: [
      'If time-out turns into a big battle every time, pause and get help from a PCIT or parent-training therapist. That is very common and very fixable.',
      'If you’re too angry to stay calm, take your own break first. That is good modeling.',
    ],
    source: 'PCIT time-out procedure; Barkley, steps 5–6; AAP “Effective Discipline to Raise Healthy Children” (2018).',
  },
  {
    id: 'plan',
    week: 7,
    emoji: '🗺️',
    title: 'Plan ahead for hard moments',
    goal: 'Prevent blow-ups at the times and places they usually happen.',
    why: 'Most tough moments come from predictable triggers: transitions, being told no, ending screen time, hunger, stores. Planning ahead (antecedent strategies) prevents more meltdowns than any consequence. Your log already shows his top triggers and peak times.',
    how: [
      'Open Insights and look at his top 2 triggers and his busiest hour. Pick one to plan for.',
      'Before the hard moment, review 2–3 simple rules and the reward: “Rules for the store: stay next to the cart, hands to yourself, inside voice. If you follow them, you can pick the snack.”',
      'Give transition warnings with a visual timer: “5 more minutes, then iPad goes off.” Then 1 minute. Then the when-then.',
      'Use his picture routines in Kid mode for mornings and bedtime, so the checklist does the nagging instead of you.',
      'Fix the basics before hard times: a snack before homework, a movement break before sitting still, no screens right before bed.',
    ],
    say: [{ do: '“In 5 minutes the timer will ring and it’s bath time. When you’re in the bath, you can bring your boat.”', not: '“Bath. Now!” (with no warning)' }],
    practice: 'Make a plan for his single most common trigger and use it every day this week. Watch whether that trigger’s count drops in Insights.',
    watch: ['Rules work best when there are few of them, they are said right before, and they are praised during: “You’re staying right by the cart!”'],
    source: 'Barkley, step 8 (managing behavior in public); antecedent-based interventions; Incredible Years.',
  },
  {
    id: 'planb',
    week: 8,
    emoji: '🤝',
    title: 'Solve problems together (Plan B)',
    goal: 'Work out recurring problems with him, at a calm time, instead of in the heat of the moment.',
    why: 'Ross Greene’s idea: “kids do well if they can.” Explosive kids are often missing skills like flexibility, frustration tolerance and problem solving. Solving a recurring problem together, at a calm time, teaches those skills and lowers conflict. In trials, Collaborative & Proactive Solutions worked about as well as classic parent training for ODD.',
    how: [
      'Pick one recurring, predictable problem (for example “getting ready for school”). Not in the moment; choose a calm time like a car ride.',
      'Step 1, Empathy: “I’ve noticed that getting ready for school has been hard. What’s up?” Then listen and dig: “How so?” “What else?” Don’t solve yet.',
      'Step 2, Your concern: “My concern is that when we’re late, you miss morning recess and I’m late for work.”',
      'Step 3, Invitation: “I wonder if there’s a way that you can [his concern] and I can [your concern]. Do you have any ideas?” Let him go first.',
      'Agree on a solution that is realistic and works for both of you. Try it for a week, then check back and adjust.',
      'Use the Plan B worksheet below to write it down.',
    ],
    say: [{ do: '“I’ve noticed homework has been really hard lately. What’s up?”', not: '“You need to do your homework without fussing, or no iPad.”' }],
    practice: 'Have one Plan B talk this week and write it on the worksheet. Check back in a week.',
    watch: ['The first conversations can be short. “I don’t know” is fine: try again another day. It gets easier with practice.'],
    source: 'Greene, The Explosive Child; Ollendick et al., J Clin Child Adolesc Psychol 2016 (CPS vs parent training for ODD).',
  },
];

/** Rotating prompts shown during a guided special-time session. */
export const SESSION_PROMPTS = [
  { k: 'Describe', t: 'Say what he’s doing, like a sportscaster: “You’re making the car go really fast.”' },
  { k: 'Praise', t: 'Praise something specific: “You’re being so gentle with the blocks.”' },
  { k: 'Reflect', t: 'Repeat back what he says: “That’s a monster truck!”' },
  { k: 'Imitate', t: 'Copy his play. Build what he builds, draw what he draws.' },
  { k: 'Enjoy', t: 'Show you’re having fun: smile, laugh, sound excited.' },
  { k: 'Avoid', t: 'Hold back the questions. Turn “What’s that?” into “You made something tall.”' },
  { k: 'Praise', t: 'Praise how he plays: “Thank you for sharing the crayons with me.”' },
  { k: 'Avoid', t: 'No teaching or correcting. If the cow is purple, the cow is purple.' },
  { k: 'Describe', t: '“You’re putting the blue one next to the green one.”' },
  { k: 'Ignore', t: 'Minor silliness? Look at your own toy for a moment, then come back when he’s okay.' },
];

/** PCIT mastery standard for a 5-minute coded play session. */
export const MASTERY = { praise: 10, reflect: 10, describe: 10, avoidMax: 3 };

export interface CoachSummary {
  specialDays: number; // last 14 days
  specialStreak: number;
  sessions: Entry<CoachData>[];
  tallies: Entry<CoachData>[];
  planbs: Entry<CoachData>[];
  todayTally?: Entry<CoachData>;
  praiseRatio?: number; // last 7 days
}

export function coachSummary(entries: Entry[], now = new Date()): CoachSummary {
  const co = entries.filter((e) => e.type === 'coach') as Entry<CoachData>[];
  const sessions = co.filter((e) => e.data.kind === 'special').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const days = new Set(sessions.map((e) => dayKey(e.occurred_at)));
  const today = startOfDay(now);
  let specialDays = 0;
  for (let i = 0; i < 14; i++) if (days.has(dayKey(addDays(today, -i)))) specialDays++;
  let specialStreak = 0;
  for (let i = days.has(dayKey(today)) ? 0 : 1; days.has(dayKey(addDays(today, -i))); i++) specialStreak++;
  const tallies = co.filter((e) => e.data.kind === 'tally').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const week = tallies.filter((e) => new Date(e.occurred_at) >= addDays(today, -6));
  const p = week.reduce((a, e) => a + (e.data.counts?.praise ?? 0), 0);
  const c = week.reduce((a, e) => a + (e.data.counts?.command ?? 0) + (e.data.counts?.criticism ?? 0), 0);
  return {
    specialDays,
    specialStreak,
    sessions,
    tallies,
    planbs: co.filter((e) => e.data.kind === 'planb').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    todayTally: tallies.find((e) => dayKey(e.occurred_at) === dayKey(now)),
    praiseRatio: p + c > 0 ? (c === 0 ? Infinity : p / c) : undefined,
  };
}
