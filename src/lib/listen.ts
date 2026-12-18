// Speech-to-text for Kid mode, using the browser's built-in speech recognition.
// Chrome/Edge/Android send the audio to Google/Microsoft to transcribe; Safari on iPad/iPhone uses Apple
// (often on the device). Nothing is recorded or stored by this app except the final text.

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

const Ctor: (new () => Rec) | undefined = typeof window !== 'undefined' ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined;

export const canListen = !!Ctor;

export interface Listening {
  /** Stop listening; onDone fires with the final text. */
  stop(): void;
}

/**
 * Listen until stop() or `maxSec`. Short pauses are fine: recognition restarts itself after each phrase
 * (kids pause a lot), so this works the same on Chrome, Android and Safari.
 */
export function listen(opts: {
  onText: (finalText: string, interim: string) => void;
  onDone: (finalText: string) => void;
  onError: (kind: 'denied' | 'no-mic' | 'network' | 'other') => void;
  maxSec?: number;
}): Listening | null {
  if (!Ctor) return null;
  let finalText = '';
  let active = true;
  let rec: Rec | null = null;
  const limit = setTimeout(() => stop(), (opts.maxSec ?? 90) * 1000);

  const startOne = () => {
    const r = new Ctor();
    rec = r;
    r.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US';
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? '';
        if (res.isFinal) finalText = join(finalText, t);
        else interim += t;
      }
      opts.onText(finalText, interim.trim());
    };
    r.onerror = (e: any) => {
      const err = e?.error;
      if (err === 'no-speech' || err === 'aborted') return; // silence: just keep listening
      active = false;
      opts.onError(err === 'not-allowed' || err === 'service-not-allowed' ? 'denied' : err === 'audio-capture' ? 'no-mic' : err === 'network' ? 'network' : 'other');
    };
    r.onend = () => {
      if (active) {
        try {
          startOne();
          return;
        } catch {
          active = false;
        }
      }
      clearTimeout(limit);
      opts.onDone(tidy(finalText));
    };
    r.start();
  };

  function stop() {
    if (!active) return;
    active = false;
    try {
      rec?.stop();
    } catch {
      /* already stopped */
    }
  }

  try {
    startOne();
  } catch {
    clearTimeout(limit);
    return null;
  }
  return { stop };
}

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ');

/** Capitalise the first letter and end with a full stop. */
export function tidy(t: string): string {
  const s = t.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const c = s[0].toUpperCase() + s.slice(1);
  return /[.!?]$/.test(c) ? c : c + '.';
}
