# Behavior Log

A private, mobile-first web app for tracking a child's behavior (tough moments **and** wins) along with sleep, food,
medication, events, and QEEG/neurofeedback data, then finding the patterns: what sets things off, what helps him calm
down, when in the day it happens, and which everyday factors line up with harder or easier days.

## What's in it

| Screen | What it does |
|---|---|
| **Log** | Big one-tap buttons: Tough moment, Win, Sleep, Food, Meds, Day & events, Check-in, Note/milestone. One-tap buttons for regular meds. Nudges for what hasn't been logged today. |
| **History** | Every entry by day, with filters and search. Tap to edit or delete. |
| **Insights** | Weekly trend with milestone markers · "What's linked to harder/easier days" (sleep, food tags, screens, outdoor time, missed meds, events, weekends, day after a rough day) with a statistical strength rating · top triggers · what calms him (success rate) · day×hour heatmap · tough moments by hours after the morning dose (rebound) · how you respond and what it may be teaching (escape/attention) · early warning signs · before/after any milestone. |
| **Brain map** | Upload QEEG screenshots (stored privately), record the clinician's findings, protocol and key numbers, log neurofeedback sessions, and compare two scans side by side. |
| **Learn** | Plain-language summary of the research behind the app, with sources. |
| **Report** | One-page printable summary for the pediatrician, psychiatrist, therapist, or school. |
| **Food & nutrition** | Log meals by searching the USDA food database or scanning barcodes (USDA + Open Food Facts), plus saved supplements. Daily totals of protein, iron, zinc, magnesium, calcium, vitamin D, B vitamins, omega-3s, added sugar, sodium and caffeine, compared with targets for his age, with warnings over safe upper limits. Artificial dyes and caffeine are tagged automatically from ingredients. Add a free USDA key in Settings → Food & nutrition. |
| **Gut health** | Log poops with a picture-based Bristol Stool Scale, color, and signs (pain, straining, holding it in, accidents, blood), plus “no poop today”. Shows poops per week, shape mix, a day-by-day strip, the Rome IV constipation pattern, red flags to call the doctor about, fiber from the food log, gut–behavior links, and a “what’s normal” guide. |
| **Doctor & meds** | Parent symptom checklist in the style of the Vanderbilt scales (ADHD, ODD, worry/mood, how he’s doing) and a 1-minute irritability check, with scores over time; 30-second side-effect checks with wear-off times; height, weight and BMI percentiles from the CDC growth charts, plus blood pressure and pulse with age-based recheck levels; sleep-breathing screen (snoring, gasping, restless legs, melatonin); appointment prep with questions for the doctor, a visit log and a medication timeline. |
| **Parent coach** | A guided 8-step parent-training program (special time, labeled praise, planned ignoring, effective instructions, when-then and stars, calm consequences, planning ahead, Plan B problem solving) with what to do, what to say and a weekly practice; a guided special-time timer with PRIDE prompts and counters; a daily praise tally; and a Plan B worksheet. |
| **Try something** | Structured one-change experiments (no dyes, omega-3, earlier bedtime, special time, less screens, medication change, or your own) comparing before, during and brought-back days, with a check on how well the change was kept. |
| **Kid-mode routines** | Picture checklists for morning, after school and bedtime that he ticks off himself, with a star for finishing (editable in Settings). |
| **Kid mode** | His own space on a tablet. A feelings check-in (How do you feel? How big? What happened? Where in your body?) read aloud, ending with an optional **“Would you like to speak your feelings?”** microphone that turns what he says into text in his log, a **Calm corner** with 8 guided tools (balloon / flower & candle / square breathing, squeeze & let go, move it out, 5 senses hunt, glitter jar, calm sounds), and his **star chart**. Exit by tapping 🔒, then answering a grown-up math question. |
| **Star chart** | Give stars right away (one-tap reasons), cash in rewards, edit the reward menu. Stars also come from starred wins and, up to a daily cap, from his own check-ins and calm-tool use. |
| **Settings** | Child's name, meds, sleep target, custom tags, family invite code, export (JSON/CSV), import, sample data. |

### How the analysis works (and its limits)
* A **tracked day** is any day with a logged behavior or a check-in. Do a quick check-in on calm days so they count as zero tough moments instead of gaps.
* For each factor, the app compares the average on days **with** it to days **without** it, then runs a permutation test.
  Because it tests dozens of factors at once, it applies a false-discovery-rate correction (Benjamini–Hochberg) before calling anything **Strong**.
  **Possible** links are worth watching, but expect some to be flukes.
* Sleep is matched to the **next** day. "Day after: X" factors catch delayed effects.
* These are correlations from home observation, not proof of cause. Use them as clues to bring to his care team.

## Run it on your computer

Requires [Node.js](https://nodejs.org) 18+.

```bash
npm install
npm run dev
```

Open the address it prints. Without cloud settings it runs in **"this device only"** mode (data stays in that browser).
To explore the Insights page right away: **More → Settings → Add sample data**, then remove it with one tap when done.
`npm run dev` also prints a network address, which you can open on your phone while it's on the same Wi-Fi.

## Turn on cloud sync (both parents, any device): about 15 minutes, free

1. **Create a Supabase project.** Sign up at [supabase.com](https://supabase.com) and click *New project*. Pick a strong database password and the region closest to you.
2. **Create the tables.** In the project, open **SQL Editor → New query**, paste the whole contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   This creates the tables, the privacy rules (Row Level Security: only members of your family can read your data), and a private storage bucket for brain-map images.
3. **Get the keys.**
   * **Project URL:** click **Connect** at the top of the dashboard (or **Settings → Data API**). It looks like `https://abcdefghijkl.supabase.co`.
   * **Key:** **Settings → API Keys → Publishable key** (starts with `sb_publishable_`). The older *anon* key also works.
     **Never use the Secret key** (`sb_secret_…`): it bypasses all the privacy rules and must not go in a website.
4. **Configure the app.** Copy `.env.example` to `.env.local` and paste the two values:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   (The publishable key is designed to be public. Your data is protected by sign-in plus the database rules from step 2.)
5. **Restart** `npm run dev`. You'll see a sign-in screen. Create your account, choose **"I'm first: create it"**, and enter your son's name.
   (If Supabase asks you to confirm your email, click the link in your inbox, then sign in. You can turn confirmation off under **Authentication → Providers → Email**.)
   **Confirmation links:** in Supabase **Authentication → URL Configuration**, set **Site URL** to the address you use
   (e.g. `http://localhost:5173` now, your GitHub Pages address later) and add both under **Redirect URLs**. Otherwise the email link
   tries `localhost:3000` and shows "site can't be reached". Your email is still confirmed; just open the app and sign in.
6. **Add your partner.** In **More → Settings → Family sharing**, copy the invite code. Your partner creates their own account and chooses **"Join with a code"**.
   Then tap **New code** so the old one stops working.
7. **Lock it down (recommended).** Once you've both joined, go to Supabase **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**.

## Put it online so it works on your phones

Any static host works.

### Option A: GitHub Pages (free, updates automatically)

The repo includes a deploy workflow ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) that rebuilds and publishes the site every time you push.

1. Create a new repository on [github.com/new](https://github.com/new). Use a neutral name like `behavior-log` rather than your son's name.
   On a free account it must be **Public** for Pages to work. That's okay: the repo holds only code, no data. **Never commit `.env.local`** (it's already in `.gitignore`).
2. Push this folder to it:
   ```bash
   git init -b main
   git add .
   git commit -m "Behavior Log app"
   git remote add origin https://github.com/rsnelling4/behavior-log.git
   git push -u origin main
   ```
3. In the repo: **Settings → Secrets and variables → Actions → New repository secret**. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env.local`.
4. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
5. **Actions** tab → open "Deploy to GitHub Pages" → **Run workflow** (or just push again). After about a minute the site is live at
   `https://YOUR-USERNAME.github.io/behavior-log/`.
6. In Supabase **Authentication → URL Configuration**, set **Site URL** to that address, so email-confirmation links open the right site.

To update later: edit, commit, `git push`, and it redeploys by itself.

### Option B: Netlify or Vercel

* **Netlify Drop (no Git needed):** run `npm run build` (with `.env.local` filled in), then drag the `dist` folder onto
  [app.netlify.com/drop](https://app.netlify.com/drop). You'll get an HTTPS address.
* **Vercel / Netlify from GitHub:** push this folder to a *private* GitHub repo, import it, set the two `VITE_SUPABASE_*` environment variables
  in the host's settings, and deploy. Build command `npm run build`, output folder `dist`.

On your phone, open the address and use **Share → Add to Home Screen** (iPhone) or **⋮ → Add to Home screen** (Android) so it opens like an app.

> Supabase's free tier pauses a project after about a week with no activity. Daily logging keeps it awake. If it ever pauses, click **Restore** in the dashboard; nothing is lost.

## Setting up his tablet
1. Open the app on the tablet and sign in **with your own account** (cloud mode), or just open it (device-only mode).
2. Go to **More → Kid mode**. The tablet now opens straight into Kid mode, even after a restart.
3. Turn the volume up: the questions and calm tools are read aloud. He can turn the voice 🗣️ and sounds 🔊 off himself.
4. Practice the calm tools *together* at calm times (bedtime is great) so they're familiar when a big feeling hits.
5. Optional: on an iPad use **Guided Access**, or on Android **App pinning**, so he can't leave the app.

## Backups
**Settings → Export backup (JSON)** saves everything except the images, and **Import backup** restores it. **Export spreadsheet (CSV)** opens in Excel or Google Sheets.

## Project layout
```
supabase/schema.sql      database tables, privacy rules, storage bucket
src/lib/taxonomy.ts      default tag lists (triggers, behaviors, calming strategies…), so edit to taste
src/lib/analysis.ts      all the statistics
src/lib/sample.ts        made-up demo data with known patterns
src/store/               local (IndexedDB) and cloud (Supabase) storage
src/views/               screens
```
