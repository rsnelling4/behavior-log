// Default tag lists. Parents can add their own tags (and hide defaults) in Settings.
// Grounded in ABC (antecedent-behavior-consequence) recording, the DSM-5 ADHD/ODD
// symptom areas, and common triggers reported in the clinical literature.

import type { Settings } from './types';

export type TagCategory =
  | 'challenging'
  | 'positive'
  | 'triggers'
  | 'warningSigns'
  | 'responses'
  | 'calming'
  | 'settings'
  | 'food'
  | 'context';

export const DEFAULT_TAGS: Record<TagCategory, string[]> = {
  challenging: [
    'Meltdown / tantrum',
    'Refused / defiant',
    'Argued / talked back',
    'Yelled / screamed',
    'Hit / kicked / pushed',
    'Threw / broke things',
    'Hurt himself',
    'Annoyed others on purpose',
    'Blamed others',
    'Spiteful / got even',
    'Lied',
    'Ran off',
    'Hyper / couldn’t stay still',
    'Impulsive (grabbing, interrupting)',
    'Couldn’t focus / off-task',
    'Whining / crying',
    'Rude words / swearing',
    'Fought with sibling',
  ],
  positive: [
    'Listened the first time',
    'Calmed himself down',
    'Used words for feelings',
    'Accepted “no”',
    'Handled a transition well',
    'Shared / took turns',
    'Helped someone',
    'Was kind / gentle',
    'Played well with others',
    'Finished homework / task',
    'Stuck with something hard',
    'Said sorry / made it right',
    'Good morning routine',
    'Good bedtime',
    'Good report from school',
  ],
  triggers: [
    'Told “no”',
    'Asked to stop something fun',
    'Screens turned off',
    'Asked to do a chore / task',
    'Homework / schoolwork',
    'Transition (leaving / arriving)',
    'Change of plans',
    'Waiting',
    'Lost a game',
    'Sibling conflict',
    'Corrected / criticized',
    'Felt it was unfair',
    'Felt left out',
    'Hungry',
    'Tired',
    'Too loud / crowded',
    'Bored / unstructured time',
    'Rushed',
    'Parent busy / on phone',
    'Medication wearing off',
    'Sick / in pain',
    'Don’t know',
  ],
  warningSigns: [
    'Restless / fidgety',
    'Voice getting louder',
    'Silly / over-excited',
    'Whining',
    'Clenched fists / tense',
    'Went quiet / withdrew',
    'Negative self-talk',
    'Ignoring us',
  ],
  responses: [
    'Calm reminder / warning',
    'Gave choices',
    'Named his feeling',
    'Planned ignoring',
    'Redirected',
    'Break / calm-down time',
    'Time-out',
    'Lost a privilege',
    'Let him skip the task',
    'Gave him what he wanted',
    'Long talk / lots of attention',
    'Raised voice / yelled',
    'Physically moved him',
    'Solved it together later',
    'Praised specifically',
    'Earned a reward / token',
  ],
  calming: [
    'Deep breathing',
    'Calm-down corner',
    'Hug / squeeze',
    'Weighted blanket',
    'Ran / jumped / moved',
    'Went outside',
    'Snack / water',
    'Music',
    'Fidget / sensory toy',
    'Space and time alone',
    'Humor / distraction',
    'Drawing / Lego',
    'Bath / shower',
    'Counting',
    'Talked it through after',
    'Screen time',
  ],
  settings: ['Home', 'School', 'Car', 'Store / public', 'Relative’s house', 'Sports / activity', 'Restaurant', 'Other'],
  food: [
    'Artificial dyes',
    'Candy / sweets',
    'Sugary drink / juice',
    'Caffeine',
    'Protein',
    'Fruit / veggies',
    'Whole grains',
    'Fast / processed food',
    'Dairy',
    'Gluten',
    'Fish / omega-3',
    'New food',
    'Ate late',
  ],
  context: [
    'School day',
    'No school',
    'Holiday / vacation',
    'Substitute teacher',
    'Test / big assignment',
    'Party / big event',
    'Guests at home',
    'Travel',
    'Sick',
    'Doctor / dentist',
    'Therapy session',
    'Neurofeedback session',
    'Sports / practice',
    'Playdate',
    'Routine changed',
    'Parent away',
    'Family stress',
    'Stuck indoors',
    'Stayed up late',
  ],
};

export const CATEGORY_LABELS: Record<TagCategory, string> = {
  challenging: 'Challenging behaviors',
  positive: 'Positive behaviors',
  triggers: 'Triggers (what happened right before)',
  warningSigns: 'Early warning signs',
  responses: 'How we responded',
  calming: 'What helped him calm down',
  settings: 'Places',
  food: 'Food tags',
  context: 'Events / day context',
};

export function tagsFor(cat: TagCategory, s: Settings): string[] {
  const hidden = new Set(s.hiddenTags[cat] ?? []);
  const base = DEFAULT_TAGS[cat].filter((t) => !hidden.has(t));
  const custom = (s.customTags[cat] ?? []).filter((t) => !base.includes(t));
  return [...base, ...custom];
}

// Responses that, if they reliably follow a behavior, suggest what the behavior "gets" him.
// This is the core idea of a functional behavior assessment: behavior that keeps happening is being paid off somehow.
export const RESPONSE_FUNCTION: Record<string, { fn: string; explain: string }> = {
  'Let him skip the task': {
    fn: 'Escape / avoid',
    explain: 'When the task goes away after the behavior, he can learn that the behavior gets him out of things.',
  },
  'Gave him what he wanted': {
    fn: 'Getting something',
    explain: 'When the behavior ends with him getting the item or activity, the behavior can be strengthened.',
  },
  'Long talk / lots of attention': {
    fn: 'Attention',
    explain: 'Even negative attention is attention. Long talks during the behavior can reward it.',
  },
  'Raised voice / yelled': {
    fn: 'Attention',
    explain: 'Big emotional reactions are very rewarding for some kids, and they also escalate things.',
  },
};

export const INTENSITY_LABELS: Record<number, string> = {
  1: 'Mild: quick to redirect',
  2: 'Low: took a few tries',
  3: 'Moderate: needed a break',
  4: 'High: long or loud, hard to calm',
  5: 'Severe: unsafe or out of control',
};

export const MOOD_LABELS: Record<number, string> = {
  1: 'Very rough',
  2: 'Rough',
  3: 'Okay',
  4: 'Good',
  5: 'Great',
};
