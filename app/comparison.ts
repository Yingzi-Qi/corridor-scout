export type Offer = {
  id: string;
  sourceRowId: string;
  period: string;
  origin: string;
  destination: string;
  provider: string;
  providerType: string;
  fundingMethod: string;
  accessPoint: string;
  receiveMethod: string;
  speed: string;
  speedDays: number;
  benchmarkAmount: number;
  benchmarkCurrency: string;
  sendAmount: number;
  sendCurrency: string;
  feeAmount: number;
  feePct: number;
  fxMarginPct: number;
  totalCostPct: number;
  estimatedTotalCost: number;
  providerFxRate: number;
  interbankFxRate: number;
  collectionDate: string;
  coverage: string;
  note: string;
};

export type Dataset = {
  metadata: {
    title: string;
    sourceUrl: string;
    methodologyUrl: string;
    license: string;
    period: string;
    origin: string;
    recordCount: number;
    sourceRecordCount: number;
    providers: string[];
    destinations: string[];
  };
  analysis: {
    scope: string;
    filters: {
      benchmarkAmount: number;
      benchmarkCurrency: string;
      accessPoint: string;
      maxSpeedDays: number;
    };
    findings: string[];
    corridorRankings: Array<{
      destination: string;
      providerCount: number;
      lowestProvider: string;
      lowestCostPct: number;
      highestProvider: string;
      highestCostPct: number;
      spreadPctPoints: number;
      spreadAmount: number;
      sendCurrency: string;
      feeGapPctPoints: number;
      fxGapPctPoints: number;
      primaryGapDriver: string;
    }>;
  };
  offers: Offer[];
};

export const SPEED_OPTIONS = [
  { label: "Under one hour", value: 0.04 },
  { label: "Same day", value: 0.5 },
  { label: "By next day", value: 1 },
  { label: "Within 2 days", value: 2 },
  { label: "Within 5 days", value: 5 },
  { label: "Any speed", value: 99 },
];

// The source rounds total cost and FX separately. Subtracting the fee can create a spurious markup.
export function exchangeCost(offer: Offer) {
  return (offer.sendAmount * offer.fxMarginPct) / 100;
}

export function bestOfferPerProvider(offers: Offer[]) {
  const best = new Map<string, Offer>();
  offers.forEach((offer) => {
    const current = best.get(offer.provider);
    if (
      !current ||
      offer.totalCostPct < current.totalCostPct ||
      (offer.totalCostPct === current.totalCostPct && offer.speedDays < current.speedDays)
    ) {
      best.set(offer.provider, offer);
    }
  });
  return [...best.values()].sort(
    (a, b) => a.totalCostPct - b.totalCostPct || a.speedDays - b.speedDays,
  );
}

export function isParetoEfficient(offer: Offer, offers: Offer[]) {
  return !offers.some(
    (candidate) =>
      candidate.id !== offer.id &&
      candidate.totalCostPct <= offer.totalCostPct &&
      candidate.speedDays <= offer.speedDays &&
      (candidate.totalCostPct < offer.totalCostPct || candidate.speedDays < offer.speedDays),
  );
}

export type Filters = {
  destination: string;
  benchmark: number;
  maxSpeed: number;
  access: string;
  funding: string;
  receiving: string;
};

export function defaults(
  data: Dataset,
  destination = data.analysis.corridorRankings[0].destination,
): Filters {
  const scope = data.analysis.filters;
  return {
    destination,
    benchmark: scope.benchmarkAmount,
    maxSpeed: scope.maxSpeedDays,
    access: scope.accessPoint,
    funding: "All",
    receiving: "All",
  };
}

export const methods = {
  access: "accessPoint",
  funding: "fundingMethod",
  receiving: "receiveMethod",
} as const;

export type Method = keyof typeof methods;
export const methodKeys = Object.keys(methods) as Method[];

export function baseOffers(data: Dataset, filters: Filters) {
  return data.offers.filter(
    (o) => o.destination === filters.destination && o.benchmarkAmount === filters.benchmark,
  );
}

function matches(offer: Offer, filters: Filters) {
  return methodKeys.every((key) => filters[key] === "All" || offer[methods[key]] === filters[key]);
}

// Hold the user's most recent choice fixed, then keep every compatible constraint.
// A tight deadline should show an empty state, never silently relax the deadline.
export function adjust(data: Dataset, filters: Filters, changed?: keyof Filters) {
  const next = { ...filters };
  const available = baseOffers(data, next);
  let possible = available;
  const order = methodKeys.filter((key) => key !== changed);
  if (changed && methodKeys.includes(changed as Method)) order.unshift(changed as Method);
  for (const key of order) {
    if (next[key] === "All") continue;
    const choices = possible.filter((offer) => offer[methods[key]] === next[key]);
    if (choices.length) possible = choices;
    else next[key] = "All";
  }
  return next;
}

export function compare(data: Dataset, filters: Filters) {
  const base = baseOffers(data, filters);
  const matching = base.filter((o) => matches(o, filters));
  const qualifying = matching.filter((o) => o.speedDays <= filters.maxSpeed);
  const ranked = bestOfferPerProvider(qualifying);
  const fastest = [...qualifying].sort(
    (a, b) => a.speedDays - b.speedDays || a.totalCostPct - b.totalCostPct,
  )[0];
  return { base, matching, qualifying, ranked, fastest };
}

export function fromSearch(data: Dataset, search: string) {
  const params = new URLSearchParams(search);
  const filters = defaults(data);
  const to = params.get("to");
  if (to && data.metadata.destinations.includes(to)) filters.destination = to;
  const amount = Number(params.get("amount"));
  const record = data.offers.find(
    (o) => o.destination === filters.destination && o.sendAmount === amount,
  );
  if (record) filters.benchmark = record.benchmarkAmount;
  const days = Number(params.get("days"));
  if (SPEED_OPTIONS.some((s) => s.value === days)) filters.maxSpeed = days;
  for (const key of methodKeys) filters[key] = params.get(key) || filters[key];
  return adjust(data, filters);
}

export function toSearch(data: Dataset, filters: Filters) {
  const initial = defaults(data);
  const params = new URLSearchParams();
  if (filters.destination !== initial.destination) params.set("to", filters.destination);
  const first = baseOffers(data, filters)[0];
  if (first && filters.benchmark !== initial.benchmark) params.set("amount", String(first.sendAmount));
  if (filters.maxSpeed !== initial.maxSpeed) params.set("days", String(filters.maxSpeed));
  for (const key of methodKeys) if (filters[key] !== initial[key]) params.set(key, filters[key]);
  return params.size ? "?" + params.toString() : "";
}
