import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Ctx, type AppCtx, type FormRequest } from './lib/context';
import { DEFAULT_SETTINGS, type Settings } from './lib/types';
import type { Store } from './store/store';
import { createLocalStore } from './store/local';
import { cloudConfigError, cloudConfigured, createCloudStore, createFamily, joinFamily, myFamilyId, supabase } from './store/cloud';
import { TooltipHost } from './components/ui';
import { EntryForm } from './views/Forms';
import { Home } from './views/Home';
import { History } from './views/History';
import { Insights } from './views/Insights';
import { Brain } from './views/Brain';
import { Learn } from './views/Learn';
import { Report } from './views/Report';
import { SettingsView } from './views/SettingsView';
import { Rewards } from './views/Rewards';
import { Nutrition } from './views/Nutrition';
import { Gut } from './views/Gut';
import { Health } from './views/Health';
import { Coach } from './views/Coach';
import { Experiments } from './views/Experiments';
import { KidApp } from './kid/KidApp';

type View = 'log' | 'history' | 'insights' | 'brain' | 'more' | 'learn' | 'report' | 'settings' | 'rewards' | 'nutrition' | 'gut' | 'health' | 'coach' | 'experiments';
const VIEWS: View[] = ['log', 'history', 'insights', 'brain', 'more', 'learn', 'report', 'settings', 'rewards', 'nutrition', 'gut', 'health', 'coach', 'experiments'];
const viewFromHash = (): View => {
  const h = location.hash.slice(1) as View;
  return VIEWS.includes(h) ? h : 'log';
};
const NAV: { id: View; icon: string; label: string }[] = [
  { id: 'log', icon: '➕', label: 'Log' },
  { id: 'history', icon: '🗓️', label: 'History' },
  { id: 'insights', icon: '📈', label: 'Insights' },
  { id: 'brain', icon: '🧠', label: 'Brain map' },
  { id: 'more', icon: '☰', label: 'More' },
];

const SIDE: { id: View; icon: string; label: string }[] = [
  { id: 'health', icon: '🩺', label: 'Doctor & meds' },
  { id: 'coach', icon: '🤝', label: 'Parent coach' },
  { id: 'experiments', icon: '🧪', label: 'Try something' },
  { id: 'nutrition', icon: '🥕', label: 'Nutrition' },
  { id: 'gut', icon: '🌿', label: 'Gut health' },
  { id: 'rewards', icon: '⭐', label: 'Star chart' },
  { id: 'learn', icon: '📚', label: 'Learn' },
  { id: 'report', icon: '🖨️', label: 'Report' },
  { id: 'settings', icon: '⚙️', label: 'Settings' },
];

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M4 15.5 8 11l3 2.6L16 7l4 3.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="10.6" r="1.9" fill="#ffd166" />
      </svg>
    </span>
  );
}

function Loading() {
  return (
    <div className="center">
      <div className="loading">
        <div className="spinner" />
        Loading…
      </div>
    </div>
  );
}

const localStore = cloudConfigured ? null : createLocalStore();

export default function App() {
  if (localStore) return <Shell store={localStore} />;
  if (cloudConfigError)
    return (
      <div className="center">
        <div className="auth card">
          <BrandMark />
          <h2>Setup problem</h2>
          <p className="muted">{cloudConfigError}</p>
        </div>
      </div>
    );
  return <CloudGate />;
}

// ---------------------------------------------------------------- Cloud: sign in, then family

function CloudGate() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [familyId, setFamilyId] = useState<string | null | undefined>(undefined);
  const [err, setErr] = useState('');

  useEffect(() => {
    supabase!.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase!.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) {
      setFamilyId(session === null ? null : undefined);
      return;
    }
    myFamilyId()
      .then(setFamilyId)
      .catch((e) => setErr(e.message));
  }, [session]);

  const store = useMemo(() => (familyId ? createCloudStore(familyId) : null), [familyId]);

  if (err)
    return (
      <div className="center">
        <div className="auth card">
          <h2>Couldn’t reach the database</h2>
          <p className="muted">{err}</p>
          <p className="tiny">If this is a fresh setup, make sure you ran supabase/schema.sql in the Supabase SQL editor.</p>
          <button className="btn" onClick={() => location.reload()}>
            Retry
          </button>
        </div>
      </div>
    );
  if (session === undefined || (session && familyId === undefined)) return <Loading />;
  if (!session) return <SignIn />;
  if (!familyId || !store) return <FamilySetup onDone={setFamilyId} />;
  return <Shell store={store} />;
}

function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const sb = supabase!;
    const r = mode === 'in' ? await sb.auth.signInWithPassword({ email, password: pw }) : await sb.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
    setBusy(false);
    if (r.error) setMsg(r.error.message);
    else if (mode === 'up' && !r.data.session) setMsg('Check your email for a confirmation link, then come back and sign in.');
  }
  return (
    <div className="center">
      <form className="auth card" onSubmit={go}>
        <BrandMark />
        <h1>Behavior Log</h1>
        <p className="muted">Private family tracker. Sign {mode === 'in' ? 'in' : 'up'} to continue.</p>
        <div className="field">
          <label>Email</label>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label>Password</label>
          <input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} />
        </div>
        {msg && <div className="callout">{msg}</div>}
        <button className="btn primary block" disabled={busy}>
          {busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" className="btn ghost block" onClick={() => setMode(mode === 'in' ? 'up' : 'in')} style={{ marginTop: 8 }}>
          {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}

function FamilySetup({ onDone }: { onDone: (id: string) => void }) {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [myName, setMyName] = useState('');
  const [child, setChild] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      if (tab === 'create') {
        const id = await createFamily(child ? `${child}'s family` : 'Our family', myName);
        await createCloudStore(id).saveSettings({ ...DEFAULT_SETTINGS, childName: child });
        onDone(id);
      } else onDone(await joinFamily(code, myName));
    } catch (e: any) {
      setErr(e.message ?? String(e));
    }
  }
  return (
    <div className="center">
      <form className="auth card" onSubmit={go}>
        <BrandMark />
        <h2>Set up your family space</h2>
        <div className="tabs">
          <button type="button" className={tab === 'create' ? 'on' : ''} onClick={() => setTab('create')}>
            I’m first: create it
          </button>
          <button type="button" className={tab === 'join' ? 'on' : ''} onClick={() => setTab('join')}>
            Join with a code
          </button>
        </div>
        <div className="field">
          <label>Your name (shown to your partner)</label>
          <input type="text" value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="e.g. Mom, Dad, Rob" required />
        </div>
        {tab === 'create' ? (
          <div className="field">
            <label>Your son’s first name or nickname</label>
            <input type="text" value={child} onChange={(e) => setChild(e.target.value)} required />
          </div>
        ) : (
          <div className="field">
            <label>Invite code (from Settings on your partner’s app)</label>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} required />
          </div>
        )}
        {err && <div className="callout warn">{err}</div>}
        <button className="btn primary block">Continue</button>
        <button type="button" className="btn ghost block" style={{ marginTop: 8 }} onClick={() => supabase!.auth.signOut()}>
          Sign out
        </button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------- Main shell

function Shell({ store }: { store: Store }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState<FormRequest | null>(null);
  const [view, setView] = useState<View>(viewFromHash);
  const [kidMode, setKidMode] = useState(() => localStorage.getItem('kidMode') === 'on');

  useEffect(() => {
    store.getSettings().then(setSettings);
  }, [store]);
  useEffect(() => {
    const on = () => setView(viewFromHash());
    window.addEventListener('hashchange', on);
    // refresh data when returning to the app (e.g. partner logged something)
    const vis = () => document.visibilityState === 'visible' && setVersion((v) => v + 1);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('hashchange', on);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  const go = (v: View) => {
    location.hash = v;
    window.scrollTo(0, 0);
  };

  const saveSettings = useCallback(
    async (s: Settings) => {
      setSettings(s);
      await store.saveSettings(s);
    },
    [store],
  );

  const ctx: AppCtx | null = useMemo(
    () =>
      settings && {
        store,
        settings,
        saveSettings,
        addTag: (cat, tag) => {
          const cur = settings.customTags[cat] ?? [];
          if (!cur.includes(tag)) saveSettings({ ...settings, customTags: { ...settings.customTags, [cat]: [...cur, tag] } });
        },
        version,
        bump: () => setVersion((v) => v + 1),
        openForm: setForm,
        childName: settings.childName || 'him',
      },
    [store, settings, version, saveSettings],
  );

  if (!ctx) return <Loading />;
  if (!settings!.childName) return <Welcome onSave={(name) => saveSettings({ ...settings!, childName: name })} local={store.mode === 'local'} />;

  const active = ['learn', 'report', 'settings', 'rewards', 'nutrition', 'gut', 'health', 'coach', 'experiments'].includes(view) ? 'more' : view;

  if (kidMode)
    return (
      <Ctx.Provider value={ctx}>
        <KidApp
          onExit={() => {
            localStorage.removeItem('kidMode');
            setKidMode(false);
          }}
        />
      </Ctx.Provider>
    );
  const enterKid = () => {
    if (!confirm(`Switch this device to Kid mode? ${settings!.childName} will only see his feelings check-in, calm corner, routines and stars. To get back, tap the 🔒 button and answer a grown-up math question.`)) return;
    localStorage.setItem('kidMode', 'on');
    setKidMode(true);
  };

  return (
    <Ctx.Provider value={ctx}>
      <div className="app">
        <div className="topbar">
          <span className="brand">
            <BrandMark />
            <span>
              Behavior Log
              <small>{settings!.childName}</small>
            </span>
          </span>
          {store.mode === 'local' && (
            <span className="badge warn" title="Data is stored only in this browser. See the README to turn on cloud sync.">
              this device only
            </span>
          )}
        </div>
        <main className="view" key={view}>
        {view === 'log' && <Home />}
        {view === 'history' && <History />}
        {view === 'insights' && <Insights />}
        {view === 'brain' && <Brain />}
        {view === 'learn' && <Learn />}
        {view === 'report' && <Report />}
        {view === 'settings' && <SettingsView />}
        {view === 'rewards' && <Rewards />}
        {view === 'nutrition' && <Nutrition />}
        {view === 'gut' && <Gut />}
        {view === 'health' && <Health />}
        {view === 'coach' && <Coach />}
        {view === 'experiments' && <Experiments />}
        {view === 'more' && (
          <>
            <h1>More</h1>
            <p className="muted">Kid mode, rewards, research and settings.</p>
            <div className="quick">
              <button className="win" onClick={enterKid}>
                <span className="ic">🧒</span>
                <b>Kid mode</b>
                <span className="d">Hand the tablet to {settings!.childName}: feelings, calm corner, stars</span>
              </button>
              <button onClick={() => go('health')}>
                <span className="ic">🩺</span>
                <b>Doctor & meds</b>
                <span className="d">Symptom checklists, side effects, growth, visit prep</span>
              </button>
              <button onClick={() => go('coach')}>
                <span className="ic">🤝</span>
                <b>Parent coach</b>
                <span className="d">Guided special time, praise, step-by-step parent training</span>
              </button>
              <button onClick={() => go('experiments')}>
                <span className="ic">🧪</span>
                <b>Try something</b>
                <span className="d">Test one change (dyes, bedtime, omega-3) with before & after</span>
              </button>
              <button onClick={() => go('nutrition')}>
                <span className="ic">🥕</span>
                <b>Nutrition</b>
                <span className="d">Vitamins & minerals from what he ate, vs. his age’s needs</span>
              </button>
              <button onClick={() => go('gut')}>
                <span className="ic">🌿</span>
                <b>Gut health</b>
                <span className="d">Poop log, constipation signs, what’s normal</span>
              </button>
              <button onClick={() => go('rewards')}>
                <span className="ic">⭐</span>
                <b>Star chart</b>
                <span className="d">Give stars, cash in rewards</span>
              </button>
              <button onClick={() => go('learn')}>
                <span className="ic">📚</span>
                <b>Learn</b>
                <span className="d">The research behind this, and strategies</span>
              </button>
              <button onClick={() => go('report')}>
                <span className="ic">🖨️</span>
                <b>Report</b>
                <span className="d">Printable summary for doctor / therapist</span>
              </button>
              <button onClick={() => go('settings')}>
                <span className="ic">⚙️</span>
                <b>Settings</b>
                <span className="d">Meds, tags, family sharing, backup</span>
              </button>
            </div>
          </>
        )}
        </main>
      </div>
      <nav className="nav">
        <div className="nav-inner">
          <div className="brand side-only">
            <BrandMark />
            <span>
              Behavior Log
              <small>{settings!.childName}</small>
            </span>
          </div>
          {NAV.map((n) => (
            <button key={n.id} className={`${active === n.id ? 'on' : ''} ${n.id === 'more' ? 'more-btn' : ''}`} onClick={() => go(n.id)}>
              <span className="ic">{n.icon}</span>
              {n.label}
            </button>
          ))}
          <div className="nav-sep side-only" />
          <div className="nav-label side-only">More</div>
          {SIDE.map((n) => (
            <button key={n.id} className={`side-only ${view === n.id ? 'on' : ''}`} onClick={() => go(n.id)}>
              <span className="ic">{n.icon}</span>
              {n.label}
            </button>
          ))}
          <div className="nav-foot side-only">
            <button className="kid-launch" onClick={enterKid}>
              <span className="ic">🧒</span>
              Kid mode
            </button>
          </div>
        </div>
      </nav>
      {form && <EntryForm req={form} onClose={() => setForm(null)} />}
      <TooltipHost />
    </Ctx.Provider>
  );
}

function Welcome({ onSave, local }: { onSave: (name: string) => void; local: boolean }) {
  const [name, setName] = useState('');
  return (
    <div className="center">
      <form
        className="auth card"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim());
        }}
      >
        <BrandMark />
        <h1>Welcome 👋</h1>
        <p>This app helps you log tough moments, wins, sleep, food, meds and events, then finds the patterns: what sets things off, and what helps.</p>
        {local && (
          <div className="callout">
            You’re in <b>this-device-only</b> mode. To share between both parents’ phones, follow the cloud setup in the README.
          </div>
        )}
        <div className="field">
          <label>Your son’s first name or nickname</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <button className="btn primary block">Get started</button>
      </form>
    </div>
  );
}
