// Food lookup (USDA FoodData Central + Open Food Facts), nutrient totals, and age-based targets.
// Both APIs allow direct browser calls. The USDA key is kept in the family's private settings
// (never in the app's public code).

import type { FoodItem, Nutrients, NutrientKey, Settings } from './types';

// ---------------------------------------------------------------- Nutrient definitions

export interface NutrientDef {
  key: NutrientKey;
  label: string;
  unit: 'kcal' | 'g' | 'mg' | 'µg';
  group: 'energy' | 'build' | 'mineral' | 'vitamin' | 'limit';
  /** USDA nutrient numbers in priority order (values per 100 g), with a factor to convert to `unit`. */
  usda: [string, number][];
  /** Open Food Facts key (per 100 g, always in grams except kcal), with factor to `unit`. */
  off?: [string, number][];
  why?: string;
}

export const NUTRIENTS: NutrientDef[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal', group: 'energy', usda: [['208', 1]], off: [['energy-kcal_100g', 1]] },
  { key: 'protein', label: 'Protein', unit: 'g', group: 'build', usda: [['203', 1]], off: [['proteins_100g', 1]], why: 'Steadier energy and focus, especially at breakfast.' },
  { key: 'fiber', label: 'Fiber', unit: 'g', group: 'build', usda: [['291', 1]], off: [['fiber_100g', 1]] },
  { key: 'omega3', label: 'Omega-3 (EPA + DHA)', unit: 'mg', group: 'build', usda: [], off: [], why: 'From fish. No official target for kids; 2 fish meals a week is the usual advice.' },
  { key: 'iron', label: 'Iron', unit: 'mg', group: 'mineral', usda: [['303', 1]], off: [['iron_100g', 1000]], why: 'Low iron (ferritin) is linked to more ADHD symptoms.' },
  { key: 'zinc', label: 'Zinc', unit: 'mg', group: 'mineral', usda: [['309', 1]], off: [['zinc_100g', 1000]] },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', group: 'mineral', usda: [['304', 1]], off: [['magnesium_100g', 1000]] },
  { key: 'calcium', label: 'Calcium', unit: 'mg', group: 'mineral', usda: [['301', 1]], off: [['calcium_100g', 1000]] },
  { key: 'potassium', label: 'Potassium', unit: 'mg', group: 'mineral', usda: [['306', 1]], off: [['potassium_100g', 1000]] },
  { key: 'vitD', label: 'Vitamin D', unit: 'µg', group: 'vitamin', usda: [['328', 1], ['324', 0.025]], off: [['vitamin-d_100g', 1e6]], why: '1 µg = 40 IU.' },
  { key: 'b6', label: 'Vitamin B6', unit: 'mg', group: 'vitamin', usda: [['415', 1]], off: [['vitamin-b6_100g', 1000]] },
  { key: 'b12', label: 'Vitamin B12', unit: 'µg', group: 'vitamin', usda: [['418', 1]], off: [['vitamin-b12_100g', 1e6]] },
  { key: 'folate', label: 'Folate', unit: 'µg', group: 'vitamin', usda: [['435', 1], ['417', 1]], off: [['folates_100g', 1e6], ['vitamin-b9_100g', 1e6]] },
  { key: 'thiamin', label: 'Thiamin (B1)', unit: 'mg', group: 'vitamin', usda: [['404', 1]], off: [['vitamin-b1_100g', 1000]] },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', group: 'vitamin', usda: [['401', 1]], off: [['vitamin-c_100g', 1000]] },
  { key: 'vitA', label: 'Vitamin A', unit: 'µg', group: 'vitamin', usda: [['320', 1]], off: [['vitamin-a_100g', 1e6]] },
  { key: 'addedSugar', label: 'Added sugar', unit: 'g', group: 'limit', usda: [['539', 1]], off: [['added-sugars_100g', 1]] },
  { key: 'sugar', label: 'Total sugar', unit: 'g', group: 'limit', usda: [['269', 1], ['2000', 1]], off: [['sugars_100g', 1]] },
  { key: 'sodium', label: 'Sodium', unit: 'mg', group: 'limit', usda: [['307', 1]], off: [['sodium_100g', 1000]] },
  { key: 'caffeine', label: 'Caffeine', unit: 'mg', group: 'limit', usda: [['262', 1]], off: [['caffeine_100g', 1000]] },
];
export const nutrientDef = (k: NutrientKey) => NUTRIENTS.find((n) => n.key === k)!;

/** Nutrients a supplement label usually lists (for the supplement editor). */
export const SUPPLEMENT_KEYS: NutrientKey[] = ['iron', 'zinc', 'magnesium', 'calcium', 'vitD', 'b6', 'b12', 'folate', 'thiamin', 'vitC', 'vitA', 'omega3'];

// ---------------------------------------------------------------- Targets by age (US DRIs, boys)

export interface Target {
  /** Daily goal (RDA/AI), or the daily maximum for 'limit' nutrients. */
  goal?: number;
  /** Tolerable upper intake level. `ulFrom: 'supplements'` = applies only to supplements/fortified foods. */
  ul?: number;
  ulFrom?: 'all' | 'supplements';
  kind: 'goal' | 'limit' | 'info';
  note?: string;
}

/** Age in whole years from a "YYYY-MM" birth month. */
export function ageFrom(birth?: string, now = new Date()): number | undefined {
  if (!birth || !/^\d{4}-\d{2}/.test(birth)) return undefined;
  const [y, m] = birth.split('-').map(Number);
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m) a--;
  return a >= 0 && a < 25 ? a : undefined;
}

/**
 * Sources: National Academies Dietary Reference Intakes (incl. 2019 sodium/potassium update);
 * B6 upper limit uses the stricter EFSA 2023 values; added-sugar limit from the American Heart Association.
 */
export function targetsFor(age = 7): Record<NutrientKey, Target> {
  const young = age < 9; // 4–8 vs 9–13 DRI groups
  const b6ul = age <= 6 ? 4.5 : age <= 10 ? 6.1 : 8.6;
  return {
    kcal: { kind: 'info', goal: young ? 1400 : 1900, note: young ? 'About 1,200–1,600 for active 4–8 year olds' : 'About 1,600–2,200 for active 9–13 year old boys' },
    protein: { kind: 'goal', goal: young ? 19 : 34 },
    fiber: { kind: 'goal', goal: young ? 25 : 31 },
    omega3: { kind: 'info', note: 'No official daily target for children' },
    iron: { kind: 'goal', goal: young ? 10 : 8, ul: 40, ulFrom: 'all' },
    zinc: { kind: 'goal', goal: young ? 5 : 8, ul: young ? 12 : 23, ulFrom: 'all' },
    magnesium: { kind: 'goal', goal: young ? 130 : 240, ul: young ? 110 : 350, ulFrom: 'supplements', note: 'The upper limit counts supplements only, not food.' },
    calcium: { kind: 'goal', goal: young ? 1000 : 1300, ul: young ? 2500 : 3000, ulFrom: 'all' },
    potassium: { kind: 'goal', goal: young ? 2300 : 2500 },
    vitD: { kind: 'goal', goal: 15, ul: young ? 75 : 100, ulFrom: 'all', note: '15 µg = 600 IU. Sunlight also makes vitamin D.' },
    b6: { kind: 'goal', goal: young ? 0.6 : 1.0, ul: b6ul, ulFrom: 'all', note: 'Upper limit uses Europe’s stricter 2023 value.' },
    b12: { kind: 'goal', goal: young ? 1.2 : 1.8 },
    folate: { kind: 'goal', goal: young ? 200 : 300, ul: young ? 400 : 600, ulFrom: 'supplements', note: 'Upper limit counts supplements only.' },
    thiamin: { kind: 'goal', goal: young ? 0.6 : 0.9 },
    vitC: { kind: 'goal', goal: young ? 25 : 45, ul: young ? 650 : 1200, ulFrom: 'all' },
    vitA: { kind: 'goal', goal: young ? 400 : 600, ul: young ? 900 : 1700, ulFrom: 'supplements', note: 'Upper limit is for preformed vitamin A (supplements), not beta-carotene from veggies.' },
    addedSugar: { kind: 'limit', goal: 25, note: 'American Heart Association: under 25 g a day for kids.' },
    sugar: { kind: 'info' },
    sodium: { kind: 'limit', goal: young ? 1500 : 1800 },
    caffeine: { kind: 'limit', goal: 0, note: 'Pediatricians advise no caffeine for children.' },
  };
}

// ---------------------------------------------------------------- Maths

export function addNutrients(a: Nutrients, b: Nutrients, factor = 1): Nutrients {
  const out: Nutrients = { ...a };
  for (const [k, v] of Object.entries(b) as [NutrientKey, number][]) if (Number.isFinite(v)) out[k] = (out[k] ?? 0) + v * factor;
  return out;
}
export function scaleNutrients(per100: Nutrients, grams: number): Nutrients {
  const out: Nutrients = {};
  for (const [k, v] of Object.entries(per100) as [NutrientKey, number][]) out[k] = round((v * grams) / 100);
  return out;
}
const round = (v: number) => Math.round(v * 1000) / 1000;

export const AMOUNT_FACTOR = { all: 1, some: 0.5, little: 0.25 } as const;

/** Sum of a day's items; `supp` is the part that came from supplements (for supplement-only upper limits). */
export function dayTotals(meals: { foods?: FoodItem[]; amount?: keyof typeof AMOUNT_FACTOR }[]): { all: Nutrients; supp: Nutrients; items: number } {
  let all: Nutrients = {};
  let supp: Nutrients = {};
  let items = 0;
  for (const m of meals) {
    const f = m.amount ? AMOUNT_FACTOR[m.amount] : 1;
    for (const it of m.foods ?? []) {
      items++;
      const factor = it.source === 'supplement' ? 1 : f;
      all = addNutrients(all, it.n, factor);
      if (it.source === 'supplement') supp = addNutrients(supp, it.n, 1);
    }
  }
  return { all, supp, items };
}

export function fmtAmount(v: number | undefined, unit: string): string {
  if (v == null || !Number.isFinite(v)) return '–';
  const d = v >= 100 ? 0 : v >= 10 ? 0 : v >= 1 ? 1 : 2;
  return `${v.toFixed(d).replace(/\.0+$/, '')} ${unit}`;
}

// ---------------------------------------------------------------- Additive checks

const DYES = /\b(red\s*(no\.?\s*)?(3|40)|yellow\s*(no\.?\s*)?[56]|blue\s*(no\.?\s*)?[12]|green\s*(no\.?\s*)?3|allura\s*red|tartrazine|sunset\s*yellow|brilliant\s*blue|erythrosine|indigo\s*carmine|fd\s*&\s*c)\b|\be1(02|04|10|22|24|27|29|32|33|43)\b|en:e1(02|04|10|22|24|27|29|32|33|43)\b/i;
export function hasDyes(text: string) {
  return DYES.test(text);
}

// ---------------------------------------------------------------- Portions

export interface Portion {
  label: string;
  grams: number;
}

// ---------------------------------------------------------------- USDA FoodData Central

export interface FoundFood {
  source: 'usda' | 'off';
  ref: string;
  name: string;
  brand?: string;
  per100: Nutrients;
  portions: Portion[];
  dyes?: boolean;
  caffeine?: boolean;
  ingredients?: string;
  kind?: string;
}

const USDA = 'https://api.nal.usda.gov/fdc/v1';
export const usdaKey = (s: Settings) => s.usdaKey?.trim() || 'DEMO_KEY';

function per100FromUsda(list: any[]): Nutrients {
  const byNum = new Map<string, number>();
  for (const n of list ?? []) {
    const num = String(n.nutrientNumber ?? n.nutrient?.number ?? '');
    const v = n.value ?? n.amount;
    if (num && Number.isFinite(v)) byNum.set(num, v);
  }
  const out: Nutrients = {};
  for (const d of NUTRIENTS) {
    for (const [num, f] of d.usda) {
      if (byNum.has(num)) {
        out[d.key] = round(byNum.get(num)! * f);
        break;
      }
    }
  }
  // EPA (629) + DHA (621), grams → mg
  const epa = byNum.get('629');
  const dha = byNum.get('621');
  if (epa != null || dha != null) out.omega3 = round(((epa ?? 0) + (dha ?? 0)) * 1000);
  return out;
}

function nice(s: string) {
  // USDA branded names are often ALL CAPS
  return s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s(/-])\S/g, (c) => c.toUpperCase()) : s;
}

function fromUsdaSearch(f: any): FoundFood {
  const portions: Portion[] = [];
  if (f.servingSize && /^(g|grm|ml|mlt)$/i.test(f.servingSizeUnit ?? '')) {
    portions.push({ label: f.householdServingFullText ? `${f.householdServingFullText} (${Math.round(f.servingSize)} g)` : `1 serving (${Math.round(f.servingSize)} g)`, grams: f.servingSize });
  }
  for (const m of f.foodMeasures ?? []) {
    if (!m.gramWeight) continue;
    const label = m.disseminationText === 'Quantity not specified' ? 'Typical portion' : m.disseminationText;
    if (label) portions.push({ label: `${label} (${Math.round(m.gramWeight)} g)`, grams: m.gramWeight });
  }
  portions.push({ label: '100 g', grams: 100 });
  const per100 = per100FromUsda(f.foodNutrients);
  const ing = f.ingredients ?? '';
  return {
    source: 'usda',
    ref: String(f.fdcId),
    name: nice(f.description ?? 'Food'),
    brand: f.brandName ? nice(f.brandName) : f.brandOwner ? nice(f.brandOwner) : undefined,
    per100,
    portions,
    ingredients: ing || undefined,
    dyes: ing ? hasDyes(ing) : undefined,
    caffeine: (per100.caffeine ?? 0) > 0,
    kind: f.dataType,
  };
}

export async function searchUsda(query: string, kind: 'common' | 'branded', s: Settings, signal?: AbortSignal): Promise<FoundFood[]> {
  const body = {
    query,
    pageSize: 25,
    dataType: kind === 'common' ? ['Survey (FNDDS)', 'Foundation', 'SR Legacy'] : ['Branded'],
    ...(kind === 'common' ? { sortBy: 'dataType.keyword', sortOrder: 'asc' } : {}),
  };
  const r = await fetch(`${USDA}/foods/search?api_key=${encodeURIComponent(usdaKey(s))}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (r.status === 429) throw new Error(s.usdaKey ? 'Too many searches this hour. Try again later.' : 'The shared demo key is used up for this hour. Add your free USDA key in Settings → Food & nutrition.');
  if (r.status === 403) throw new Error('The USDA key was rejected. Check it in Settings → Food & nutrition.');
  if (!r.ok) throw new Error(`Food search failed (${r.status}).`);
  const j = await r.json();
  return (j.foods ?? []).map(fromUsdaSearch);
}

// ---------------------------------------------------------------- Open Food Facts (barcodes)

const OFF_FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,ingredients_text,ingredients_text_en,additives_tags';

function fromOff(p: any, code: string): FoundFood {
  const nm = p.nutriments ?? {};
  const per100: Nutrients = {};
  for (const d of NUTRIENTS) {
    for (const [k, f] of d.off ?? []) {
      const v = Number(nm[k]);
      if (nm[k] != null && Number.isFinite(v)) {
        per100[d.key] = round(v * f);
        break;
      }
    }
  }
  const epa = Number(nm['eicosapentaenoic-acid_100g']);
  const dha = Number(nm['docosahexaenoic-acid_100g']);
  if (Number.isFinite(epa) || Number.isFinite(dha)) per100.omega3 = round(((Number.isFinite(epa) ? epa : 0) + (Number.isFinite(dha) ? dha : 0)) * 1000);
  const portions: Portion[] = [];
  const sq = Number(p.serving_quantity);
  if (sq > 0) portions.push({ label: `1 serving${p.serving_size ? ` (${p.serving_size})` : ` (${Math.round(sq)} g)`}`, grams: sq });
  portions.push({ label: '100 g', grams: 100 });
  const ing = p.ingredients_text_en || p.ingredients_text || '';
  const additives = (p.additives_tags ?? []).join(' ');
  return {
    source: 'off',
    ref: code,
    name: p.product_name_en || p.product_name || `Product ${code}`,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    per100,
    portions,
    ingredients: ing || undefined,
    dyes: hasDyes(`${ing} ${additives}`),
    caffeine: (per100.caffeine ?? 0) > 0 || /caffeine/i.test(ing),
    kind: 'Barcode',
  };
}

async function offLookup(code: string): Promise<FoundFood | null> {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`, { headers: { 'X-User-Agent': 'BehaviorLog/1.0 (family food log)' } });
  if (!r.ok) return null;
  const j = await r.json();
  return j.status === 1 && j.product ? fromOff(j.product, code) : null;
}

async function usdaBarcode(code: string, s: Settings): Promise<FoundFood | null> {
  const strip = (x: string) => x.replace(/^0+/, '');
  try {
    const r = await fetch(`${USDA}/foods/search?api_key=${encodeURIComponent(usdaKey(s))}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: code, dataType: ['Branded'], pageSize: 5 }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const hit = (j.foods ?? []).find((f: any) => f.gtinUpc && strip(String(f.gtinUpc)) === strip(code));
    return hit ? fromUsdaSearch(hit) : null;
  } catch {
    return null;
  }
}

/**
 * Look up a barcode in both databases. USDA's branded data follows the US label (more vitamins and minerals);
 * Open Food Facts adds products USDA lacks and better ingredient/additive data.
 */
export async function lookupBarcode(code: string, s: Settings): Promise<FoundFood | null> {
  const c = code.replace(/\D/g, '');
  if (c.length < 6) return null;
  const [usda, off] = await Promise.all([usdaBarcode(c, s), offLookup(c).catch(() => null)]);
  if (usda && off) {
    // fill nutrients USDA lacks from OFF, and use OFF's additive check if USDA had no ingredients
    const per100 = { ...off.per100, ...usda.per100 };
    return { ...usda, per100, dyes: usda.ingredients ? usda.dyes : off.dyes, ingredients: usda.ingredients ?? off.ingredients, portions: usda.portions.length > 1 ? usda.portions : off.portions };
  }
  return usda ?? off;
}

/** Make a log item from a found food and a chosen portion. */
export function toItem(f: FoundFood, portion: Portion, qty: number): FoodItem {
  const grams = round(portion.grams * qty);
  return {
    name: f.name,
    brand: f.brand,
    source: f.source,
    ref: f.ref,
    portion: portion.label,
    qty,
    grams,
    n: scaleNutrients(f.per100, grams),
    per100: f.per100,
    flags: [f.dyes && 'dyes', f.caffeine && 'caffeine'].filter(Boolean) as FoodItem['flags'],
  };
}

/** Re-scale an item when its quantity changes. */
export function rescale(it: FoodItem, qty: number): FoodItem {
  if (it.source === 'supplement') {
    const f = qty / (it.qty || 1);
    const n: Nutrients = {};
    for (const [k, v] of Object.entries(it.n) as [NutrientKey, number][]) n[k] = round(v * f);
    return { ...it, qty, n };
  }
  if (!it.per100 || !it.grams) return { ...it, qty };
  const perUnit = it.grams / (it.qty || 1);
  const grams = round(perUnit * qty);
  return { ...it, qty, grams, n: scaleNutrients(it.per100, grams) };
}
