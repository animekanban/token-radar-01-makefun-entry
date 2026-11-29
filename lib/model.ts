// The radar's scoring model: a sealed snapshot in, a ranked board out.
//
// The board must cover every slug in the snapshot's watchlist (a floor, not a ceiling) and may
// add pre-token protocols below that floor: the early rows the radar exists to surface. A protocol
// counts as pre-token when its index entry records no token (no market cap, no CoinGecko id, no
// symbol); live-token protocols are kept apart and shown with the market's own values, never mixed
// into the ranked board.
//
// radar-3: an implied value is a token valuation in dollars. It starts from the protocol's TVL at
// a stated launch multiple (token_ratio of TVL at the reference scale), then applies diminishing
// returns to scale (exponent tvl_alpha below one, so TVL leads the ranking without deciding it on
// its own), an asymmetric growth factor (a falling protocol is penalised twice as hard as a rising
// one is rewarded), a maturity factor that rewards longevity without suppressing young protocols,
// and a chain-breadth factor. The early radar applies the watchlist rule itself, so no bridge,
// liquid staking or restaking product, no restaked-BTC product, no exchange pool and no wrapped or
// staked name is ever ranked as if it were still to launch a token. Every input is one of the
// snapshot's own ten fields; no protocol name is special-cased: one function scores every row.

/** One protocol entry from the snapshot: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string; // DefiLlama slug, the protocol's key
  name: string; // display name
  category: string | null; // DefiLlama category, or null
  chains: string[]; // chains the protocol runs on
  tvl_usd: number; // total value locked, dollars
  change_7d: number | null; // seven-day TVL change, percent, or null
  mcap_usd: number | null; // market cap, dollars, or null when pre-token
  listed_at: string | null; // listing date, or null
  gecko_id: string | null; // CoinGecko id, or null when pre-token
  symbol: string | null; // token symbol, or null when pre-token
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string; // snapshot date, YYYY-MM-DD
  source: string; // where the snapshot came from
  floor_usd: number; // watchlist TVL floor, dollars
  protocols: SnapshotProtocol[]; // every protocol in the index
  watchlist: string[]; // watchlist slugs
}

/** The model's tunables, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  tvl_floor_usd: number; // TVL floor for the log score, dollars
  tvl_alpha: number; // diminishing-returns exponent on TVL
  token_ratio: number; // token value as a share of TVL at the reference scale
  reference_tvl_usd: number; // TVL at which the token ratio applies, dollars
  growth_weight_pos: number; // reward weight for positive seven-day growth
  growth_weight_neg: number; // penalty weight for negative seven-day growth
  growth_floor: number; // lowest seven-day growth counted, percent
  growth_cap: number; // highest seven-day growth counted, percent
  maturity_floor: number; // maturity multiplier for a brand-new protocol
  maturity_range: number; // extra maturity multiplier at full age
  maturity_days: number; // days to reach the full maturity multiplier
  unknown_age_days: number; // age assumed when the listing date is missing
  chain_breadth_weight: number; // multiplier added per chain, up to six
}

export const MODEL: ModelConstants = {
  tvl_floor_usd: 1_000_000, // $1M floor
  tvl_alpha: 0.6, // diminishing returns
  token_ratio: 0.3, // 30% of TVL at the reference scale
  reference_tvl_usd: 50_000_000, // $50M reference
  growth_weight_pos: 0.6, // rising rewarded
  growth_weight_neg: 1.2, // falling penalised twice as hard
  growth_floor: -60, // -60% floor
  growth_cap: 120, // +120% cap
  maturity_floor: 0.8, // 0.8 for the youngest
  maturity_range: 0.2, // up to 1.0 at full age
  maturity_days: 1095, // three years
  unknown_age_days: 365, // one year when unknown
  chain_breadth_weight: 0.08, // +8% per chain
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string; // what to do
  cost: string; // what it costs
  time: string; // how long it takes
}

/** One row of board.json: a ranked board row. */
export interface BoardRow {
  rank: number; // 1..N, strongest first
  slug: string; // DefiLlama slug
  name: string; // display name
  category: string | null; // DefiLlama category, or null
  chains: string[]; // chains the protocol runs on
  tvl_usd: number; // total value locked, dollars
  change_7d: number | null; // seven-day TVL change, percent, or null
  mcap_usd: number | null; // market cap, null for pre-token rows
  listed_at: string | null; // listing date, or null
  gecko_id: string | null; // CoinGecko id, null for pre-token rows
  symbol: string | null; // token symbol, null for pre-token rows
  token_status: 'pre-token'; // every board row is pre-token
  age_days: number | null; // days since listing, or null
  implied_value_usd: number; // the model's token valuation, dollars
  model: {
    tvl_score: number; // log-scale TVL score
    growth_pct: number; // clamped seven-day growth, percent
    growth_multiplier: number; // growth factor applied
    maturity_multiplier: number; // maturity factor applied
    chain_multiplier: number; // chain-breadth factor applied
    age_days: number | null; // age used by the model, or null
  };
  farm_steps: string[]; // the farm plan, as strings
}

/** The dashboard's compact view of one row, with the farm plan generated in the page. */
export interface RadarRow {
  rank: number; // 1..N
  slug: string; // DefiLlama slug
  name: string; // display name
  category: string | null; // DefiLlama category, or null
  chains: string[]; // chains the protocol runs on
  tvl_usd: number; // total value locked, dollars
  change_7d: number | null; // seven-day TVL change, percent, or null
  mcap_usd: number | null; // market cap, null for pre-token rows
  listed_at: string | null; // listing date, or null
  age_days: number | null; // days since listing, or null
  implied_value_usd: number; // the model's token valuation, dollars
  tvl_score: number; // log-scale TVL score
  growth_multiplier: number; // growth factor applied
  maturity_multiplier: number; // maturity factor applied
  chain_multiplier: number; // chain-breadth factor applied
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string; // DefiLlama slug
  name: string; // display name
  category: string | null; // DefiLlama category, or null
  chains: string[]; // chains the protocol runs on
  tvl_usd: number; // total value locked, dollars
  mcap_usd: number | null; // market cap, dollars, or null
  change_7d: number | null; // seven-day TVL change, percent, or null
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string; // snapshot date
  source: string; // snapshot source
  floor_usd: number; // watchlist TVL floor, dollars
  model: ModelConstants; // the model's tunables
  model_version: string; // the model's version label
  watchlist_size: number; // how many slugs the watchlist holds
  board_size: number; // how many rows the board holds
  early_size: number; // how many rows came from the early radar
  live_size: number; // how many live-token protocols were set aside
  rows: RadarRow[]; // the ranked board, compact form
  live: LiveRow[]; // the live-token set
}

/** Why a snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000; // one day in milliseconds

/** A finite number, else `fallback`. */
function numOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Whole days from `listedAt` to `asOf`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const start = Date.parse(`${asOf}T00:00:00Z`);
  const end = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.max(0, Math.floor((start - end) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSION_MARK = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/; // trailing V1, v2, 1.2 and the like

/** A name carrying a whole word wrapped, staked or staking is a wrapped or staked product. */
const WRAP_WORD = /\bwrapped\b|\bstaked\b|\bstaking\b/i; // whole words only

/** Exchange names: a protocol beginning with one is an exchange's own product. */
const EXCHANGE_NAME = /^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)\b/i; // leading exchange name

/** Categories the watchlist rule excludes from a pre-token ranking, applied only as a transparent filter.
 * The same rule the house used for the watchlist: a bridge, a liquid staking or restaking product, a
 * restaked-BTC product, or an exchange is a wrapped or staked product of a token that already trades,
 * not a protocol still to launch one. */
const BLOCKED_CATEGORIES = new Set([
  'Bridge', // bridges wrap another chain's asset
  'Canonical Bridge', // the chain's own bridge
  'Liquid Staking', // a staked-token receipt
  'Liquid Restaking', // a restaked-token receipt
  'Restaked BTC', // restaked bitcoin
  'CEX', // a centralised exchange's own pool
]);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an excluded wrapper or exchange pool.
 * This is the watchlist rule itself, applied to the early radar too, so the board never ranks a wrapped
 * or staked product of a token that already trades as if it were still to launch one. */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (BLOCKED_CATEGORIES.has(p.category ?? '')) return false;
  if (VERSION_MARK.test(p.name)) return false;
  if (WRAP_WORD.test(p.name)) return false;
  if (EXCHANGE_NAME.test(p.name)) return false;
  return true;
}

/** Log-scale TVL score: large protocols keep scale signal without dominating by raw TVL. */
function logTvl(tvlUsd: number, floorUsd: number): number {
  const safe = Math.max(1, tvlUsd);
  return Math.log(safe / Math.max(1, floorUsd)) / Math.LN10;
}

/** The multipliers and implied value one protocol gets under `model`.
 *
 * radar-3: the implied value is a token valuation in dollars, not a TVL score. It starts from the
 * protocol's TVL at a stated launch multiple (token_ratio of TVL at the reference scale), then applies
 * diminishing returns to scale (a larger TVL earns a smaller multiple, exponent tvl_alpha below one,
 * so TVL leads the ranking without deciding it alone), an asymmetric growth factor (a falling
 * protocol is penalised twice as hard as a rising one is rewarded), a maturity factor that rewards
 * longevity without suppressing young protocols, and a chain-breadth factor. Every input is one of
 * the snapshot's own ten fields; no protocol name is special-cased. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; tvlScore: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, numOr(protocol.change_7d, 0)));
  const growthMult = growthPct >= 0
    ? 1 + (growthPct / 100) * model.growth_weight_pos
    : 1 + (growthPct / 100) * model.growth_weight_neg;
  const ageForModel = age ?? model.unknown_age_days;
  const clampedAge = Math.min(Math.max(ageForModel, 0), model.maturity_days);
  const maturityMult = model.maturity_floor + (clampedAge / model.maturity_days) * model.maturity_range;
  const breadth = Math.min(protocol.chains.length, 6);
  const chainMult = 1 + model.chain_breadth_weight * breadth;
  const score = logTvl(protocol.tvl_usd, model.tvl_floor_usd);
  const base = protocol.tvl_usd * model.token_ratio;
  const scale = Math.pow(protocol.tvl_usd / model.reference_tvl_usd, model.tvl_alpha - 1);
  const implied = Math.max(1, Math.round(base * scale * growthMult * maturityMult * chainMult));
  return { implied, growthPct, growthMult, maturityMult, chainMult, tvlScore: score, age };
}

/** The snapshot's protocols indexed by slug. */
function indexBySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

const to4dp = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = indexBySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const found = index.get(slug);
    if (found !== undefined) chosen.set(slug, found);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a
  // replacement for a watchlist row: a chosen protocol stays chosen.
  const candidates = snapshot.protocols.filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd);
  candidates.sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  for (const p of candidates.slice(0, EARLY_ROWS)) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const result = impliedValue(p, snapshot.as_of, model);
    return { p, ...result };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      tvl_score: to4dp(s.tvlScore),
      growth_pct: s.growthPct,
      growth_multiplier: to4dp(s.growthMult),
      maturity_multiplier: to4dp(s.maturityMult),
      chain_multiplier: to4dp(s.chainMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(renderStep),
  }));
}

/** One step as a single string: its action, then its cost and time, within the gate's 20..600 characters. */
export function renderStep(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function primaryChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function stakeSize(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdWindow(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionText(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Put $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('liquidity manager') || c.includes('farm')) return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave the position open.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset with ${name} and hold the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('option') || c.includes('basis trading')) return `Place $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Commit $${capital} and open one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('index')) return `Put $${capital} into a ${name} vault on ${chain} and hold the shares.`;
  if (c.includes('stable')) return `Mint or hold $${capital} of the stable asset via ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and keep holding it.`;
  if (c.includes('insurance')) return `Purchase $${capital} of cover through ${name} on ${chain} and keep the policy.`;
  if (c.includes('marketplace') || c.includes('otc')) return `List or fill $${capital} of size via ${name} on ${chain}, and note the order reference.`;
  if (c.includes('payment') || c.includes('card')) return `Send $${capital} of on-chain value via ${name} on ${chain} and keep the settlement record.`;
  if (c.includes('privacy')) return `Send one $${capital} privacy-preserving transfer via ${name} on ${chain} and keep the proof hash.`;
  if (c.includes('governance') || c.includes('incentive')) return `Link the farm wallet to ${name} on ${chain}, finish one eligible incentive action, and save the claim record.`;
  return `Put $${capital} of USDC into ${name} on ${chain} and leave the position open.`;
}

/**
 * One protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const primary = primaryChain(p);
  const stake = stakeSize(p);
  const window = holdWindow(age);
  const act = actionText(p, stake, primary);
  return [
    {
      text: `Open a fresh wallet holding only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: act,
      cost: `$${stake} of capital and about $${stake >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Do one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Keep the position open for at least ${window} days so the activity is counted in more than one snapshot.`,
      cost: `the $${stake} stays in the position`,
      time: `${window} days`,
    },
    {
      text: `Write the wallet, dates, transaction hashes and position size into a local farm log before any withdrawal.`,
      cost: 'nothing but the log',
      time: '10 minutes',
    },
    {
      text: `Check the position after each weekly action; unwind only through the protocol's own published interface and keep the exit record.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  const live = snapshot.protocols.filter((p) => !isPreToken(p) && p.category !== 'CEX');
  live.sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd);
  return live.slice(0, LIVE_ROWS).map((p) => ({
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    mcap_usd: p.mcap_usd,
    change_7d: p.change_7d,
  }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    tvl_score: row.model.tvl_score,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json does not parse as JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object at the top level');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json is missing its as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json is missing its source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json is missing its floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json is missing its protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json is missing its watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    const hasIdentity = typeof p.slug === 'string' && typeof p.name === 'string';
    const hasTvl = typeof p.tvl_usd === 'number' && Number.isFinite(p.tvl_usd);
    if (!hasIdentity || !hasTvl) {
      throw new SnapshotError(`snapshot.json's protocol ${i} is missing a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board is missing ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] !== i + 1) return `rank ${i + 1} reads ${ranks[i]}`;
  }
  for (let i = 1; i < board.length; i++) {
    if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} sits above row ${i} on implied value`;
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows carry the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} carries ${steps.length} farm steps`;
    for (const s of steps) {
      if (s.length < 20 || s.length > 600) return `${r.slug} carries a farm step of ${s.length} characters`;
    }
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} carries implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
