import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  adjust,
  bestOfferPerProvider,
  compare,
  defaults,
  exchangeCost,
  fromSearch,
  isParetoEfficient,
  toSearch,
} from "../app/comparison.ts";

// Small, synthetic quotes keep edge cases independent of quarterly price changes.
function quote(id, provider, totalCostPct, speedDays, overrides = {}) {
  return {
    id,
    provider,
    totalCostPct,
    speedDays,
    destination: "West Bay",
    sendAmount: 130,
    benchmarkAmount: 200,
    accessPoint: "Internet",
    fundingMethod: "Debit card",
    receiveMethod: "Bank account",
    ...overrides,
  };
}

const cheap = quote("a1", "A", 1, 2);
const rapid = quote("a2", "A", 3, 0.04);
const other = quote("b1", "B", 4, 0.04);
const cash = quote("c1", "C", 2, 1, {
  accessPoint: "Agent",
  fundingMethod: "Cash",
  receiveMethod: "Cash",
});
const data = {
  metadata: { destinations: ["East Bay", "West Bay"] },
  analysis: {
    filters: { benchmarkAmount: 200, maxSpeedDays: 2, accessPoint: "Internet" },
    corridorRankings: [{ destination: "West Bay" }, { destination: "East Bay" }],
  },
  offers: [
    cheap,
    other,
    rapid,
    cash,
    quote("a3", "A", 0.1, 5, { fundingMethod: "Credit card" }),
    quote("a4", "A", 0.2, 1, { destination: "East Bay" }),
    quote("b2", "B", 0.5, 0.04, { destination: "East Bay", sendAmount: 325, benchmarkAmount: 500 }),
  ],
};

test("rank one minimum per provider by cost, then speed, preserving negative costs and exact ties", () => {
  const faster = quote("a5", "A", 1, 1);
  const tie = quote("a6", "A", 1, 1);
  const credit = quote("c2", "C", -1, 5);
  const slower = quote("b3", "B", 1, 2);
  const offers = Object.freeze([slower, cheap, rapid, faster, credit, tie]);
  assert.deepEqual(bestOfferPerProvider(offers), [credit, faster, slower]);
});

test("rank after filtering and find the fastest across all qualifying services", () => {
  const result = compare(data, defaults(data));
  assert.deepEqual(result.qualifying, [cheap, other, rapid]);
  assert.deepEqual(result.ranked, [cheap, other]);
  assert.equal(result.fastest, rapid); // A's fastest service is not its cheapest.
  assert.equal(isParetoEfficient(rapid, result.qualifying), true);
  assert.equal(isParetoEfficient(other, result.qualifying), false);
  assert.equal(isParetoEfficient(cheap, result.qualifying), true);
});

test("equal offers remain efficient, but an equally priced faster option dominates", () => {
  const tie = quote("b4", "B", 1, 2);
  const faster = quote("b5", "B", 1, 1);
  assert.equal(isParetoEfficient(cheap, [cheap, tie]), true);
  assert.equal(isParetoEfficient(cheap, [cheap, faster]), false);
});

test("the most recent method wins and only incompatible methods clear", () => {
  const filters = Object.freeze({ ...defaults(data), funding: "Cash", receiving: "Cash" });
  const next = adjust(data, filters, "funding");
  assert.deepEqual(next, { ...filters, access: "All" });
  assert.deepEqual(compare(data, next).ranked, [cash]);
  assert.deepEqual(adjust(data, filters, "access"), defaults(data));
  assert.deepEqual(adjust(data, filters, "receiving"), next);
});

test("switching destinations preserves compatible choices without relaxing the deadline", () => {
  const filters = {
    ...defaults(data, "East Bay"),
    funding: "Debit card",
    receiving: "Cash",
    maxSpeed: 0.04,
  };
  const next = adjust(data, filters, "destination");
  assert.deepEqual(next, { ...filters, receiving: "All" });
  const result = compare(data, next);
  assert.equal(result.matching.length, 1);
  assert.deepEqual(result.qualifying, []);
  assert.deepEqual(result.ranked, []);
  assert.equal(result.fastest, undefined);
});

test("share links use the actual send amount and round-trip methods, spaces and fractional days", () => {
  assert.equal(toSearch(data, defaults(data)), "");
  const filters = {
    destination: "East Bay",
    benchmark: 500,
    maxSpeed: 0.04,
    access: "All",
    funding: "Debit card",
    receiving: "Bank account",
  };
  const query = toSearch(data, filters);
  assert.equal(new URLSearchParams(query).get("amount"), "325");
  assert.deepEqual(fromSearch(data, query), filters);
  assert.deepEqual(
    compare(data, filters).ranked.map((o) => o.id),
    ["b2"],
  );
});

test("malformed share links ignore unknown destinations, amounts, deadlines and methods", () => {
  const query = "?to=Unknown&amount=500&days=-1&funding=Unknown&receiving=Unknown";
  assert.deepEqual(fromSearch(data, query), defaults(data));
});

test("the explorer reproduces each published route's fixed comparison after a data refresh", async () => {
  const url = new URL("../public/corridor-data.json", import.meta.url);
  const published = JSON.parse(await readFile(url, "utf8"));
  for (const route of published.analysis.corridorRankings) {
    const { ranked } = compare(published, defaults(published, route.destination));
    assert.equal(ranked.length, route.providerCount, route.destination);
    assert.equal(ranked[0].totalCostPct, route.lowestCostPct, route.destination);
    assert.equal(ranked.at(-1).totalCostPct, route.highestCostPct, route.destination);
  }
});

test("a rounded total never invents an exchange-rate markup or discount", () => {
  const offer = { sendAmount: 120, feeAmount: 2.07, estimatedTotalCost: 2.06, fxMarginPct: 0 };
  assert.equal(exchangeCost(offer), 0);
  assert.equal(exchangeCost({ ...offer, fxMarginPct: -0.25 }), -0.3);
});
