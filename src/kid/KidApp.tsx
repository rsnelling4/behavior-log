import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays } from '../lib/dates';
import { BODY, chime, FEELINGS, feelingById, hush, pref, REASONS, say, SIZES, suggestTools, toolById, TOOLS, type Feeling } from '../lib/kid';
import { selfStarsToday, starLedger } from '../lib/stars';
import { canListen, listen, tidy, type Listening } from '../lib/listen';
import type { KidData } from '../lib/types';
import { RoutineMenu, RoutineRun } from './Routines';
import { Breathing, GlitterJar, MoveIt, Senses, Sounds, Squeeze } from './tools';

type Screen =
  | { s: 'home' }
  | { s: 'checkin' }
  | { s: 'calm'; feeling?: string; size?: number }
  | { s: 'tool'; tool: string; feeling?: string; size?: number; started: number }
  | { s: 'after'; tool: string; feeling?: string; size?: number; started: number }
  | { s: 'stars' }
  | { s: 'routines' }
  | { s: 'routine'; id: string }
  | { s: 'help' };

const FAR_PAST = new Date(2000, 0, 1).toISOString();

export function KidApp({ onExit }: { onExit: () => void }) {
  const { childName, settings, store, bump } = useApp();
  const [screen, setScreen] = useState<Screen>({ s: 'home' });
  const [celebrate, setCelebrate] = useState<string | null>(null);
  const [voice, setVoice] = useState(pref.voice);
  const [sound, setSound] = useState(pref.sound);
  const [gate, setGate] = useState(false);
  const farFuture = useMemo(() => addDays(new Date(), 2).toISOString(), []);
  const { entries } = useEntries(FAR_PAST, farFuture);
  const ledger = useMemo(() => starLedger(entries ?? []), [entries]);

  useEffect(() => {
    document.body.classList.add('kid-body');
    return () => {
      document.body.classList.remove('kid-body');
      hush();
    };
  }, []);

  /** Save a kid entry; awards a star if allowed and under today's cap. */
  async function saveKid(data: KidData, allowStar: boolean): Promise<boolean> {
    const star = allowStar && selfStarsToday(entries ?? []) < settings.kid.maxSelfStarsPerDay;
    await store.saveEntry({ type: 'kid', occurred_at: new Date().toISOString(), data: { ...data, star } });
    bump();
    return star;
  }

  function showStar(msg: string) {
    chime();
    say(msg);
    setCelebrate(msg);
    setTimeout(() => setCelebrate(null), 3200);
  }

  const home = () => {
    hush();
    setScreen({ s: 'home' });
  };

  return (
    <div className="kid">
      <div className="kid-top">
        {screen.s !== 'home' ? (
          <button className="kbtn small" onClick={home}>
            🏠 Home
          </button>
        ) : (
          <span />
        )}
        <div className="row-c" style={{ margin: 0 }}>
          <button className="kbtn small" onClick={() => setScreen({ s: 'stars' })} aria-label="My stars">
            ⭐ {ledger.balance}
          </button>
          <button
            className="kbtn small icon"
            onClick={() => {
              pref.voice = !voice;
              setVoice(!voice);
              if (voice) hush();
            }}
            aria-label="Voice on or off"
          >
            {voice ? '🗣️' : '🤐'}
          </button>
          <button
            className="kbtn small icon"
            onClick={() => {
              pref.sound = !sound;
              setSound(!sound);
            }}
            aria-label="Sound on or off"
          >
            {sound ? '🔊' : '🔇'}
          </button>
          <ParentLock onUnlock={() => setGate(true)} />
        </div>
      </div>

      {screen.s === 'home' && <KidHome name={childName} balance={ledger.balance} go={setScreen} />}

      {screen.s === 'checkin' && (
        <CheckIn
          onFinish={async (d, upset) => {
            const star = await saveKid({ kind: 'checkin', ...d }, settings.kid.starsForCheckin);
            if (star) showStar('Thanks for telling me how you feel! You earned a star!');
            if (upset) setScreen({ s: 'calm', feeling: d.feeling, size: d.size });
            else setTimeout(home, star ? 3300 : 1500);
          }}
        />
      )}

      {screen.s === 'calm' && <CalmMenu feeling={screen.feeling} onPick={(tool) => setScreen({ s: 'tool', tool, feeling: screen.feeling, size: screen.size, started: Date.now() })} onHelp={() => setScreen({ s: 'help' })} />}

      {screen.s === 'tool' && (
        <div className="kid-panel">
          <h2 className="kid-h">
            {toolById(screen.tool)?.emoji} {toolById(screen.tool)?.name}
          </h2>
          <RunTool id={screen.tool} onDone={() => setScreen({ ...screen, s: 'after' })} />
          <button className="kbtn small ghost" onClick={() => setScreen({ ...screen, s: 'after' })}>
            Stop
          </button>
        </div>
      )}

      {screen.s === 'after' && (
        <AfterCheck
          onAnswer={async (after) => {
            const star = await saveKid(
              { kind: 'calm', tool: screen.tool, feeling: screen.feeling, size: screen.size, after, durationSec: Math.round((Date.now() - screen.started) / 1000) },
              settings.kid.starsForCalm,
            );
            if (after === 'better' || after === 'little') {
              if (star) showStar('You calmed your body. That’s a superpower! You earned a star!');
              else say('You calmed your body. That’s a superpower!');
              setTimeout(home, 3300);
            } else {
              if (star) showStar('You tried a calm tool. Trying is brave! You earned a star.');
              setScreen({ s: 'calm', feeling: screen.feeling, size: screen.size });
              setTimeout(() => say('That’s okay. Big feelings take time. Try another tool, or find a grown-up for a hug.'), star ? 3300 : 300);
            }
          }}
        />
      )}

      {screen.s === 'stars' && <Stars ledger={ledger} />}

      {screen.s === 'routines' && <RoutineMenu onPick={(id) => setScreen({ s: 'routine', id })} />}
      {screen.s === 'routine' && (
        <RoutineRun
          key={screen.id}
          id={screen.id}
          entries={entries ?? []}
          onDone={(msg) => {
            if (msg) showStar(msg);
            setTimeout(home, 3300);
          }}
        />
      )}

      {screen.s === 'help' && (
        <div className="kid-panel center-text">
          <div className="big-emoji">🤗</div>
          <h2 className="kid-h">Go find Mom or Dad</h2>
          <p className="kid-p">Show them this screen. It says:</p>
          <div className="help-card">“I need help calming down.”</div>
          <SpeakOnMount text="Go find Mom or Dad and show them this screen. It's okay to ask for help." />
        </div>
      )}

      {celebrate && (
        <div className="celebrate" onClick={() => setCelebrate(null)}>
          <div className="star-pop">⭐</div>
          <div className="celebrate-text">{celebrate}</div>
        </div>
      )}

      {gate && (
        <ParentGate
          onCancel={() => setGate(false)}
          onOk={() => {
            setGate(false);
            onExit();
          }}
        />
      )}
    </div>
  );
}

function SpeakOnMount({ text }: { text: string }) {
  useEffect(() => {
    const t = setTimeout(() => say(text), 300);
    return () => clearTimeout(t);
  }, [text]);
  return null;
}

function KidHome({ name, balance, go }: { name: string; balance: number; go: (s: Screen) => void }) {
  return (
    <div className="kid-panel">
      <SpeakOnMount text={`Hi ${name}! What do you want to do?`} />
      <h1 className="kid-hello">Hi {name}! 👋</h1>
      <div className="kid-tiles">
        <button className="ktile" style={{ background: '#ffe08a' }} onClick={() => go({ s: 'checkin' })}>
          <span className="e">💭</span>
          How do I feel?
        </button>
        <button className="ktile" style={{ background: '#b8e6c4' }} onClick={() => go({ s: 'calm' })}>
          <span className="e">🧘</span>
          Calm corner
        </button>
        <button className="ktile" style={{ background: '#ffd6e7' }} onClick={() => go({ s: 'routines' })}>
          <span className="e">✅</span>
          My routines
        </button>
        <button className="ktile" style={{ background: '#d6e6ff' }} onClick={() => go({ s: 'stars' })}>
          <span className="e">⭐</span>
          My stars ({balance})
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Feelings check-in

function CheckIn({ onFinish }: { onFinish: (d: Omit<KidData, 'kind'>, upset: boolean) => void }) {
  const { settings } = useApp();
  const askToSpeak = canListen && settings.kid.askToSpeak !== false;
  const [step, setStep] = useState<'feel' | 'size' | 'why' | 'body' | 'speak'>('feel');
  const [f, setF] = useState<Feeling | null>(null);
  const [size, setSize] = useState<number>();
  const [reasons, setReasons] = useState<string[]>([]);
  const [body, setBody] = useState<string[]>([]);
  const finish = (words?: string) => onFinish({ feeling: f!.id, size, reasons, body, ...(words ? { words } : {}) }, f!.upset || (size ?? 0) >= 4);
  /** Last step: offer the microphone if this device can listen, otherwise save straight away. */
  const end = () => (askToSpeak ? setStep('speak') : finish());

  if (step === 'feel')
    return (
      <div className="kid-panel">
        <SpeakOnMount text="How are you feeling right now?" />
        <h2 className="kid-h">How are you feeling right now?</h2>
        <div className="feel-grid">
          {FEELINGS.map((x) => (
            <button
              key={x.id}
              className="feel"
              style={{ background: x.color }}
              onClick={() => {
                setF(x);
                say(x.label);
                setTimeout(() => setStep('size'), 500);
              }}
            >
              <span className="e">{x.emoji}</span>
              {x.label}
            </button>
          ))}
        </div>
      </div>
    );

  if (step === 'size')
    return (
      <div className="kid-panel">
        <SpeakOnMount text={`How big is your ${f!.label.split(' ')[0].toLowerCase()} feeling?`} />
        <h2 className="kid-h">
          How big is your {f!.emoji} {f!.label.toLowerCase()} feeling?
        </h2>
        <div className="sizes">
          {SIZES.map((s) => (
            <button
              key={s.n}
              className={`size s${s.n}`}
              style={{ height: 70 + s.n * 34 }}
              onClick={() => {
                setSize(s.n);
                say(s.label);
                setTimeout(() => (f!.upset || s.n >= 4 ? setStep('why') : end()), 500);
              }}
            >
              <span className="e">{s.emoji}</span>
              {s.label}
            </button>
          ))}
        </div>
      </div>
    );

  if (step === 'speak') return <SpeakFeelings feeling={f!} onDone={finish} />;

  if (step === 'why')
    return (
      <div className="kid-panel">
        <SpeakOnMount text="What happened? Tap all that fit." />
        <h2 className="kid-h">What happened?</h2>
        <div className="pick-grid">
          {REASONS.map((r) => (
            <button
              key={r.id}
              className={`pick ${reasons.includes(r.id) ? 'on' : ''}`}
              onClick={() => {
                say(r.id);
                setReasons(reasons.includes(r.id) ? reasons.filter((x) => x !== r.id) : [...reasons, r.id]);
              }}
            >
              <span className="e">{r.emoji}</span>
              {r.id}
            </button>
          ))}
        </div>
        <button className="kbtn go" onClick={() => setStep('body')}>
          Next ›
        </button>
      </div>
    );

  return (
    <div className="kid-panel">
      <SpeakOnMount text="Where do you feel it in your body?" />
      <h2 className="kid-h">Where do you feel it in your body?</h2>
      <div className="pick-grid">
        {BODY.map((r) => (
          <button
            key={r.id}
            className={`pick ${body.includes(r.id) ? 'on' : ''}`}
            onClick={() => {
              say(r.id);
              setBody(body.includes(r.id) ? body.filter((x) => x !== r.id) : [...body, r.id]);
            }}
          >
            <span className="e">{r.emoji}</span>
            {r.id}
          </button>
        ))}
      </div>
      <button className="kbtn go" onClick={end}>
        {askToSpeak ? 'Next ›' : 'Done ✓'}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Speak your feelings (speech-to-text)

function SpeakFeelings({ feeling, onDone }: { feeling: Feeling; onDone: (words?: string) => void }) {
  const [phase, setPhase] = useState<'ask' | 'listening' | 'heard' | 'typing'>('ask');
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [problem, setProblem] = useState('');
  const lis = useRef<Listening | null>(null);

  useEffect(() => () => lis.current?.stop(), []);

  const start = () => {
    hush();
    setProblem('');
    setText('');
    setInterim('');
    setPhase('listening');
    // a short pause so the read-aloud voice isn't picked up by the microphone
    setTimeout(() => {
      lis.current = listen({
        onText: (fin, int) => {
          setText(fin);
          setInterim(int);
        },
        onDone: (fin) => {
          lis.current = null;
          setInterim('');
          setText(fin);
          setPhase(fin ? 'heard' : 'ask');
          if (!fin) setProblem((p) => p || 'I didn’t hear anything. Tap the microphone and try again!');
        },
        onError: (kind) =>
          setProblem(
            kind === 'denied'
              ? 'The microphone is turned off. Ask a grown-up to allow the microphone for this app.'
              : kind === 'no-mic'
                ? 'I can’t find a microphone on this device.'
                : kind === 'network'
                  ? 'I can’t listen right now (no internet). You can type it instead!'
                  : 'Something went wrong. Try again!',
          ),
      });
      if (!lis.current) {
        setPhase('ask');
        setProblem('Listening isn’t working on this device. You can type it instead!');
      }
    }, 250);
  };
  const stop = () => lis.current?.stop();

  return (
    <div className="kid-panel">
      <SpeakOnMount text="Would you like to speak your feelings? Tap the microphone and tell me about it." />
      <h2 className="kid-h">Would you like to speak your feelings?</h2>
      <p className="kid-p">
        {phase === 'listening' ? 'I’m listening… tap again when you’re done.' : phase === 'heard' ? 'Here’s what I heard:' : `Tell me about your ${feeling.emoji} feeling, or what happened.`}
      </p>

      {phase === 'typing' ? (
        <textarea className="said-edit" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type here…" autoFocus />
      ) : (
        <>
          {phase !== 'heard' && (
            <button className={`mic ${phase === 'listening' ? 'on' : ''}`} onClick={phase === 'listening' ? stop : start} aria-label={phase === 'listening' ? 'Stop listening' : 'Start talking'}>
              {phase === 'listening' ? '⏹️' : '🎙️'}
            </button>
          )}
          {phase !== 'ask' && (
            <div className={`said ${!text && !interim ? 'empty' : ''}`}>
              {text || interim ? (
                <>
                  {text} <span className="interim">{interim}</span>
                </>
              ) : (
                'Start talking…'
              )}
            </div>
          )}
          {phase === 'ask' && <div className="mic-label">Tap to talk</div>}
        </>
      )}

      {problem && <p className="kid-p" style={{ color: '#c0352b' }}>{problem}</p>}

      <div className="row-c">
        {phase === 'heard' && (
          <>
            <button className="kbtn" onClick={() => say(text, { force: true })}>
              🔊 Hear it
            </button>
            <button className="kbtn" onClick={start}>
              🔄 Say it again
            </button>
            <button className="kbtn go" onClick={() => onDone(tidy(text))}>
              Save ✓
            </button>
          </>
        )}
        {phase === 'typing' && (
          <button className="kbtn go" onClick={() => onDone(tidy(text) || undefined)}>
            Save ✓
          </button>
        )}
        {(phase === 'ask' || phase === 'typing') && (
          <button className="kbtn ghost" onClick={() => onDone()}>
            No thanks ›
          </button>
        )}
      </div>
      {phase === 'ask' && (
        <button className="kbtn small ghost" onClick={() => setPhase('typing')}>
          ⌨️ Type instead
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Calm corner

function CalmMenu({ feeling, onPick, onHelp }: { feeling?: string; onPick: (id: string) => void; onHelp: () => void }) {
  const suggested = feeling ? suggestTools(feeling) : [];
  const f = feelingById(feeling);
  return (
    <div className="kid-panel">
      <SpeakOnMount text={f ? `Let's help your ${f.label.split(' ')[0].toLowerCase()} feeling get smaller. Pick a calm tool.` : 'Pick a calm tool.'} />
      <h2 className="kid-h">{f ? `Let’s help that ${f.emoji} feeling get smaller` : 'Calm corner'}</h2>
      {suggested.length > 0 && <p className="kid-p">Good ones to try:</p>}
      <div className="tool-grid">
        {[...suggested, ...TOOLS.filter((t) => !suggested.includes(t))].map((t, i) => (
          <button key={t.id} className={`ttile ${i < suggested.length ? 'suggest' : ''}`} style={{ background: t.color }} onClick={() => onPick(t.id)}>
            <span className="e">{t.emoji}</span>
            <b>{t.name}</b>
            <small>{t.blurb}</small>
          </button>
        ))}
      </div>
      <button className="kbtn help" onClick={onHelp}>
        🤗 I need a grown-up
      </button>
    </div>
  );
}

function RunTool({ id, onDone }: { id: string; onDone: () => void }) {
  switch (id) {
    case 'balloon':
    case 'flower':
    case 'square':
      return <Breathing kind={id} onDone={onDone} />;
    case 'squeeze':
      return <Squeeze onDone={onDone} />;
    case 'move':
      return <MoveIt onDone={onDone} />;
    case 'senses':
      return <Senses onDone={onDone} />;
    case 'jar':
      return <GlitterJar onDone={onDone} />;
    case 'sounds':
      return <Sounds onDone={onDone} />;
  }
  return null;
}

function AfterCheck({ onAnswer }: { onAnswer: (a: NonNullable<KidData['after']>) => void }) {
  const opts: [NonNullable<KidData['after']>, string, string][] = [
    ['better', '😊', 'Better'],
    ['little', '🙂', 'A little better'],
    ['same', '😐', 'The same'],
    ['worse', '😣', 'Worse'],
  ];
  return (
    <div className="kid-panel">
      <SpeakOnMount text="How do you feel now?" />
      <h2 className="kid-h">How do you feel now?</h2>
      <div className="feel-grid four">
        {opts.map(([id, e, l]) => (
          <button key={id} className="feel" style={{ background: id === 'better' ? '#b8e6c4' : id === 'little' ? '#dff3d0' : id === 'same' ? '#eee' : '#ffd0c8' }} onClick={() => onAnswer(id)}>
            <span className="e">{e}</span>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Stars

function Stars({ ledger }: { ledger: ReturnType<typeof starLedger> }) {
  const { settings } = useApp();
  const rewards = [...settings.rewards].sort((a, b) => a.cost - b.cost);
  const next = rewards.find((r) => r.cost > ledger.balance);
  return (
    <div className="kid-panel">
      <SpeakOnMount text={`You have ${ledger.balance} star${ledger.balance === 1 ? '' : 's'}!${next ? ` ${next.cost - ledger.balance} more for ${next.name}.` : ''}`} />
      <h2 className="kid-h">You have {ledger.balance} ⭐</h2>
      <div className="star-jar">
        {Array.from({ length: Math.min(ledger.balance, 40) }, (_, i) => (
          <span key={i} style={{ animationDelay: `${i * 30}ms` }}>
            ⭐
          </span>
        ))}
        {ledger.balance === 0 && <span className="kid-p">Earn stars by checking in, using calm tools, and being awesome!</span>}
      </div>
      <h3 className="kid-h3">Rewards</h3>
      <div className="rewards">
        {rewards.map((r) => {
          const pct = Math.min(100, (ledger.balance / r.cost) * 100);
          return (
            <div key={r.name} className={`reward ${ledger.balance >= r.cost ? 'ready' : ''}`}>
              <span className="e">{r.emoji}</span>
              <div style={{ flex: 1 }}>
                <b>{r.name}</b>
                <div className="bar">
                  <i style={{ width: `${pct}%` }} />
                </div>
              </div>
              <span className="cost">{ledger.balance >= r.cost ? 'Ask a grown-up!' : `${r.cost} ⭐`}</span>
            </div>
          );
        })}
      </div>
      <h3 className="kid-h3">Recent stars</h3>
      <ul className="recent">
        {ledger.items.slice(0, 6).map((i) => (
          <li key={i.id + i.when}>
            {i.amount > 0 ? '⭐'.repeat(Math.min(i.amount, 5)) : '🎁'} {i.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- Parent lock

function ParentLock({ onUnlock }: { onUnlock: () => void }) {
  return (
    <button
      type="button"
      className="kbtn small icon lock"
      onClick={onUnlock}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Grown-ups: tap to exit Kid mode"
      title="Grown-ups: tap to exit"
    >
      🔒
    </button>
  );
}

function ParentGate({ onOk, onCancel }: { onOk: () => void; onCancel: () => void }) {
  const [q] = useState(() => {
    const a = 12 + Math.floor(Math.random() * 18);
    const b = 3 + Math.floor(Math.random() * 7);
    return { a, b };
  });
  const [v, setV] = useState('');
  const [bad, setBad] = useState(false);
  return (
    <div className="celebrate" style={{ background: 'rgba(20,24,32,.85)' }}>
      <form
        className="gate"
        onSubmit={(e) => {
          e.preventDefault();
          if (Number(v) === q.a * q.b) onOk();
          else setBad(true);
        }}
      >
        <h3>Grown-ups only</h3>
        <p>
          What is {q.a} × {q.b}?
        </p>
        <input type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={v} onChange={(e) => { setV(e.target.value.replace(/\D/g, '')); setBad(false); }} autoFocus />
        {bad && <p style={{ color: '#c0352b' }}>Not quite.</p>}
        <div className="row-c">
          <button type="button" className="kbtn small" onClick={onCancel}>
            Cancel
          </button>
          <button className="kbtn small go">Exit kid mode</button>
        </div>
      </form>
    </div>
  );
}
