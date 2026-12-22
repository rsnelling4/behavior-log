import { useMemo, useState, type ReactNode } from 'react';
import { useApp, useEntries } from '../lib/context';
import { addDays, dayKey, startOfDay } from '../lib/dates';
import { BRISTOL, GROUP_LABEL, gutDays, gutSummary, isHardDay, isLooseDay, medGutNotes, type GutDay } from '../lib/gut';
import { buildDays, buildFactors, compareFactors, fmtNum } from '../lib/analysis';
import { ageFrom, targetsFor } from '../lib/nutrition';
import { HBars } from '../components/charts';
import { BristolIcon } from '../components/Bristol';
import { tipProps } from '../components/ui';
import { NutrientBars } from '../components/NutrientBars';
import { EntryRow } from './Forms';
import { totalsFor } from './Nutrition';

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const RANGES = [
  { days: 14, label: '2 weeks' },
  { days: 28, label: '4 weeks' },
  { days: 90, label: '3 months' },
];

export function Gut() {
  const { settings, openForm, childName, store, bump } = useApp();
  const [days, setDays] = useState(28);
  const [flash, setFlash] = useState('');
  const [range] = useState(() => ({ from: addDays(startOfDay(new Date()), -95).toISOString(), to: addDays(startOfDay(new Date()), 1).toISOString() }));
  const { entries } = useEntries(range.from, range.to);

  const r = useMemo(() => {
    if (!entries) return null;
    const today = startOfDay(new Date());
    const from = addDays(today, -(days - 1));
    const g = gutDays(entries, from, today);
    const sum = gutSummary(entries, g);
    // fiber: average of the last 7 days with foods logged
    let fiber = 0;
    let fiberDays = 0;
    for (let i = 0; i < 7; i++) {
      const t = totalsFor(entries, dayKey(addDays(today, -i)));
      if (t.items === 0) continue;
      fiber += t.all.fiber ?? 0;
      fiberDays++;
    }
    const bd = buildDays(entries, from, today);
    const links = compareFactors(
      bd,
      buildFactors(bd, settings).filter((f) => f.group === 'Gut'),
      'challenging',
    );
    const recent = entries.filter((e) => e.type === 'bowel').sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 8);
    return { g, sum, fiber: fiberDays ? fiber / fiberDays : NaN, fiberDays, links, recent };
  }, [entries, days, settings]);

  const targets = targetsFor(ageFrom(settings.childBirth) ?? 7);
  const medNotes = medGutNotes(settings.meds, settings.supplements);

  async function noneToday() {
    await store.saveEntry({ type: 'bowel', occurred_at: new Date().toISOString(), data: { kind: 'none', signs: [] } });
    bump();
    setFlash('Logged “no poop today” ✓');
    setTimeout(() => setFlash(''), 2200);
  }

  const s = r?.sum;
  const daysSince = s?.lastBm ? Math.round((startOfDay(new Date()).getTime() - startOfDay(new Date(s.lastBm)).getTime()) / 864e5) : null;

  return (
    <>
      <h1>Gut health</h1>
      <p className="muted">How often {childName} poops, what it looks like, and the signs doctors look for. Constipation is common in kids with ADHD and easy to miss.</p>

      <div className="spread" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={() => openForm({ type: 'bowel' })}>
            + Log poop
          </button>
          <button className="btn" onClick={noneToday}>
            🚫 No poop today
          </button>
          {flash && <span className="badge good">{flash}</span>}
        </div>
        <div className="tabs" style={{ margin: 0 }}>
          {RANGES.map((x) => (
            <button key={x.days} className={days === x.days ? 'on' : ''} onClick={() => setDays(x.days)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {!r && <p className="muted">Loading…</p>}

      {r && s && s.loggedDays === 0 && (
        <div className="card empty">
          <span className="e">🌿</span>
          Nothing logged in the last {days} days. Tap <b>+ Log poop</b> after he goes, and <b>No poop today</b> at bedtime on days he didn’t. Two weeks of logging is enough to see a pattern.
        </div>
      )}

      {r && s && s.loggedDays > 0 && (
        <>
          <div className="stats">
            <div className="stat">
              <div className="v">{fmtNum(s.perWeek)}</div>
              <div className="l">Poops per week · usual is 3+ (most kids ~1 a day)</div>
            </div>
            <div className="stat">
              <div className="v">{s.typed ? `${Math.round((s.share.normal + s.share.soft) * 100)}%` : '–'}</div>
              <div className="l">Normal shape (types 3–5)</div>
            </div>
            <div className="stat">
              <div className="v">{daysSince == null ? '–' : daysSince === 0 ? 'Today' : `${daysSince}d`}</div>
              <div className="l">Since last poop</div>
            </div>
            <div className="stat">
              <div className="v">{s.accidents + s.streaks}</div>
              <div className="l">Accidents / soiling</div>
            </div>
          </div>

          {s.flags.length > 0 && (
            <div className="card">
              <h3>⚠️ Things to flag</h3>
              <ul className="flags">
                {s.flags.map((f, i) => (
                  <li key={i} className={f.level}>
                    <b>{f.level === 'call' ? 'Call his doctor' : 'Keep an eye on'}:</b> {f.text}{' '}
                    <span className="tiny">({f.dates.slice(-4).map((k) => k.slice(5)).join(', ')}{f.dates.length > 4 ? '…' : ''})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <h3>Day by day</h3>
              <span className="tiny">
                Logged {s.loggedDays} of {r.g.length} days
              </span>
            </div>
            <Strip days={r.g.slice(-28)} onPick={(k) => openForm({ type: 'bowel', day: k })} />
            <p className="tiny" style={{ margin: '10px 0 0' }}>
              Tap a day to log for it. Each box is a day. The numbers are the Bristol types of each poop that day. <b>H</b> hard, <b>OK</b> normal, <b>L</b> loose, <b>0</b> no poop, <b>!</b> accident, blank not logged.
            </p>
          </div>

          <div className="grid2">
            <div className="card">
              <h3>Shapes</h3>
              <p className="tiny">Bristol Stool Scale. Types 3 and 4 are ideal; 1–2 mean constipation; 6–7 mean diarrhea.</p>
              {s.typed === 0 ? (
                <p className="muted">No shapes logged yet.</p>
              ) : (
                <HBars
                  rows={[1, 2, 3, 4, 5, 6, 7].map((t) => ({ label: `${t} · ${BRISTOL[t].name}`, value: s.typeCounts[t], extra: GROUP_LABEL[BRISTOL[t].group] }))}
                  fmt={(v) => `${v} (${Math.round((v / s.typed) * 100)}%)`}
                />
              )}
            </div>

            <div className="card">
              <h3>Constipation check</h3>
              <p className="tiny">
                Doctors diagnose constipation in kids 4+ when <b>2 or more</b> of these happen at least weekly for a month (Rome IV criteria). A doctor’s exam is the real test.
              </p>
              <ul className="rome">
                {s.rome.map((x) => (
                  <li key={x.label} className={x.met ? 'met' : ''}>
                    <span className="mk">{x.met ? '⚠️' : s.spanDays < 14 ? '–' : '✓'}</span>
                    <span>
                      {x.label} <span className="tiny">({x.detail})</span>
                    </span>
                  </li>
                ))}
              </ul>
              {s.romeMet >= 2 ? (
                <div className="callout warn" style={{ marginTop: 10, marginBottom: 0 }}>
                  <b>{s.romeMet} of 5 signs {s.spanDays >= 28 ? 'over the last month' : `in ${s.spanDays} days`}.</b> That matches the pattern doctors look for{s.spanDays < 28 ? ' (keep logging to a full month)' : ''}. It is very common and very treatable, so it is worth raising with his pediatrician.
                </div>
              ) : (
                <p className="tiny" style={{ margin: '10px 0 0' }}>
                  {s.spanDays < 14
                    ? `Needs at least 2 weeks of logging to check the pattern (${s.spanDays} day${s.spanDays === 1 ? '' : 's'} so far).`
                    : s.romeMet === 1
                      ? 'One sign so far: not enough for the pattern, but worth watching.'
                      : 'No signs of the constipation pattern in this period.'}
                </p>
              )}
            </div>

            <div className="card">
              <h3>Fiber</h3>
              {r.fiberDays === 0 ? (
                <p className="muted">Log foods with <b>Search foods</b> or <b>Scan barcode</b> to see his fiber here.</p>
              ) : (
                <>
                  <p className="tiny">Average of the last {r.fiberDays} day{r.fiberDays === 1 ? '' : 's'} with foods logged.</p>
                  <NutrientBars keys={['fiber']} all={{ fiber: r.fiber }} targets={targets} />
                  <p className="tiny" style={{ margin: '8px 0 0' }}>
                    Most kids get about half of this. Fiber only helps with plenty of water: roughly 5 cups of drinks a day at ages 4–8 and 7–8 cups at 9–13, more when active or hot.
                  </p>
                </>
              )}
            </div>

            <div className="card">
              <h3>Gut and behavior</h3>
              <GutLinks links={r.links} logged={s.loggedDays} />
            </div>
          </div>

          {medNotes.length > 0 && (
            <div className="card" style={{ marginTop: 16 }}>
              <h3>His medicines & supplements</h3>
              <ul style={{ paddingLeft: 18, margin: 0 }}>
                {medNotes.map((n) => (
                  <li key={n} style={{ marginBottom: 6 }}>
                    {n}
                  </li>
                ))}
              </ul>
              <p className="tiny" style={{ margin: '8px 0 0' }}>Based on the medicine names in Settings. Ask his prescriber before changing anything.</p>
            </div>
          )}

          {r.recent.length > 0 && (
            <div className="card" style={{ marginTop: 16 }}>
              <h3>Recent</h3>
              {r.recent.map((e) => (
                <EntryRow key={e.id} e={e} showDay />
              ))}
            </div>
          )}
        </>
      )}

      <Guide />
    </>
  );
}

function Strip({ days, onPick }: { days: GutDay[]; onPick: (key: string) => void }) {
  return (
    <div className="gut-strip">
      {days.map((d) => {
        const hard = isHardDay(d);
        const loose = isLooseDay(d);
        const cls = !d.logged ? 'blank' : d.bms === 0 && !d.streaks ? 'zero' : hard ? 'hard' : loose ? 'loose' : 'ok';
        const tag = !d.logged ? '' : d.bms === 0 && !d.streaks ? '0' : hard ? 'H' : loose ? 'L' : 'OK';
        const tip = !d.logged
          ? `${d.key}: not logged`
          : `${d.key}: ${d.bms} poop${d.bms === 1 ? '' : 's'}${d.types.length ? ` (type ${d.types.join(', ')})` : ''}${d.accidents + d.streaks ? ` · ${d.accidents + d.streaks} accident` : ''}${d.signs.size ? ` · ${[...d.signs].join(', ')}` : ''}`;
        return (
          <button type="button" key={d.key} className={`gd ${cls}`} {...tipProps(tip)} onClick={() => (tipProps(tip).onMouseLeave(), onPick(d.key))} aria-label={`${tip}. Tap to log for this day.`}>
            <span className="dw">{d.date.toLocaleDateString([], { weekday: 'narrow' })}</span>
            <span className="dn">{d.date.getDate()}</span>
            <span className="ty">{d.types.length ? d.types.join(' ') : d.logged && d.bms ? '•' : ''}</span>
            <span className="tg">
              {tag}
              {d.accidents + d.streaks > 0 ? ' !' : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function GutLinks({ links, logged }: { links: ReturnType<typeof compareFactors>; logged: number }) {
  const tested = links.filter((c) => c.strength !== 'insufficient');
  if (!tested.length && logged >= 14)
    return (
      <p className="muted">
        Not enough days with gut problems to compare yet: each sign needs at least 4 days with it and 4 without. Few problem days is good news. Many parents notice more irritability when their
        child is constipated; if it happens more often, this will show whether that’s true for him.
      </p>
    );
  if (!tested.length)
    return (
      <p className="muted">
        Needs about 2 weeks of logging both poops and behavior (or daily check-ins) to compare days. Many parents notice more irritability when their child is constipated; this will show
        whether that’s true for him.
      </p>
    );
  return (
    <>
      <p className="tiny">Tough moments per tracked day, on days with vs. without each sign.</p>
      <table className="data">
        <tbody>
          {links.map((c) => (
            <tr key={c.factor.id}>
              <td>{c.factor.label}</td>
              <td className="n">
                {fmtNum(c.withMean)} vs {fmtNum(c.withoutMean)}
              </td>
              <td className="n tiny">{c.strength === 'strong' ? 'strong link' : c.strength === 'possible' ? 'possible link' : c.strength === 'none' ? 'no clear link' : 'too few days'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tiny" style={{ margin: '8px 0 0' }}>These also appear on the Insights page. A link is not proof of cause.</p>
    </>
  );
}

function Guide() {
  return (
    <div className="card learn" style={{ marginTop: 16 }}>
      <h2>What’s normal?</h2>

      <h3>How often</h3>
      <p>
        Most school-age kids poop about <b>once a day</b>, but anything from a few times a day to every other day can be normal for one child. What matters more is a
        <b> change</b> from his usual, and whether it is <b>easy and painless</b>. Two or fewer poops a week is one of the signs of constipation.
      </p>

      <h3>What it should look like</h3>
      <div className="bristol-key">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <div key={n}>
            <BristolIcon n={n} size={44} />
            <span>
              <b>Type {n}</b> {BRISTOL[n].desc}. <i>{GROUP_LABEL[BRISTOL[n].group]}</i>
            </span>
          </div>
        ))}
      </div>
      <p>Brown, green and yellow are all normal colors. Red, black, and white or gray are the colors to check (see below).</p>

      <h3>Why this matters with ADHD</h3>
      <ul>
        <li>
          In a study of about 740,000 children aged 4–12, kids with ADHD had constipation almost <b>3 times as often</b> (4.1% vs 1.5%) and poop accidents about <b>6 times as often</b> (0.9% vs 0.15%).
          ADHD medicines did not explain the difference.
        </li>
        <li>
          Possible reasons experts point to: kids with ADHD often <b>ignore the urge</b> because they don’t want to stop playing, rush out of the bathroom, eat irregularly, and may not notice body
          signals (interoception).
        </li>
        <li>Holding it in makes poop harder and larger, which hurts, which makes him hold it more. Breaking that cycle early is easier than later.</li>
        <li>Accidents and smears are usually overflow from constipation, not defiance. They are very rarely on purpose, even in kids with ODD.</li>
      </ul>

      <h3>What helps</h3>
      <ul>
        <li>
          <b>Toilet sits:</b> 5–10 minutes after breakfast and dinner, when the body’s natural “go” reflex is strongest. Feet on a step stool, knees above hips. A timer, a book or a sticker
          makes it a routine instead of a fight. Sitting can earn a star even if nothing happens.
        </li>
        <li>
          <b>Fiber:</b> about 25 g a day at ages 4–8 and 31 g for boys 9–13: fruit (pears, berries, apples with skin, prunes), vegetables, beans, whole grains, popcorn. Add it slowly.
        </li>
        <li>
          <b>Water</b> spread through the day, and <b>active play</b>, which also helps ADHD.
        </li>
        <li>Big amounts of milk or cheese can firm up poop in some kids; ask his doctor before cutting dairy.</li>
        <li>If he is already constipated, food changes alone are often not enough. Pediatricians commonly use gentle stool softeners for weeks to months; that is a decision for his doctor.</li>
      </ul>

      <h3>Call his doctor if</h3>
      <ul>
        <li>Blood in or on the poop (more than a small streak on the paper), or black, tarry poop that isn’t from iron or food</li>
        <li>White, gray or clay-colored poop</li>
        <li>Belly pain that is severe or constant, a swollen belly, vomiting (especially green), or fever with belly pain</li>
        <li>Diarrhea for more than a few days, or signs of dehydration: dry mouth, peeing much less, no tears, very sleepy</li>
        <li>Constipation lasting more than 2 weeks, regular accidents, or poor appetite and weight loss</li>
      </ul>
      <p className="tiny">
        This page organizes what you see; it can’t diagnose anything. Bring the <a href="#report">Report</a> and this page to his pediatrician.
      </p>

      <p className="src">
        Sources: <A href="https://pubmed.ncbi.nlm.nih.gov/24144702/">McKeown et al. 2013, Pediatrics (ADHD, constipation & incontinence)</A> ·{' '}
        <A href="https://www.childrensmercy.org/health-care-providers/evidence-based-practice/cpgs-cpms-and-eras-pathways/constipation-care-process-model/rome-iv-criteria/">Rome IV criteria (Children’s Mercy)</A> ·{' '}
        <A href="https://www.aafp.org/link_out?pmid=35559625">AAFP: Constipation in children</A> ·{' '}
        <A href="https://health.choc.org/your-childs-poop-an-ultimate-guide/">CHOC: your child’s poop</A> ·{' '}
        <A href="https://www.seattlechildrens.org/healthy-tides/talk-about-poop/">Seattle Children’s</A> ·{' '}
        <A href="https://www.childrens.health.qld.gov.au/about-us/news/feature-articles/what-does-my-childs-poo-mean">Children’s Health Queensland</A>
      </p>
    </div>
  );
}
