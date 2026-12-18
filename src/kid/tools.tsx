import { useEffect, useRef, useState } from 'react';
import { ambient, glide, hush, say, softBell, tick, type Ambient } from '../lib/kid';

export interface ToolProps {
  onDone: () => void;
}

// ---------------------------------------------------------------- Breathing (balloon, flower & candle, square)

type Phase = 'in' | 'hold' | 'out' | 'hold2';
const PATTERNS: Record<'balloon' | 'flower' | 'square', [Phase, number][]> = {
  // longer out-breath than in-breath (about 4 in, 6 out) is the pattern children's hospitals teach for calming
  balloon: [['in', 4], ['hold', 2], ['out', 6]],
  flower: [['in', 4], ['out', 6]],
  square: [['in', 4], ['hold', 4], ['out', 4], ['hold2', 4]],
};

const WORDS: Record<string, Record<Phase, string>> = {
  balloon: { in: 'Breathe in slowly… fill up the balloon', hold: 'Hold it…', out: 'Let the air out slowly…', hold2: '' },
  flower: { in: 'Smell the flower…', hold: '', out: 'Blow out the candle… slowly…', hold2: '' },
  square: { in: 'Breathe in', hold: 'Hold', out: 'Breathe out', hold2: 'Hold' },
};
const SPOKEN: Record<string, Record<Phase, string>> = {
  balloon: { in: 'Breathe in', hold: 'Hold', out: 'Let it out slowly', hold2: '' },
  flower: { in: 'Smell the flower', hold: '', out: 'Blow out the candle', hold2: '' },
  square: { in: 'Breathe in', hold: 'Hold', out: 'Breathe out', hold2: 'Hold' },
};

export function Breathing({ kind, cycles = 5, onDone, autoStart = false }: ToolProps & { kind: 'balloon' | 'flower' | 'square'; cycles?: number; autoStart?: boolean }) {
  const [running, setRunning] = useState(autoStart);
  const [cycle, setCycle] = useState(0);
  const [pi, setPi] = useState(0);
  const [count, setCount] = useState(0);
  const pattern = PATTERNS[kind];
  const [phase, secs] = pattern[pi];

  useEffect(() => {
    if (!running) return;
    say(SPOKEN[kind][phase], { rate: 0.8 });
    if (phase === 'in') glide(196, 330, secs);
    if (phase === 'out') glide(330, 196, secs);
    setCount(1);
    const iv = setInterval(() => setCount((c) => c + 1), 1000);
    const to = setTimeout(() => {
      clearInterval(iv);
      if (pi + 1 < pattern.length) setPi(pi + 1);
      else if (cycle + 1 < cycles) {
        setPi(0);
        setCycle(cycle + 1);
      } else {
        setRunning(false);
        softBell();
        onDone();
      }
    }, secs * 1000);
    return () => {
      clearInterval(iv);
      clearTimeout(to);
    };
  }, [running, pi, cycle]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => hush(), []);

  const big = running && (phase === 'in' || phase === 'hold');
  const style = { transition: `transform ${secs}s ease-in-out` };

  return (
    <div className="tool">
      <div className="breath-stage">
        {kind === 'balloon' && (
          <div className="balloon-wrap">
            <div className="balloon" style={{ ...style, transform: `scale(${big ? 1 : 0.45})` }} />
            <div className="balloon-string" />
          </div>
        )}
        {kind === 'flower' && (
          <div className="flower-stage" style={{ ...style, transform: `scale(${running ? (phase === 'in' ? 1.15 : 0.9) : 1})` }}>
            {!running || phase === 'in' ? '🌸' : '🕯️'}
          </div>
        )}
        {kind === 'square' && <SquareDot running={running} pi={pi} secs={secs} />}
      </div>
      {running ? (
        <>
          <div className="breath-word">{WORDS[kind][phase]}</div>
          <div className="breath-count">{Math.min(count, secs)}</div>
          <div className="dots">
            {Array.from({ length: cycles }, (_, i) => (
              <span key={i} className={i < cycle ? 'done' : i === cycle ? 'now' : ''} />
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="breath-word">Sit comfy. Put one hand on your tummy.</div>
          <button
            className="kbtn go"
            onClick={() => {
              setCycle(0);
              setPi(0);
              setRunning(true);
            }}
          >
            ▶ Start
          </button>
        </>
      )}
    </div>
  );
}

function SquareDot({ running, pi, secs }: { running: boolean; pi: number; secs: number }) {
  // corners: bottom-left -> top-left (in) -> top-right (hold) -> bottom-right (out) -> bottom-left (hold)
  const pos = [
    [0, 100],
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  const target = running ? pos[(pi + 1) % 4] : pos[0];
  const labels = ['in', 'hold', 'out', 'hold'];
  return (
    <div className="square">
      <span className="sq-l sq-left">{labels[0]}</span>
      <span className="sq-l sq-top">{labels[1]}</span>
      <span className="sq-l sq-right">{labels[2]}</span>
      <span className="sq-l sq-bottom">{labels[3]}</span>
      <div className="sq-dot" style={{ left: `${target[0]}%`, top: `${target[1]}%`, transition: running ? `left ${secs}s linear, top ${secs}s linear` : 'none' }} />
    </div>
  );
}

// ---------------------------------------------------------------- Squeeze & let go (kid muscle relaxation)

const SQUEEZE = [
  { emoji: '🍋', tense: 'Pretend you have a lemon in each hand. Squeeze them hard to make lemonade!', relax: 'Drop the lemons. Let your hands go soft and floppy.' },
  { emoji: '🐱', tense: 'Stretch your arms up high, like a lazy cat waking up.', relax: 'Let your arms flop down by your sides.' },
  { emoji: '🐢', tense: 'Be a turtle! Pull your shoulders up to hide your head in your shell.', relax: 'The sun came out. Pop out of your shell and let your shoulders drop.' },
  { emoji: '🐭', tense: 'Scrunch up your face like a mouse sniffing cheese.', relax: 'Let your face go smooth and soft.' },
  { emoji: '🐘', tense: 'An elephant is walking by! Make your tummy hard as a rock.', relax: 'It walked away. Let your tummy relax.' },
  { emoji: '🦶', tense: 'Push your toes down into squishy mud. Squish, squish!', relax: 'Step out of the mud and let your feet rest.' },
  { emoji: '🤖', tense: 'Now make your whole body stiff like a robot!', relax: 'Now go floppy like cooked spaghetti. Ahhh.' },
];

export function Squeeze({ onDone }: ToolProps) {
  const [i, setI] = useState(-1);
  const [phase, setPhase] = useState<'tense' | 'relax'>('tense');
  useEffect(() => {
    if (i < 0) return;
    if (i >= SQUEEZE.length) {
      softBell();
      say('Great job. Notice how calm and heavy your body feels.');
      const t = setTimeout(onDone, 3500);
      return () => clearTimeout(t);
    }
    const s = SQUEEZE[i];
    setPhase('tense');
    say(s.tense);
    const t1 = setTimeout(() => {
      setPhase('relax');
      glide(330, 220, 3);
      say(s.relax);
    }, 7000);
    const t2 = setTimeout(() => setI(i + 1), 14000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => hush(), []);

  if (i < 0)
    return (
      <div className="tool">
        <div className="big-emoji">🍋🐢🍝</div>
        <div className="breath-word">We’ll squeeze parts of your body tight… then let them go soft.</div>
        <button className="kbtn go" onClick={() => setI(0)}>
          ▶ Start
        </button>
      </div>
    );
  if (i >= SQUEEZE.length)
    return (
      <div className="tool">
        <div className="big-emoji">🍝</div>
        <div className="breath-word">Nice and floppy!</div>
      </div>
    );
  const s = SQUEEZE[i];
  return (
    <div className="tool">
      <div className={`big-emoji ${phase === 'tense' ? 'shake' : 'soft'}`}>{s.emoji}</div>
      <div className="phase-tag">{phase === 'tense' ? 'SQUEEZE!' : 'let go…'}</div>
      <div className="breath-word">{phase === 'tense' ? s.tense : s.relax}</div>
      <div className="dots">
        {SQUEEZE.map((_, k) => (
          <span key={k} className={k < i ? 'done' : k === i ? 'now' : ''} />
        ))}
      </div>
      <button className="kbtn small" onClick={() => setI(i + 1)}>
        Next ›
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Move it out (big energy → movement → slow breaths)

const MOVES = [
  { emoji: '🦘', name: 'Jumping jacks', say: 'Let’s do 10 jumping jacks!', count: 10, pace: 1.2 },
  { emoji: '🧱', name: 'Wall push-ups', say: 'Find a wall. Push it hard, like you’re trying to move it! 10 times.', count: 10, pace: 1.6 },
  { emoji: '🐸', name: 'Frog jumps', say: 'Squat down low and jump like a frog. 5 big jumps!', count: 5, pace: 2 },
  { emoji: '🙏', name: 'Hand press', say: 'Press your hands together as hard as you can. Hold it… 8 seconds.', count: 8, pace: 1 },
  { emoji: '🐘', name: 'Elephant stomps', say: 'Stomp slowly like a heavy elephant. 10 stomps.', count: 10, pace: 1.4 },
];

export function MoveIt({ onDone }: ToolProps) {
  const [i, setI] = useState(-1);
  const [n, setN] = useState(0);
  const [breathing, setBreathing] = useState(false);
  useEffect(() => {
    if (i < 0 || i >= MOVES.length) return;
    const m = MOVES[i];
    setN(0);
    say(m.say);
    let k = 0;
    let iv: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      iv = setInterval(() => {
        k++;
        setN(k);
        tick(k === m.count);
        if (k >= m.count) {
          clearInterval(iv);
          setTimeout(() => setI((x) => x + 1), 1500);
        }
      }, m.pace * 1000);
    }, 3500);
    return () => {
      clearTimeout(start);
      clearInterval(iv);
    };
  }, [i]);
  useEffect(() => {
    if (i === MOVES.length) {
      say('Awesome! Now let’s slow down with 3 big balloon breaths.');
      const t = setTimeout(() => setBreathing(true), 3500);
      return () => clearTimeout(t);
    }
  }, [i]);
  useEffect(() => () => hush(), []);

  if (breathing) return <Breathing kind="balloon" cycles={3} onDone={onDone} autoStart />;
  if (i < 0)
    return (
      <div className="tool">
        <div className="big-emoji">🦘🧱🐸</div>
        <div className="breath-word">Got big energy? Let’s move it out of your body!</div>
        <button className="kbtn go" onClick={() => setI(0)}>
          ▶ Start
        </button>
      </div>
    );
  if (i >= MOVES.length)
    return (
      <div className="tool">
        <div className="big-emoji">🎈</div>
        <div className="breath-word">Now slow down…</div>
      </div>
    );
  const m = MOVES[i];
  return (
    <div className="tool">
      <div className="big-emoji bounce">{m.emoji}</div>
      <div className="breath-word">{m.name}</div>
      <div className="breath-count">
        {n}
        <small> / {m.count}</small>
      </div>
      <button className="kbtn small" onClick={() => setI(i + 1)}>
        Next ›
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- 5 senses hunt (grounding)

const SENSES = [
  { n: 5, emoji: '👀', text: 'things you can SEE', speak: 'Look around. Find 5 things you can see. Tap a circle for each one.' },
  { n: 4, emoji: '✋', text: 'things you can TOUCH', speak: 'Find 4 things you can touch. How do they feel?' },
  { n: 3, emoji: '👂', text: 'things you can HEAR', speak: 'Be very quiet. Find 3 things you can hear.' },
  { n: 2, emoji: '👃', text: 'things you can SMELL', speak: 'Find 2 things you can smell.' },
  { n: 1, emoji: '👅', text: 'thing you can TASTE', speak: 'And 1 thing you can taste.' },
];

export function Senses({ onDone }: ToolProps) {
  const [i, setI] = useState(0);
  const [found, setFound] = useState(0);
  useEffect(() => {
    if (i < SENSES.length) say(SENSES[i].speak);
    else {
      softBell();
      say('You did it! You brought your brain back to right here, right now.');
      const t = setTimeout(onDone, 3500);
      return () => clearTimeout(t);
    }
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => hush(), []);
  if (i >= SENSES.length)
    return (
      <div className="tool">
        <div className="big-emoji">🌟</div>
        <div className="breath-word">Right here, right now.</div>
      </div>
    );
  const s = SENSES[i];
  return (
    <div className="tool">
      <div className="big-emoji">{s.emoji}</div>
      <div className="breath-word">
        Find <b>{s.n}</b> {s.text}
      </div>
      <div className="found">
        {Array.from({ length: s.n }, (_, k) => (
          <button
            key={k}
            className={k < found ? 'on' : ''}
            onClick={() => {
              if (k !== found) return;
              tick(found + 1 === s.n);
              if (found + 1 === s.n) {
                setTimeout(() => {
                  setFound(0);
                  setI(i + 1);
                }, 700);
              }
              setFound(found + 1);
            }}
          >
            {k < found ? '✓' : k + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Glitter jar

export function GlitterJar({ onDone }: ToolProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shakeRef = useRef<() => void>(() => {});
  const [settled, setSettled] = useState(false);
  const [shaken, setShaken] = useState(0);

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext('2d')!;
    const W = (cv.width = 300 * devicePixelRatio);
    const H = (cv.height = 420 * devicePixelRatio);
    const colors = ['#ff7eb6', '#ffd166', '#7ee0ff', '#b69cff', '#9ef0a5', '#ffffff'];
    const ps = Array.from({ length: 260 }, () => ({
      x: Math.random() * W,
      y: H - Math.random() * 40 * devicePixelRatio,
      vx: 0,
      vy: 0,
      r: (1.5 + Math.random() * 3) * devicePixelRatio,
      c: colors[Math.floor(Math.random() * colors.length)],
      a: Math.random() * Math.PI,
    }));
    shakeRef.current = () => {
      for (const p of ps) {
        p.vx = (Math.random() - 0.5) * 14 * devicePixelRatio;
        p.vy = -(4 + Math.random() * 14) * devicePixelRatio;
      }
    };
    let raf = 0;
    let still = 0;
    const loop = () => {
      g.clearRect(0, 0, W, H);
      let moving = 0;
      for (const p of ps) {
        p.vy += 0.012 * devicePixelRatio; // slow sinking
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx + Math.sin((p.a += 0.02)) * 0.15 * devicePixelRatio;
        p.y += p.vy;
        if (p.x < p.r) (p.x = p.r), (p.vx *= -0.6);
        if (p.x > W - p.r) (p.x = W - p.r), (p.vx *= -0.6);
        if (p.y < p.r) (p.y = p.r), (p.vy *= -0.4);
        if (p.y > H - p.r) (p.y = H - p.r), (p.vy = 0), (p.vx *= 0.8);
        if (Math.abs(p.vy) > 0.05 || Math.abs(p.vx) > 0.05) moving++;
        g.globalAlpha = 0.85;
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      still = moving < 8 ? still + 1 : 0;
      setSettled(still > 30);
      raf = requestAnimationFrame(loop);
    };
    loop();
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (a && Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0) > 30) shakeRef.current();
    };
    window.addEventListener('devicemotion', onMotion);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('devicemotion', onMotion);
    };
  }, []);

  useEffect(() => {
    if (shaken === 1) say('Watch the glitter swirl… Your feelings are swirling too. Breathe slowly and watch it settle.');
  }, [shaken]);
  useEffect(() => {
    if (settled && shaken >= 1) say('All settled. Just like your feelings can.');
  }, [settled, shaken]);
  useEffect(() => () => hush(), []);

  return (
    <div className="tool">
      <div className="breath-word">{shaken ? (settled ? 'All settled. ✨' : 'Breathe slowly… watch it settle…') : 'Tap the jar to shake it!'}</div>
      <canvas
        ref={ref}
        className="jar"
        onClick={() => {
          shakeRef.current();
          setShaken((s) => s + 1);
          glide(500, 300, 1.2, 0.04);
        }}
      />
      {shaken > 0 && settled && (
        <button className="kbtn go" onClick={onDone}>
          I’m done
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Calm sounds

export function Sounds({ onDone }: ToolProps) {
  const [kind, setKind] = useState<Ambient | null>(null);
  const [mins, setMins] = useState(3);
  const [left, setLeft] = useState(0);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!kind) return;
    stopRef.current = ambient(kind);
    setLeft(mins * 60);
    const iv = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => {
      clearInterval(iv);
      stopRef.current?.();
    };
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (kind && left <= 0) {
      setKind(null);
      softBell();
      onDone();
    }
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!kind)
    return (
      <div className="tool">
        <div className="breath-word">Pick a calm sound</div>
        <div className="sound-pick">
          {(
            [
              ['rain', '🌧️', 'Rain'],
              ['ocean', '🌊', 'Ocean waves'],
              ['night', '🌙', 'Night hum'],
            ] as const
          ).map(([k, e, l]) => (
            <button key={k} className="kbtn tile" onClick={() => setKind(k)}>
              <span className="e">{e}</span>
              {l}
            </button>
          ))}
        </div>
        <div className="row-c">
          {[2, 3, 5].map((m) => (
            <button key={m} className={`kbtn small ${mins === m ? 'sel' : ''}`} onClick={() => setMins(m)}>
              {m} min
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <div className="tool">
      <div className="pulse-wrap">
        <div className="pulse">{kind === 'rain' ? '🌧️' : kind === 'ocean' ? '🌊' : '🌙'}</div>
      </div>
      <div className="breath-word">Breathe with the circle: in as it grows, out as it shrinks.</div>
      <div className="breath-count">
        {Math.floor(Math.max(0, left) / 60)}:{String(Math.max(0, left) % 60).padStart(2, '0')}
      </div>
      <button
        className="kbtn small"
        onClick={() => {
          setKind(null);
          onDone();
        }}
      >
        I’m done
      </button>
    </div>
  );
}
