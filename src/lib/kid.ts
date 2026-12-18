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
  /** Chosen voice on this device ('' = pick the most natural automatically). */
  get voiceName() {
    return localStorage.getItem('kidVoiceName') ?? '';
  },
  set voiceName(v: string) {
    localStorage.setItem('kidVoiceName', v);
  },
  /** Speaking speed, 0.7–1.1. */
  get rate() {
    const r = Number(localStorage.getItem('kidVoiceRate'));
    return r >= 0.6 && r <= 1.2 ? r : 0.9;
  },
  set rate(v: number) {
    localStorage.setItem('kidVoiceRate', String(v));
  },
};

// ---------------------------------------------------------------- Voice (text-to-speech)
// Uses the voices built into the device. Newer "neural" voices sound close to a real person:
// Edge's "… Online (Natural)" voices, Apple's "(Premium)/(Enhanced)" voices, and Google's voices.
// Old system voices (e.g. Windows "Zira", eSpeak) sound robotic, so they rank last.

const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ|fred|junior|ralph|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;

/** Higher = more natural sounding. */
export function voiceScore(v: SpeechSynthesisVoice): number {
  const n = `${v.name} ${v.voiceURI}`.toLowerCase();
  let s = 0;
  if (/natural|neural/.test(n)) s += 100; // Edge / Windows neural voices
  if (/premium/.test(n)) s += 90; // Apple premium (downloaded)
  if (/enhanced/.test(n)) s += 70; // Apple enhanced (downloaded)
  if (/google/.test(n)) s += 50; // Chrome / Android network voices
  if (/online/.test(n)) s += 20;
  if (/ava|aria|jenny|emma|michelle|ana|zoe|samantha|allison|susan|serena|libby|sonia|natasha|clara/.test(n)) s += 15; // warm voices
  if (/en-us|en_us/.test(v.lang.toLowerCase().replace('_', '-'))) s += 5;
  if (/compact|espeak|zira|david|mark|hazel|george|microsoft (david|mark|zira)( desktop)?$/.test(n)) s -= 40;
  if (NOVELTY.test(v.name)) s -= 200;
  return s;
}
export const isNaturalVoice = (v: SpeechSynthesisVoice) => voiceScore(v) >= 50;

/** English voices on this device, most natural first. */
export function listVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return [];
  return speechSynthesis
    .getVoices()
    .filter((v) => v.lang?.toLowerCase().startsWith('en') && !NOVELTY.test(v.name))
    .sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
}

let chosen: SpeechSynthesisVoice | null = null;
function pickVoice(): SpeechSynthesisVoice | null {
  if (chosen || typeof speechSynthesis === 'undefined') return chosen;
  const vs = listVoices();
  const want = pref.voiceName;
  chosen = (want && vs.find((v) => v.name === want)) || vs[0] || null;
  return chosen;
}
export function resetVoice() {
  chosen = null;
}
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener?.('voiceschanged', () => (chosen = null));
  speechSynthesis.getVoices(); // starts loading on some browsers
}

/**
 * Speak gently. Cancels anything already being said.
 * Text is spoken a sentence at a time: it gives natural pauses, and avoids Chrome cutting off long speech.
 */
export function say(text: string, opts: { rate?: number; force?: boolean } = {}) {
  if (typeof speechSynthesis === 'undefined' || (!pref.voice && !opts.force)) return;
  speechSynthesis.cancel();
  const v = pickVoice();
  const natural = v ? isNaturalVoice(v) : false;
  // Neural voices already sound warm; changing their pitch makes them sound artificial.
  const rate = (opts.rate != null ? opts.rate / 0.85 : 1) * pref.rate;
  const parts = text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text];
  for (const part of parts) {
    const t = part.trim();
    if (!t) continue;
    const u = new SpeechSynthesisUtterance(t);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    u.rate = Math.max(0.5, Math.min(1.3, rate));
    u.pitch = natural ? 1 : 1.08;
    speechSynthesis.speak(u);
  }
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
