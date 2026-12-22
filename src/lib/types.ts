export type EntryType = 'behavior' | 'sleep' | 'food' | 'medication' | 'context' | 'checkin' | 'qeeg' | 'note' | 'kid' | 'star' | 'bowel'
  | 'scale' | 'sidefx' | 'growth' | 'coach' | 'visit' | 'question' | 'experiment' | 'routine';

export interface Entry<T = any> {
  id: string;
  type: EntryType;
  occurred_at: string; // ISO timestamp
  data: T;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type NewEntry<T = any> = Omit<Entry<T>, 'id'> & { id?: string };

export interface BehaviorData {
  kind: 'challenging' | 'positive';
  behaviors: string[];
  intensity?: number; // 1-5, challenging only
  durationMin?: number;
  setting?: string;
  people?: string[];
  triggers?: string[]; // antecedents (A in ABC)
  warningSigns?: string[];
  responses?: string[]; // consequences (C in ABC)
  calming?: string[];
  worked?: 'yes' | 'partly' | 'no';
  recoveryMin?: number;
  notes?: string;
  sample?: boolean;
}

export interface SleepData {
  bedtime?: string; // HH:MM (evening before)
  asleepBy?: string; // HH:MM
  wake?: string; // HH:MM
  hours?: number; // computed
  quality?: number; // 1-5
  wakings?: number;
  bedtimeStruggle?: boolean;
  nightmares?: boolean;
  snoring?: 'none' | 'some' | 'loud';
  gasping?: boolean; // pauses in breathing, gasping or choking
  mouthBreathing?: boolean;
  restlessLegs?: boolean; // kicking, restless legs, "legs feel funny"
  melatoninMg?: number;
  notes?: string;
  sample?: boolean;
}

export type NutrientKey =
  | 'kcal' | 'protein' | 'fiber' | 'omega3'
  | 'iron' | 'zinc' | 'magnesium' | 'calcium' | 'potassium'
  | 'vitD' | 'b6' | 'b12' | 'folate' | 'thiamin' | 'vitC' | 'vitA'
  | 'addedSugar' | 'sugar' | 'sodium' | 'caffeine';
/** Amounts in each nutrient's unit (see NUTRIENTS in lib/nutrition.ts). */
export type Nutrients = Partial<Record<NutrientKey, number>>;

/** One food, drink or supplement in a meal, with nutrients for the amount eaten. */
export interface FoodItem {
  name: string;
  brand?: string;
  source: 'usda' | 'off' | 'supplement' | 'custom';
  ref?: string; // USDA fdcId or barcode
  portion: string; // e.g. "1 cup (240 g)"
  qty: number;
  grams?: number;
  n: Nutrients; // for qty × portion
  per100?: Nutrients; // to re-scale when qty changes
  flags?: ('dyes' | 'caffeine')[];
}

export interface Supplement {
  name: string;
  dose: string; // e.g. "1 gummy"
  n: Nutrients; // per dose, from the label
}

export interface FoodData {
  meal: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'drink';
  tags: string[];
  foods?: FoodItem[];
  items?: string;
  amount?: 'all' | 'some' | 'little';
  notes?: string;
  sample?: boolean;
}

/** A bowel movement, an accident, or a "no poop today" marker. */
export interface BowelData {
  kind: 'bm' | 'accident' | 'none';
  bristol?: number; // Bristol Stool Form Scale 1-7
  color?: 'brown' | 'green' | 'yellow' | 'red' | 'black' | 'pale';
  signs?: string[]; // pain, straining, withholding, very large, blood… (see GUT_SIGNS)
  accident?: 'streaks' | 'full'; // kind 'accident' only
  told?: boolean; // he told us; nobody saw it
  notes?: string;
  sample?: boolean;
}

export interface MedicationData {
  name: string;
  dose?: string;
  taken: boolean;
  notes?: string;
  sample?: boolean;
}

export interface ContextData {
  tags: string[];
  screenMin?: number;
  outdoorMin?: number;
  activeMin?: number;
  notes?: string;
  sample?: boolean;
}

export interface CheckinData {
  part: 'morning' | 'afternoon' | 'evening' | 'day';
  mood?: number; // 1-5
  dayRating?: number; // 1-5
  school?: 'great' | 'ok' | 'rough' | 'none';
  wins?: string;
  notes?: string;
  sample?: boolean;
}

export interface QeegMetric {
  site: string; // e.g. Cz, Fz, C4
  measure: string; // e.g. theta/beta ratio, theta z-score
  value: string;
  note?: string;
}

export interface QeegData {
  title: string;
  provider?: string;
  images: { path: string; caption?: string }[];
  metrics: QeegMetric[];
  findings?: string; // the clinician's summary
  protocol?: string; // neurofeedback training plan
  notes?: string;
}

export interface NoteData {
  text: string;
  milestone?: boolean; // shows as a marker on trend charts and enables before/after comparison
  sample?: boolean;
}

/** Entries the child makes himself in Kid mode. */
export interface KidData {
  kind: 'checkin' | 'calm';
  feeling?: string; // feeling id, e.g. 'mad'
  size?: number; // 1-5 how big the feeling is
  reasons?: string[];
  body?: string[];
  tool?: string; // calm tool id
  after?: 'better' | 'little' | 'same' | 'worse';
  durationSec?: number;
  words?: string; // what he said in his own words (speech-to-text)
  star?: boolean; // earned a star for this
  sample?: boolean;
}

/** Star chart: positive amounts are awards, negative amounts are rewards cashed in. */
export interface StarData {
  amount: number;
  reason: string;
  sample?: boolean;
}

export interface Reward {
  emoji: string;
  name: string;
  cost: number;
}

export interface KidSettings {
  starsForCheckin: boolean;
  starsForCalm: boolean;
  starsForWins: boolean;
  maxSelfStarsPerDay: number; // cap on stars he can earn himself per day
  askToSpeak?: boolean; // end the check-in with "Want to tell me more?" + microphone (default on)
  starsForRoutines?: boolean; // a star for finishing a routine (once per routine per day; default on)
}

/** A symptom checklist he was rated on (ADHD/ODD or irritability). Answers are item id -> score. */
export interface ScaleData {
  kind: 'adhd' | 'irritability';
  answers: Record<string, number>;
  rater?: string; // who filled it in
  notes?: string;
  sample?: boolean;
}

/** A medication side-effect check: item id -> 0 none, 1 mild, 2 moderate, 3 severe. */
export interface SideFxData {
  items: Record<string, number>;
  wearOff?: string; // HH:MM, when the medicine seemed to wear off
  notes?: string;
  sample?: boolean;
}

/** Height, weight and vital signs (stored metric). */
export interface GrowthData {
  heightCm?: number;
  weightKg?: number;
  sys?: number;
  dia?: number;
  hr?: number;
  where?: 'home' | 'clinic';
  notes?: string;
  sample?: boolean;
}

export interface CoachCounts {
  praise?: number; // labeled praise
  reflect?: number;
  describe?: number;
  question?: number;
  command?: number;
  criticism?: number;
}

/** Parent-coaching practice: a special-time session, a day's praise tally, or a problem-solving (Plan B) talk. */
export interface CoachData {
  kind: 'special' | 'tally' | 'planb';
  minutes?: number;
  counts?: CoachCounts;
  enjoyed?: number; // 1-5, how special time went
  problem?: string; // Plan B
  hisConcern?: string;
  ourConcern?: string;
  ideas?: string;
  plan?: string;
  checkBack?: string; // YYYY-MM-DD
  notes?: string;
  sample?: boolean;
}

/** A doctor / therapist appointment. */
export interface VisitData {
  provider: string;
  reason?: string;
  medChange?: string; // e.g. "Methylphenidate 10 mg -> 15 mg"
  decisions?: string;
  notes?: string;
  next?: string; // YYYY-MM-DD of next appointment
  sample?: boolean;
}

/** A question to ask at the next appointment. */
export interface QuestionData {
  text: string;
  for?: string; // who to ask
  asked?: string; // YYYY-MM-DD when it was asked
  answer?: string;
  sample?: boolean;
}

/** A structured "try one change" experiment: baseline days before start, then the trial, then an optional reintroduction. */
export interface ExperimentData {
  name: string;
  template: string;
  start: string; // YYYY-MM-DD the change starts (trial day 1)
  baselineDays: number;
  trialDays: number;
  reintroDays?: number;
  stopped?: string; // YYYY-MM-DD ended early
  notes?: string;
  sample?: boolean;
}

/** A Kid-mode routine he completed (or partly completed). */
export interface RoutineData {
  routine: string; // routine id
  name: string;
  done: string[]; // step texts done
  total: number;
  complete: boolean;
  star?: boolean;
  sample?: boolean;
}

export interface RoutineStep {
  emoji: string;
  text: string;
}
export interface Routine {
  id: string;
  emoji: string;
  name: string;
  steps: RoutineStep[];
}

export interface Medication {
  name: string;
  dose?: string;
  usualTime?: string; // HH:MM
}

export interface Settings {
  childName: string;
  people: string[];
  meds: Medication[];
  sleepTargetHours: number;
  customTags: Record<string, string[]>;
  hiddenTags: Record<string, string[]>;
  rewards: Reward[];
  starGoals: string[];
  kid: KidSettings;
  childBirth?: string; // "YYYY-MM", for age-based nutrient targets
  usdaKey?: string; // free USDA FoodData Central key (private family settings)
  supplements?: Supplement[];
  childSex?: 'boy' | 'girl'; // for growth-chart percentiles
  units?: 'us' | 'metric';
  routines?: Routine[];
  coachDone?: string[]; // parent-coach lesson ids marked done
}

export const DEFAULT_ROUTINES: Routine[] = [
  {
    id: 'morning',
    emoji: '☀️',
    name: 'Morning',
    steps: [
      { emoji: '🚽', text: 'Potty' },
      { emoji: '👕', text: 'Get dressed' },
      { emoji: '🥣', text: 'Eat breakfast' },
      { emoji: '🪥', text: 'Brush teeth' },
      { emoji: '🎒', text: 'Pack backpack' },
      { emoji: '👟', text: 'Shoes on' },
    ],
  },
  {
    id: 'afterschool',
    emoji: '🏡',
    name: 'After school',
    steps: [
      { emoji: '🎒', text: 'Backpack away' },
      { emoji: '🧼', text: 'Wash hands' },
      { emoji: '🍎', text: 'Snack' },
      { emoji: '📚', text: 'Homework' },
      { emoji: '🏃', text: 'Play outside' },
    ],
  },
  {
    id: 'bedtime',
    emoji: '🌙',
    name: 'Bedtime',
    steps: [
      { emoji: '🛁', text: 'Bath or wash up' },
      { emoji: '🩳', text: 'Pajamas on' },
      { emoji: '🪥', text: 'Brush teeth' },
      { emoji: '🚽', text: 'Potty' },
      { emoji: '📖', text: 'Story time' },
      { emoji: '💤', text: 'Lights out' },
    ],
  },
];

export const DEFAULT_SETTINGS: Settings = {
  childName: '',
  people: ['Mom', 'Dad', 'Sibling', 'Grandparent', 'Teacher', 'Friend'],
  meds: [],
  sleepTargetHours: 9, // AASM: ages 6-12 need 9-12 hours
  customTags: {},
  hiddenTags: {},
  rewards: [
    { emoji: '🍦', name: 'Pick dessert', cost: 3 },
    { emoji: '📖', name: 'Extra bedtime story', cost: 3 },
    { emoji: '🎮', name: '15 min extra game time', cost: 5 },
    { emoji: '🎲', name: 'Choose a family game', cost: 6 },
    { emoji: '🍕', name: 'Pick dinner', cost: 10 },
    { emoji: '🏞️', name: 'Special outing with Mom or Dad', cost: 20 },
  ],
  starGoals: ['Listened the first time', 'Calmed down on his own', 'Morning routine', 'Bedtime routine', 'Homework done', 'Kind to sibling', 'Used his words'],
  kid: { starsForCheckin: true, starsForCalm: true, starsForWins: true, maxSelfStarsPerDay: 3, askToSpeak: true },
};

export interface FamilyInfo {
  id: string;
  name: string;
  invite_code: string;
  members: { user_id: string; display_name: string | null }[];
}
