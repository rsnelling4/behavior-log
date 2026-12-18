// Kid-mode content plus the voice and sound helpers used by the calm tools.
// Sounds are generated in the browser (Web Audio), so there are no audio files to download.

export interface Feeling {
  id: string;
  emoji: string;
  label: string;
  color: string;
  upset: boolean; // offer the calm corner afterwards
}

export const FEELINGS: Feeling[] = [
  { id: 'happy', emoji: '😄', label: 'Happy', color: '#ffe08a', upset: false },
  { id: 'calm', emoji: '😌', label: 'Calm', color: '#b8e6c4', upset: false },
  { id: 'excited', emoji: '🤩', label: 'Excited', color: '#ffd0a8', upset: false },
  { id: 'silly', emoji: '🤪', label: 'Silly / wiggly', color: '#f9c6e0', upset: false },
  { id: 'tired', emoji: '😴', label: 'Tired', color: '#cfd8e8', upset: false },
  { id: 'bored', emoji: '😑', label: 'Bored', color: '#e2e2e2', upset: true },
  { id: 'worried', emoji: '😟', label: 'Worried', color: '#d9ccf5', upset: true },
  { id: 'sad', emoji: '😢', label: 'Sad', color: '#b9d6f5', upset: true },
  { id: 'frustrated', emoji: '😤', label: 'Frustrated', color: '#ffc29e', upset: true },
  { id: 'mad', emoji: '😡', label: 'Mad', color: '#ff9f9f', upset: true },
];

export const feelingById = (id?: string) => FEELINGS.find((f) => f.id === id);

export const SIZES = [
  { n: 1, label: 'Tiny', emoji: '🐜' },
  { n: 2, label: 'Small', emoji: '🐱' },
  { n: 3, label: 'Medium', emoji: '🐕' },
  { n: 4, label: 'Big', emoji: '🐴' },
  { n: 5, label: 'HUGE', emoji: '🐘' },
];

export const REASONS = [
  { id: 'School', emoji: '🏫' },
  { id: 'Homework', emoji: '📚' },
  { id: 'Friends', emoji: '👫' },
  { id: 'Brother or sister', emoji: '🧒' },
  { id: 'Mom or Dad', emoji: '👪' },
  { id: 'Games or screens', emoji: '🎮' },
  { id: 'Had to stop something', emoji: '🛑' },
  { id: 'Someone said no', emoji: '🙅' },
  { id: 'Something was unfair', emoji: '⚖️' },
  { id: 'Tired', emoji: '🥱' },
  { id: 'Hungry', emoji: '🍔' },
  { id: 'Hurt or sick', emoji: '🤕' },
  { id: 'I don’t know', emoji: '🤷' },
];

export const BODY = [
  { id: 'Head', emoji: '🧠' },
  { id: 'Face', emoji: '😬' },
  { id: 'Heart / chest', emoji: '💓' },
  { id: 'Tummy', emoji: '🤢' },
  { id: 'Hands', emoji: '✊' },
  { id: 'Legs', emoji: '🦵' },
  { id: 'Not sure', emoji: '🤷' },
];

export interface CalmTool {
  id: string;
  emoji: string;
  name: string;
  blurb: string;
  color: string;
  /** best for which situation, used to suggest tools */
  goodFor: ('mad' | 'worried' | 'wiggly' | 'sad' | 'any')[];
}

export const TOOLS: CalmTool[] = [
  { id: 'balloon', emoji: '🎈', name: 'Balloon breathing', blurb: 'Fill a balloon slowly, then let the air out', color: '#ffd6d6', goodFor: ['mad', 'worried', 'any'] },
  { id: 'flower', emoji: '🌸', name: 'Flower & candle', blurb: 'Smell the flower, blow out the candle', color: '#ffe0f0', goodFor: ['mad', 'worried', 'sad'] },
  { id: 'square', emoji: '🟦', name: 'Square breathing', blurb: 'Follow the dot around the square', color: '#d6e6ff', goodFor: ['worried', 'any'] },
  { id: 'squeeze', emoji: '🍋', name: 'Squeeze & let go', blurb: 'Squeeze lemons, hide like a turtle, go floppy', color: '#fff3b8', goodFor: ['mad', 'worried'] },
  { id: 'move', emoji: '🦘', name: 'Move it out', blurb: 'Jump, push and stomp the big energy out', color: '#d8f5d0', goodFor: ['mad', 'wiggly'] },
  { id: 'senses', emoji: '👀', name: '5 senses hunt', blurb: 'Find things you can see, touch, hear…', color: '#e6dcff', goodFor: ['worried', 'wiggly', 'sad'] },
  { id: 'jar', emoji: '✨', name: 'Glitter jar', blurb: 'Shake it up and watch it settle', color: '#d0f0f5', goodFor: ['mad', 'worried', 'wiggly', 'sad'] },
  { id: 'sounds', emoji: '🌧️', name: 'Calm sounds', blurb: 'Rain, ocean waves or night hum', color: '#dfe7f0', goodFor: ['sad', 'worried', 'any'] },
];

export const toolById = (id?: string) => TOOLS.find((t) => t.id === id);

export function suggestTools(feeling?: string): CalmTool[] {
  const key = feeling === 'mad' || feeling === 'frustrated' ? 'mad' : feeling === 'worried' ? 'worried' : feeling === 'silly' || feeling === 'excited' ? 'wiggly' : feeling === 'sad' ? 'sad' : 'any';
  return TOOLS.filter((t) => t.goodFor.includes(key as any)).slice(0, 3);
}

// ---------------------------------------------------------------- Preferences (per device)

export const pref = {
  get voice() {
    return localStorage.getItem('kidVoice') !== 'off';
  },
  set voice(v: boolean) {
    localStorage.setItem('kidVoice', v ? 'on' : 'off');
  },
  get sound() {
    return localStorage.getItem('kidSound') !== 'off';
  },
  set sound(v: boolean) {
    localStorage.setItem('kidSound', v ? 'on' : 'off');
  },
};

// ---------------------------------------------------------------- Voice (text-to-speech)

let chosen: SpeechSynthesisVoice | null = null;
function pickVoice(): SpeechSynthesisVoice | null {
  if (chosen || typeof speechSynthesis === 'undefined') return chosen;
  const vs = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith('en'));
  const prefer = ['Samantha', 'Google US English', 'Aria', 'Jenny', 'Ava', 'Allison', 'Karen', 'Moira', 'Zira'];
  chosen = prefer.map((p) => vs.find((v) => v.name.includes(p))).find(Boolean) ?? vs.find((v) => v.lang === 'en-US') ?? vs[0] ?? null;
  return chosen;
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => ((chosen = null), pickVoice());

/** Speak slowly and gently. Cancels anything already being said. */
export function say(text: string, opts: { rate?: number; force?: boolean } = {}) {
  if (typeof speechSynthesis === 'undefined' || (!pref.voice && !opts.force)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = opts.rate ?? 0.85;
  u.pitch = 1.05;
  speechSynthesis.speak(u);
}
export function hush() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

// ---------------------------------------------------------------- Sound (Web Audio)

let ctx: AudioContext | null = null;
function ac(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Soft sine tone that glides from f1 to f2: rising for breathing in, falling for breathing out. */
export function glide(f1: number, f2: number, dur: number, vol = 0.07) {
  if (!pref.sound) return;
  const c = ac();
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(f1, t);
  o.frequency.linearRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.5, dur / 3));
  g.gain.setValueAtTime(vol, t + Math.max(0.5, dur - 0.6));
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function note(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle') {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function chime() {
  if (!pref.sound) return;
  const t = ac().currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => note(f, t + i * 0.12, 0.9, 0.08));
}

export function tick(high = false) {
  if (!pref.sound) return;
  note(high ? 880 : 660, ac().currentTime, 0.18, 0.06, 'sine');
}

export function softBell() {
  if (!pref.sound) return;
  const t = ac().currentTime;
  note(392, t, 2.2, 0.06, 'sine');
  note(784, t, 1.6, 0.02, 'sine');
}

export type Ambient = 'rain' | 'ocean' | 'night';

/** Looping generated ambience. Returns a stop() function that fades out. */
export function ambient(kind: Ambient): () => void {
  const c = ac();
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'rain') d[i] = w * 0.5;
    else {
      last = (last + 0.02 * w) / 1.02; // brown noise
      d[i] = last * 3.5;
    }
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = c.createBiquadFilter();
  const out = c.createGain();
  out.gain.value = 0;
  if (kind === 'rain') {
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.4;
  } else if (kind === 'ocean') {
    filter.type = 'lowpass';
    filter.frequency.value = 900;
  } else {
    filter.type = 'lowpass';
    filter.frequency.value = 350;
  }
  src.connect(filter).connect(out).connect(c.destination);
  const level = kind === 'rain' ? 0.18 : kind === 'ocean' ? 0.35 : 0.4;
  out.gain.linearRampToValueAtTime(level, c.currentTime + 2);

  let lfo: OscillatorNode | null = null;
  if (kind === 'ocean') {
    // waves: slowly swell and fade (about one wave every 8 seconds)
    lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 0.12;
    depth.gain.value = 0.25;
    lfo.connect(depth).connect(out.gain);
    lfo.start();
  }
  src.start();
  return () => {
    const t = c.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + 1.5);
    setTimeout(() => {
      src.stop();
      lfo?.stop();
    }, 1600);
  };
}
