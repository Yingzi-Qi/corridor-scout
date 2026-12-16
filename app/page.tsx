import { useEffect, useMemo, useRef, useState } from "react";
import {
  SPEED_OPTIONS,
  adjust,
  compare,
  defaults,
  exchangeCost,
  fromSearch,
  isParetoEfficient,
  methodKeys,
  methods,
  toSearch,
  type Dataset,
  type Filters,
  type Method,
  type Offer,
} from "./comparison";
import RouteMap from "./RouteMap";

const repo = "https://github.com/Yingzi-Qi/corridor-scout";
const flags: Record<string, string> = {
  Bangladesh: "🇧🇩",
  Ghana: "🇬🇭",
  India: "🇮🇳",
  Kenya: "🇰🇪",
  Pakistan: "🇵🇰",
  Philippines: "🇵🇭",
  "South Africa": "🇿🇦",
  Tanzania: "🇹🇿",
  Thailand: "🇹🇭",
  Uganda: "🇺🇬",
};
const icons = {
  down: "m6 9 6 6 6-6",
  right: "M4 12h16m-6-6 6 6-6 6",
  next: "m9 6 6 6-6 6",
  external: "M6 18 18 6M7 6h11v11",
  sliders: "M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6m10 4v6",
  reset: "M3 4v6h6M3 10a9 9 0 1 1 2 8",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  close: "m6 6 12 12M18 6 6 18",
  info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.2",
};
function Icon({ name, size = 17 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const moneyFormat = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const money = (value: number) => moneyFormat.format(value);
const pounds = (value: number) => money(value).replace(/\.00$/, "");
const percent = (value: number) => value.toFixed(2) + "%";
const speed = (s: string) => (s === "Less than one hour" ? "Under 1 hr" : s.replace("3-5", "3–5"));
const display = (s: string) =>
  (
    ({
      Internet: "Online",
      "Call Center": "Phone",
      All: "Any",
      "Bank account transfer": "Bank transfer",
    }) as Record<string, string>
  )[s] ?? s;
const methodNames = { access: "Channel", funding: "Pay with", receiving: "Receive via" };
// Offline copies keep filters in the fragment because file URLs restrict changes to the query string.
const offline = location.protocol === "file:";
const currentSearch = () => (offline ? (location.hash.split("?")[1] ?? "") : location.search);
const tabLink = (name: string) => {
  const search = currentSearch();
  return "#" + name + (offline && search ? "?" + search : "");
};
function comparisonUrl(data: Dataset, filters: Filters, hash: string) {
  const search = toSearch(data, filters);
  return offline ? "#compare" + search : location.pathname + search + hash;
}
const viewName = () => {
  switch (location.hash.split("?")[0]) {
    case "#overview":
    case "#routes":
      return "routes";
    case "#about":
    case "#methodology":
      return "about";
    default:
      return "compare";
  }
};

function Flag({ name }: { name: string }) {
  return (
    <span className="flag" aria-hidden="true">
      {flags[name] ?? "🇬🇧"}
    </span>
  );
}

type PickerProps = {
  label: string;
  value: string;
  onSelect: (value: string) => void;
  options: { value: string; label: string }[];
  country?: boolean;
};
function Picker({ label, value, onSelect, options, country }: PickerProps) {
  return (
    <label className="picker">
      <span className="field-label">{label}</span>
      <span className="pick-value">
        {country && <Flag name={value} />}
        <span>{options.find((o) => o.value === value)?.label}</span>
        <Icon name="down" />
      </span>
      <select aria-label={label} value={value} onChange={(e) => onSelect(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Quote({ offer: o, all }: { offer: Offer; all: Offer[] }) {
  const exchange = exchangeCost(o);
  return (
    <div className="details" data-source={o.id}>
      <dl>
        <div>
          <dt>Transfer fee</dt>
          <dd>
            {money(o.feeAmount)} <span>{percent(o.feePct)}</span>
          </dd>
        </div>
        <div>
          <dt>Exchange-rate {o.fxMarginPct < 0 ? "advantage" : "markup"}</dt>
          <dd>
            {money(exchange)} <span>{percent(o.fxMarginPct)}</span>
          </dd>
        </div>
        <div>
          <dt>Estimated cost</dt>
          <dd>
            {money(o.estimatedTotalCost)} <span>{percent(o.totalCostPct)}</span>
          </dd>
        </div>
        <div>
          <dt>Delivery</dt>
          <dd>{speed(o.speed)}</dd>
        </div>
        <div>
          <dt>Pay with</dt>
          <dd>{display(o.fundingMethod)}</dd>
        </div>
        <div>
          <dt>Receive via</dt>
          <dd>{o.receiveMethod}</dd>
        </div>
        <div>
          <dt>Channel</dt>
          <dd>{display(o.accessPoint)}</dd>
        </div>
        <div>
          <dt>Collected</dt>
          <dd>
            {new Date(o.collectionDate + "T00:00:00Z").toLocaleDateString("en-GB", {
              year: "numeric",
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            })}
          </dd>
        </div>
      </dl>
      {o.fxMarginPct < 0 && (
        <p>
          A better rate than the World Bank benchmark offsets{" "}
          {o.totalCostPct < 0
            ? "the full fee. A negative cost is not a cash rebate."
            : "part of the fee."}
        </p>
      )}
      {Math.abs(o.estimatedTotalCost - o.feeAmount - exchange) >= 0.005 && (
        <p>
          The World Bank rounds rates and totals separately, so the figures can differ by a penny or
          two.
        </p>
      )}
      {o.note && <p>{o.note}</p>}
      <div className="detail-source">
        <span>World Bank row {o.sourceRowId}</span>
        {isParetoEfficient(o, all) && <span>No other offer beats this on both cost and speed.</span>}
      </div>
    </div>
  );
}

// Draw signed fee and FX components on one scale. A favourable FX rate extends left of zero.
function Bar({
  offer,
  low,
  high,
  unit,
}: {
  offer: Offer;
  low: number;
  high: number;
  unit: "money" | "percent";
}) {
  const fee = unit === "money" ? offer.feeAmount : offer.feePct;
  const fx = unit === "money" ? exchangeCost(offer) : offer.fxMarginPct;
  const width = (value: number) => (value / (high - low)) * 100 + "%";
  const pos = (value: number) => width(value - low);
  const fmt = unit === "money" ? money : percent;
  return (
    <span
      className="track"
      role="img"
      aria-label={"Fee " + fmt(fee) + ", exchange-rate markup " + fmt(fx)}
    >
      {low < 0 && <i className="zero" style={{ left: pos(0) }} />}
      <i className="fee-colour" style={{ left: pos(0), width: width(fee) }} />
      <i className="fx-colour" style={{ left: pos(fx < 0 ? fx : fee), width: width(Math.abs(fx)) }} />
    </span>
  );
}

function Results({
  data,
  filters,
  reset,
  widen,
}: {
  data: Dataset;
  filters: Filters;
  reset: () => void;
  widen: () => void;
}) {
  const { ranked, qualifying, fastest, matching } = useMemo(
    () => compare(data, filters),
    [data, filters],
  );
  const [unit, setUnit] = useState<"money" | "percent">("money");
  const [selection, setSelection] = useState<{ filters: Filters; id: string } | null>(null);
  const selected = selection?.filters === filters ? selection.id : "";
  const toggle = (id: string) => setSelection(selected === id ? null : { filters, id });
  const [best] = ranked;
  if (!best)
    return (
      <section className="empty" role="status">
        <h2>No matching quotes</h2>
        <p>
          {matching.length
            ? "No recorded service met this deadline."
            : "Try another combination of payment methods."}
        </p>
        <button className="primary" onClick={matching.length ? widen : reset}>
          {matching.length ? "Show all speeds" : "Reset filters"}
        </button>
      </section>
    );
  const channel = filters.access === "All" ? "" : display(filters.access).toLowerCase() + " ";
  const price = (o: Offer) =>
    unit === "money" ? money(o.estimatedTotalCost) : percent(o.totalCostPct);
  const fx = (o: Offer) => (unit === "money" ? exchangeCost(o) : o.fxMarginPct);
  const low = Math.min(0, ...ranked.map(fx));
  const high = Math.max(
    0.01,
    ...ranked.map((o) => (unit === "money" ? o.feeAmount : o.feePct) + Math.max(fx(o), 0)),
  );
  const gap = ranked.at(-1)!.estimatedTotalCost - best.estimatedTotalCost;
  const fastId = "fastest-" + fastest.id;
  return (
    <section className="results" aria-labelledby="results-title">
      <div className="section-top">
        <h2 id="results-title">Provider costs</h2>
        <span className="results-sub" aria-live="polite">
          <span>
            {qualifying.length} {channel}
            {qualifying.length === 1 ? "quote" : "quotes"} ·{" "}
          </span>
          {data.metadata.period}
        </span>
        <div className="seg unit" role="group" aria-label="Cost units">
          <button
            aria-label="Show pounds"
            aria-pressed={unit === "money"}
            onClick={() => setUnit("money")}
          >
            £
          </button>
          <button
            aria-label="Show percentages"
            aria-pressed={unit === "percent"}
            onClick={() => setUnit("percent")}
          >
            %
          </button>
        </div>
      </div>
      <div className="providers">
        <div className="provider-grid columns">
          <span>Provider</span>
          <span>Delivery</span>
          <span className="legend">
            <span>
              <i className="fee-colour" />
              Transfer fee
            </span>
            <span>
              <i className="fx-colour" />
              Rate markup
            </span>
          </span>
          <span className="cost">Total cost</span>
        </div>
        {ranked.map((o) => (
          <div className="provider" key={o.provider}>
            <button
              className="provider-grid quote"
              data-quote={o.id}
              aria-expanded={selected === o.id}
              onClick={() => toggle(o.id)}
            >
              <span className="provider-name">
                {o.provider}
                {o.totalCostPct === best.totalCostPct && ranked.length > 1 && (
                  <span className="best">Lowest</span>
                )}
              </span>
              <span className="delivery">{speed(o.speed)}</span>
              <Bar offer={o} low={low} high={high} unit={unit} />
              <strong className="cost">{price(o)}</strong>
              <Icon name="down" />
            </button>
            {selected === o.id && <Quote offer={o} all={qualifying} />}
          </div>
        ))}
        {low < 0 && (
          <p className="caution">
            Left of zero, a favourable exchange rate offsets the fee. Negative costs are relative to the
            benchmark.
          </p>
        )}
      </div>
      <div className="after-table">
        <span>
          {ranked.length > 1 ? (
            <>
              <strong>{money(gap)}</strong> between lowest and highest
            </>
          ) : (
            "One provider matched"
          )}
        </span>
        <button
          className="fastest"
          data-fastest={fastest.id}
          aria-expanded={selected === fastId}
          onClick={() => toggle(fastId)}
        >
          <Icon name="time" size={15} /> Fastest · {fastest.provider} · {speed(fastest.speed)}{" "}
          <Icon name="down" size={14} />
        </button>
      </div>
      {selected === fastId && <Quote offer={fastest} all={qualifying} />}
      <p className="fine">
        Lowest cost per provider. Payment methods may vary. <a href={tabLink("about")}>How it works</a>
      </p>
    </section>
  );
}

function Compare({
  data,
  filters,
  apply,
}: {
  data: Dataset;
  filters: Filters;
  apply: (next: Filters) => void;
}) {
  const [show, setShow] = useState(false);
  const [notice, setNotice] = useState("");
  const { metadata, offers } = data;
  const standard = defaults(data, filters.destination);
  const changed = methodKeys.filter((key) => filters[key] !== standard[key]);
  const amounts = [
    ...new Map(
      offers
        .filter((o) => o.destination === filters.destination)
        .map((o) => [o.benchmarkAmount, o.sendAmount]),
    ),
  ].sort(([a], [b]) => a - b);
  const base = offers.filter(
    (o) => o.destination === filters.destination && o.benchmarkAmount === filters.benchmark,
  );
  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    if (filters[key] === value) return;
    const desired = { ...filters, [key]: value };
    const next = adjust(data, desired, key);
    const cleared = methodKeys.filter((m) => desired[m] !== next[m]);
    setNotice(
      cleared.length
        ? "Unavailable filters cleared: " + cleared.map((m) => methodNames[m]).join(", ")
        : "",
    );
    apply(next);
  }
  function reset() {
    apply(standard);
    setNotice("");
  }
  const modified =
    changed.length > 0 ||
    filters.benchmark !== standard.benchmark ||
    filters.maxSpeed !== standard.maxSpeed;
  return (
    <>
      <section className="intro">
        <div>
          <h1>
            What does a transfer <em>really</em> cost?
          </h1>
          <p>
            I built this to see when a £0 fee still costs more.{" "}
            <a href={tabLink("about")}>
              See why <Icon name="right" size={16} />
            </a>
          </p>
        </div>
        <RouteMap destination={filters.destination} />
      </section>
      <section className="controls" aria-label="Transfer details">
        <div className="inputs">
          <div className="origin">
            <span className="field-label">From</span>
            <span className="pick-value">
              <Flag name="UK" />
              <span>UK</span>
            </span>
            <Icon name="right" size={18} />
          </div>
          <Picker
            label="To"
            country
            value={filters.destination}
            options={metadata.destinations.map((o) => ({ label: o, value: o }))}
            onSelect={(v) => update("destination", v)}
          />
          <div className="amount" role="group" aria-label="Amount sent">
            <span className="field-label">Amount sent</span>
            <div className="seg">
              {amounts.map(([a, send]) => (
                <button
                  key={a}
                  aria-pressed={filters.benchmark === a}
                  onClick={() => update("benchmark", a)}
                >
                  {pounds(send)}
                </button>
              ))}
            </div>
          </div>
          <Picker
            label="Delivery"
            value={String(filters.maxSpeed)}
            options={SPEED_OPTIONS.map((o) => ({ ...o, value: String(o.value) }))}
            onSelect={(v) => update("maxSpeed", Number(v))}
          />
          <button
            className="more"
            aria-expanded={show}
            aria-controls="methods"
            onClick={() => setShow(!show)}
          >
            <Icon name="sliders" size={19} />
            Filters {changed.length > 0 && <span>{changed.length}</span>}
          </button>
        </div>
        <div className="methods" id="methods" hidden={!show}>
          {methodKeys.map((key: Method) => (
            <Picker
              key={key}
              label={methodNames[key]}
              value={filters[key]}
              options={["All", ...new Set(base.map((o) => o[methods[key]]).sort())].map((value) => ({
                value,
                label: display(value),
              }))}
              onSelect={(v) => update(key, v)}
            />
          ))}
          <button className="reset" onClick={reset} disabled={!modified}>
            <Icon name="reset" size={16} />
            Reset
          </button>
        </div>
      </section>
      {!show && modified && (
        <div className="applied">
          {changed.map((key) => (
            <span key={key}>
              {methodNames[key]} · {display(filters[key])}
            </span>
          ))}
          <button className="reset" onClick={reset}>
            <Icon name="reset" size={14} />
            Reset
          </button>
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
      <Results data={data} filters={filters} reset={reset} widen={() => update("maxSpeed", 99)} />
    </>
  );
}

const drivers = {
  All: "All",
  "Fee difference": "Fees",
  "FX-margin difference": "Rate markup",
  Mixed: "Both",
};
function Routes({ data, open }: { data: Dataset; open: (f: Filters) => void }) {
  const [by, setBy] = useState("All");
  const routes = data.analysis.corridorRankings;
  const maximum = Math.max(0.01, ...routes.map((r) => r.spreadAmount));
  const initial = defaults(data);
  const amount = compare(data, initial).base[0].sendAmount;
  return (
    <section className="routes">
      <div className="intro">
        <div>
          <h1>
            Where’s the biggest <em>cost gap?</em>
          </h1>
          <p>
            {data.metadata.period} · {pounds(amount)} from the UK · Online · Within {initial.maxSpeed}{" "}
            days
          </p>
        </div>
      </div>
      <div className="section-top">
        <h2>Cost gaps</h2>
        <div className="seg" role="group" aria-label="Filter by main cost difference">
          {Object.entries(drivers).map(([key, label]) => (
            <button key={key} aria-pressed={by === key} onClick={() => setBy(key)}>
              {label}{" "}
              <span>{routes.filter((r) => key === "All" || key === r.primaryGapDriver).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="providers">
        <div className="route-grid columns">
          <span>Rank</span>
          <span>Destination</span>
          <span>Cost gap</span>
          <span>Lowest cost</span>
          <span>Main difference</span>
        </div>
        {routes.map(
          (r, i) =>
            (by === "All" || by === r.primaryGapDriver) && (
              <button
                key={r.destination}
                className="route-grid route"
                onClick={() => open(defaults(data, r.destination))}
              >
                <span className="rank">{i + 1}</span>
                <span className="country">
                  <Flag name={r.destination} />
                  {r.destination}
                </span>
                <span className="gap">
                  <strong>{money(r.spreadAmount)}</strong>
                  <i className="track">
                    <i
                      className="fee-colour"
                      style={{ width: (100 * r.spreadAmount) / maximum + "%" }}
                    />
                  </i>
                  <small>{r.spreadPctPoints.toFixed(2)} pp</small>
                </span>
                <span className="least">
                  {r.lowestProvider} <small>{percent(r.lowestCostPct)}</small>
                </span>
                <span className="driver">{drivers[r.primaryGapDriver as keyof typeof drivers]}</span>
                <Icon name="next" size={16} />
              </button>
            ),
        )}
      </div>
      <p className="fine">
        Gap = highest minus lowest cost. <span className="pp-note">“pp” means percentage points.</span>{" "}
        <a href={tabLink("about")}>How it works</a>
      </p>
    </section>
  );
}

function About({ data, open }: { data: Dataset; open: (f: Filters) => void }) {
  const { metadata: m, analysis } = data;
  const example = {
    ...defaults(data, "Thailand"),
    benchmark: 500,
    funding: "Bank account transfer",
    receiving: "Bank account",
  };
  const quotes = compare(data, example).ranked;
  const cheapest = quotes[0];
  const zero = quotes.find(
    (o) =>
      o.feeAmount === 0 &&
      o.estimatedTotalCost > cheapest.estimatedTotalCost &&
      o.collectionDate === cheapest.collectionDate,
  );
  return (
    <section className="about">
      <div className="intro">
        <div>
          <h1>
            Why I built <em>Corridor Scout</em>
          </h1>
          <p>
            A £0 fee is easy to spot. What I couldn’t tell was how much I’d pay through the exchange
            rate. I built Corridor Scout to show both costs in pounds.
          </p>
        </div>
      </div>
      {zero && cheapest.feeAmount > 0 && (
        <article className="example">
          <div>
            <h2>{pounds(cheapest.sendAmount)} to Thailand</h2>
            <p>
              {zero.provider} quoted no fee, but its exchange rate brought the cost to{" "}
              <b>{money(zero.estimatedTotalCost)}</b>. {cheapest.provider} quoted a{" "}
              <b>{money(cheapest.feeAmount)}</b> fee and cost{" "}
              <b>{money(cheapest.estimatedTotalCost)}</b> in total.
            </p>
            <button className="text-link" onClick={() => open(example)}>
              Compare these quotes <Icon name="right" />
            </button>
          </div>
          <RouteMap destination="Thailand" />
        </article>
      )}
      <div className="method">
        <h2>How it works</h2>
        <p>
          I compared {m.sourceRecordCount} historical quotes from {m.providers.length} providers. Choose
          a destination and deadline to see each provider’s cheapest matching offer. Faster delivery
          breaks ties.
        </p>
        <details>
          <summary>
            How total cost is calculated
            <Icon name="down" />
          </summary>
          <p>
            Total cost combines the transfer fee and the exchange-rate markup against the World Bank’s
            reference rate. Pound amounts are estimates. Rounding can affect the last penny.
          </p>
          <p>
            A rate better than the benchmark offsets some or all of the fee. A negative cost measures
            that difference. No cash rebate is implied.
          </p>
        </details>
        <details>
          <summary>
            How routes are ranked
            <Icon name="down" />
          </summary>
          <p>
            The route rankings use online transfers of{" "}
            {pounds(compare(data, defaults(data)).base[0].sendAmount)} delivered within{" "}
            {analysis.filters.maxSpeedDays} days. The gap compares the highest and lowest provider
            minimums. Payment methods can differ.
          </p>
          <p>
            The larger absolute difference determines the label. “Both” means the fee and rate
            differences are within 0.25 percentage points of each other.
          </p>
        </details>
        <details>
          <summary>
            Data and limitations
            <Icon name="down" />
          </summary>
          <p>
            World Bank, Remittance Prices Worldwide, {m.period} · {m.license}. {m.sourceRecordCount}{" "}
            quotes at two amounts give {m.recordCount} observations. These are historical quotes. Actual
            costs and delivery times may differ.
          </p>
          <p className="links">
            <a href={m.sourceUrl} target="_blank" rel="noreferrer">
              Source data ↗
            </a>
            <a href={m.methodologyUrl} target="_blank" rel="noreferrer">
              Methodology ↗
            </a>
            <a href={repo + "/tree/main/pipeline"} target="_blank" rel="noreferrer">
              Data pipeline ↗
            </a>
          </p>
        </details>
      </div>
    </section>
  );
}

function Dashboard({ data }: { data: Dataset }) {
  const [view, setView] = useState(viewName);
  const [filters, setFilters] = useState(() => fromSearch(data, currentSearch()));
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    function navigation() {
      setFilters(fromSearch(data, currentSearch()));
      setView(viewName());
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    window.addEventListener("popstate", navigation);
    return () => window.removeEventListener("popstate", navigation);
  }, [data]);
  function open(filters: Filters) {
    history.pushState(null, "", comparisonUrl(data, filters, "#compare"));
    setFilters(filters);
    setView("compare");
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function apply(next: Filters) {
    history.replaceState(null, "", comparisonUrl(data, next, location.hash));
    setFilters(next);
  }
  return (
    <>
      <button className="skip" onClick={() => main.current?.focus()}>
        Skip to content
      </button>
      <header>
        <div className="wrap header-inner">
          <a className="brand" href={tabLink("compare")}>
            <img src={import.meta.env.BASE_URL + "favicon.svg"} width="33" height="33" alt="" />
            Corridor Scout
          </a>
          <nav aria-label="Main">
            {[
              ["compare", "Compare"],
              ["routes", "All routes"],
              ["about", "About"],
            ].map(([id, label]) => (
              <a key={id} aria-current={view === id ? "page" : undefined} href={tabLink(id)}>
                {label}
              </a>
            ))}
          </nav>
          <a className="github" href={repo} target="_blank" rel="noreferrer">
            <Icon name="code" size={18} />
            GitHub <Icon name="external" size={14} />
          </a>
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="wrap">
        {view === "routes" ? (
          <Routes data={data} open={open} />
        ) : view === "about" ? (
          <About data={data} open={open} />
        ) : (
          <Compare data={data} filters={filters} apply={apply} />
        )}
      </main>
      <footer className="wrap">
        <span>Built by Yingzi Qi</span>
        <a href={data.metadata.sourceUrl} target="_blank" rel="noreferrer">
          World Bank · {data.metadata.period} · Historical quotes <Icon name="external" size={14} />
        </a>
      </footer>
    </>
  );
}

export default function Home() {
  const [data, setData] = useState<Dataset>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    const timeout = setTimeout(() => {
      controller.abort();
      setFailed(true);
    }, 15000);
    fetch(import.meta.env.BASE_URL + "corridor-data.json", { signal })
      .then((res) => {
        if (!res.ok) throw Error("Cannot fetch quotes");
        return res.json();
      })
      .then((d: Dataset) => {
        if (
          !d.metadata?.destinations?.length ||
          !d.offers?.length ||
          !d.analysis?.corridorRankings?.length ||
          !d.analysis.filters ||
          !compare(d, defaults(d)).ranked.length
        )
          throw Error("Incomplete quotes");
        if (!signal.aborted) setData(d);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);
  if (data) return <Dashboard data={data} />;
  return (
    <main className="loading">
      <img src={import.meta.env.BASE_URL + "favicon.svg"} alt="" width="44" height="44" />
      <p role={failed ? "alert" : "status"}>
        {failed ? "Couldn’t load the quotes." : "Loading quotes…"}
      </p>
      {failed && (
        <button
          className="primary"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      )}
    </main>
  );
}
