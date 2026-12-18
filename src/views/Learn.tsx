import type { ReactNode } from 'react';

const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

export function Learn() {
  return (
    <div className="learn">
      <h1>Learn</h1>
      <p className="muted">A short, evidence-based guide behind what this app tracks and why. It is not medical advice; bring patterns you find to his doctor and therapists.</p>

      <div className="card">
        <h2>1. Getting good data (the ABC method)</h2>
        <p>
          Behavior specialists use <b>ABC recording</b>: the <b>A</b>ntecedent (what happened right before), the <b>B</b>ehavior, and the <b>C</b>onsequence (what
          happened right after). The “A” shows what turns a behavior on; the “C” shows what might be keeping it going.
        </p>
        <ul>
          <li>Log as soon as things are calm, while details are fresh. Leave a field blank rather than guess.</li>
          <li>Be honest about how you responded. The app uses this to spot responses that might accidentally reward a behavior.</li>
          <li>Do a quick <b>daily check-in</b>, even on great days. Otherwise a calm day looks like a missing day.</li>
          <li>Log <b>wins</b> too. They show what is working, and noticing them changes the tone at home.</li>
          <li>Give it 3–4 weeks of steady logging before trusting the patterns. Look for the same pattern on several different days.</li>
        </ul>
        <p className="src">
          Sources: <A href="https://www.iidc.indiana.edu/pages/observing-behavior-using-a-b-c-data">Indiana Institute on Disability & Community</A> ·{' '}
          <A href="https://cdn.bcm.edu/sites/default/files/2023-05/abc-tracking-sheet.pdf">Baylor College of Medicine ABC sheet</A> ·{' '}
          <A href="https://prism.ku.edu/wp-content/uploads/2022/01/ABC-and-Data-Collection-bartonlab.pdf">Univ. of Kansas</A>
        </p>
      </div>

      <div className="card">
        <h2>2. ADHD + ODD together</h2>
        <p>
          About 60% of kids with ADHD also meet criteria for ODD, so you are far from alone. ADHD drives impulsivity and trouble shifting gears; ODD adds a pattern of
          anger, arguing, and defiance, often worst with the adults closest to him.
        </p>
        <p>
          A helpful lens from Dr. Ross Greene (<i>The Explosive Child</i>): <b>“Kids do well if they can.”</b> Challenging behavior usually happens when a demand outstrips a
          skill, like flexibility, frustration tolerance, or problem-solving. His tool, the ALSUP, lists <i>lagging skills</i> and the specific <i>unsolved problems</i>
          (“difficulty turning off the iPad when asked”) that reliably cause trouble. Your “Top triggers” list is a ready-made list of unsolved problems.
        </p>
        <p className="src">
          Sources: <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4808053">Villodas et al. 2014 (ADHD/ODD co-occurrence)</A> ·{' '}
          <A href="https://supportservices.jobcorps.gov/disability/Webinars/Resources%20for%20Self-Regulation%20Webinar/ALSUP%20Guide%207-6-19.pdf">ALSUP guide</A> ·{' '}
          <A href="https://ascd.org/el/articles/calling-all-frequent-flyers">Greene, “Calling All Frequent Flyers”</A>
        </p>
      </div>

      <div className="card">
        <h2>3. What has the strongest evidence</h2>
        <ul>
          <li>
            <b>Behavioral parent training</b> is rated a <i>well-established</i> treatment for ADHD (Evans, Owens & Bunford 2014 review) and has strong support for ODD: consistent routines, specific praise, clear instructions, and
            predictable, calm consequences. For younger kids (about 2–7), <b>PCIT</b> (Parent-Child Interaction Therapy) is a well-known coached version.
          </li>
          <li>
            <b>Daily Report Card</b>: the teacher rates 3–5 specific school goals each day, and he earns home rewards for hitting them. A meta-analysis supports it for
            classroom behavior, and it pairs naturally with this app’s check-in.
          </li>
          <li>
            <b>Collaborative & Proactive Solutions</b> (Greene): pick one unsolved problem, then, <i>when everyone is calm</i>, (1) get his concern (“I’ve noticed that
            turning off the tablet is hard. What’s up?”), (2) share yours, (3) brainstorm a solution that works for both. That’s “Plan B”. Plan A (adult imposes) and
            Plan C (drop it for now) are also choices; the skill is choosing on purpose.
          </li>
          <li>Medication, when prescribed, works best alongside these approaches, not instead of them.</li>
        </ul>
        <p className="src">
          Sources: <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5280087">Merrill et al. 2016 RCT: parent training + daily report card</A> ·{' '}
          <A href="https://pubmed.ncbi.nlm.nih.gov/29135352/">Daily Behavior Report Card meta-analysis</A> ·{' '}
          <A href="https://nami.org/wp-content/uploads/2023/07/H-5-How-to-Develop-Collaborative-and-Proactive-Solutions-CPS-the-Ins-and-Outs-of-Plan-B.pdf">NAMI: Plan B how-to</A>
        </p>
      </div>

      <div className="card">
        <h2>4. Everyday factors worth tracking</h2>
        <h3>😴 Sleep</h3>
        <p>
          Kids 6–12 need about <b>9–12 hours</b>. In experiments with teens who have ADHD, cutting sleep <i>caused</i> worse mood and emotional functioning, and the same research group reported more
          inattention and oppositional behavior. Studies in younger kids are smaller but point the same way, and sleep <i>quality</i> may matter as much as hours. That’s why the app
          compares each day with the night before.
        </p>
        <p className="src">
          Sources: <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7483709">Becker et al. 2020, sleep restriction in adolescents with ADHD</A>
        </p>
        <h3>🍎 Food</h3>
        <p>
          The 2007 Southampton study found that a mix of artificial food colors plus sodium benzoate increased hyperactivity in general-population 3- and 8-year-olds.
          A meta-analysis found a <b>small</b> average effect, with some kids reacting much more than others. Your log can show whether <i>he</i> is one of them. If
          you see a link, discuss a structured elimination trial with his doctor rather than cutting many foods at once. Also watch <b>hunger</b>: stimulants reduce
          appetite, and hunger as the dose wears off can feed afternoon meltdowns.
        </p>
        <p className="src">
          Sources: <A href="https://www.southampton.ac.uk/news/2007/09/hyperactivity-in-children-and-food-additives.page">Univ. of Southampton</A> ·{' '}
          <A href="https://pubmed.ncbi.nlm.nih.gov/15613992/">Schab & Trinh 2004 meta-analysis</A>
        </p>
        <h3>🌳 Outside time, movement & screens</h3>
        <p>
          Studies link regular play in green outdoor settings to milder ADHD symptoms, and observational studies also link meeting daily activity and screen-time
          guidelines (60+ min active, ≤2 h recreational screens) to fewer concentration problems. Most of this research is observational, which makes your own data more useful. Also watch <i>transitions off screens</i>,
          a classic trigger.
        </p>
        <p className="src">
          Sources: <A href="https://pubmed.ncbi.nlm.nih.gov/15333318/">Kuo & Taylor 2004</A> · <A href="https://chadd.org/attention-article/green-time-for-adhd/">CHADD: Green time</A> ·{' '}
          <A href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11203786/">Hood et al. 2024 systematic review: nature & ADHD</A>
        </p>
        <h3>💊 Medication timing</h3>
        <p>
          Many parents see a predictable dip, called <b>rebound</b>, when a stimulant wears off, often mid-to-late afternoon, right at homework time. It is usually brief
          and very fixable (timing, formulation, a small afternoon dose, a snack). The “Hours after medication” chart is built to show this to his prescriber. Never
          change medication without them.
        </p>
        <p className="src">
          Sources: <A href="https://childmind.org/article/side-effects-of-adhd-medication/">Child Mind Institute</A> ·{' '}
          <A href="https://www.additudemag.com/adhd-medication-rebound/">ADDitude</A> · <A href="https://health.clevelandclinic.org/avoiding-adhd-crash">Cleveland Clinic</A>
        </p>
      </div>

      <div className="card">
        <h2>5. In the moment</h2>
        <ul>
          <li><b>Regulate yourself first.</b> A calm, low voice and fewer words. Long talks mid-meltdown rarely land.</li>
          <li><b>Watch for the warning signs</b> you’ve logged and step in early: a snack, a movement break, a heads-up before a transition.</li>
          <li><b>Give two acceptable choices</b> instead of a command when you can (“shoes first or jacket first?”).</li>
          <li><b>Use what works for him.</b> Check “What helps him calm down” on the Insights page and make a short calm-down menu together.</li>
          <li><b>Follow through calmly</b> on a consequence you stated, but avoid giving in to escape the meltdown. That teaches meltdowns work.</li>
          <li><b>Reconnect and repair</b> afterward. Solve the underlying problem later, when everyone is calm (Plan B).</li>
          <li><b>Notice the good</b>, specifically and often: “You turned off the game the first time I asked. That was hard and you did it.”</li>
        </ul>
      </div>

      <div className="card">
        <h2>6. Helping him calm himself (Kid mode)</h2>
        <ul>
          <li>
            <b>Naming feelings helps.</b> Kids who know more feeling words and can label their feelings tend to regulate better and recover faster. That’s why the
            check-in starts with “How are you feeling?” and “How big is it?”, plus where he feels it in his body.
          </li>
          <li>
            <b>Slow breathing works in the moment</b>, but most young kids can’t pace it on their own without guidance. In a Stanford study, one minute of guided slow
            breathing lowered young children’s physical arousal. The breathing tools pace him with a growing balloon, sound and voice, using a longer breath out
            (about 4 in, 6 out), which children’s hospitals teach for calming.
          </li>
          <li>
            <b>Squeeze & let go</b> is a kid version of progressive muscle relaxation (lemons, turtle, spaghetti). It helps kids notice tension in their own bodies.
          </li>
          <li>
            <b>Move it out</b> suits kids with big ADHD energy: heavy pushing, jumping and stomping, then slowing down with breaths. Relaxation for high-energy kids
            works better when it includes movement and imagination.
          </li>
          <li>
            <b>Practice when calm.</b> No one learns a new skill mid-meltdown. Do a calm tool together at a peaceful time (bedtime works well) so it’s familiar
            when he needs it. During a meltdown, offer just two: “Balloon or jumping?”
          </li>
          <li>
            <b>Stars:</b> home point systems work best when rewards come right away, there’s a mix of small, medium and large rewards, and early wins come easily.
            Kids with ADHD often need rewards that are more frequent and more noticeable than praise alone.
          </li>
        </ul>
        <p className="src">
          Sources: <A href="https://pubmed.ncbi.nlm.nih.gov/40424154/">Emotion word knowledge & regulation (2025)</A> ·{' '}
          <A href="https://ed.stanford.edu/node/16428">Stanford: slow breathing in young children</A> ·{' '}
          <A href="https://pubmed.ncbi.nlm.nih.gov/35704507/">Slow breathing micro-randomized trial</A> ·{' '}
          <A href="https://www.childrenscolorado.org/conditions-and-advice/parenting/parenting-articles/breathing-to-change-mood">Children’s Colorado: breathing</A> ·{' '}
          <A href="https://depts.washington.edu/uwhatc/PDF/TF-%20CBT/pages/4%20Coping%20Skills/Relaxation/Relaxation%20Script%20for%20Younger%20Children.pdf">UW relaxation script</A> ·{' '}
          <A href="https://depts.washington.edu/uwhatc/PDF/TF-%20CBT/pages/combined/CBT+-Home-Token-Economy-Guide.pdf">UW home token guide</A> ·{' '}
          <A href="https://www.cincinnatichildrens.org/-/media/cincinnati%20childrens/home/patients/family-support-resources/behavioral-management/page-media/contingency%20management%20systems%20for%20children%20with%20adhd.pdf">Cincinnati Children’s</A>
        </p>
      </div>

      <div className="card">
        <h2>7. Trusted places to learn more</h2>
        <ul>
          <li><A href="https://chadd.org">CHADD</A>: ADHD parent resources and support groups</li>
          <li><A href="https://livesinthebalance.org">Lives in the Balance</A>: Ross Greene’s free CPS materials, videos, and the ALSUP</li>
          <li><A href="https://childmind.org">Child Mind Institute</A>: guides on ADHD, ODD, and medication</li>
          <li><A href="https://www.pcit.org">PCIT International</A>: find a PCIT therapist</li>
        </ul>
      </div>

      <div className="callout warn">
        <b>If anyone is unsafe</b> (serious aggression, self-harm, or talk of wanting to die), call his doctor or therapist right away. In the US you can call or text{' '}
        <b>988</b> (Suicide & Crisis Lifeline, which also helps families of children), or <b>911</b> in an emergency.
      </div>
    </div>
  );
}
