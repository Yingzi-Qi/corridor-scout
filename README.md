# Corridor Scout

[Compare transfers](https://yingzi-qi.github.io/corridor-scout/) · [All routes](https://yingzi-qi.github.io/corridor-scout/#routes) · [World Bank data](https://remittanceprices.worldbank.org/data-download)

I wanted to know when a £0 transfer fee still costs more. I built Corridor Scout to find the cheapest transfer that would arrive on time, including what I’d pay through the exchange rate.

[Try £300 from the UK to Thailand](https://yingzi-qi.github.io/corridor-scout/?to=Thailand&amount=300&funding=Bank+account+transfer&receiving=Bank+account#compare). On 20 August 2025, WorldRemit quoted no fee, but its exchange rate brought the estimated cost to £10.23. Wise quoted a £2.95 fee and cost £3.12 in total. Both quotes were for online transfers between bank accounts.

## Reading the results

The Q3 2025 sample covers 197 historical World Bank quotes from five providers across ten UK routes. Each quote covers two amounts, £120 and £300. Prices and delivery times can change.

- **Compare** shows each provider’s cheapest matching offer. Faster delivery breaks ties. Expand a provider to inspect the fee, exchange-rate margin and source record. A negative cost means the rate beat the reference rate by more than the fee.
- **All routes** assumes £120 sent online for delivery within five days. Payment methods can vary. The gap is the highest provider cost minus the lowest. Compare opens on the route with the widest gap.
- **Share a comparison** by copying the address bar. The URL keeps the destination, amount in pounds, deadline and method filters. The results reflect the dataset available when the link opens.

## Run locally

Use Node.js 22.13+ and pnpm 11.19.0. The dashboard includes the processed data.

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

## Reproduce the data and build

The [Python pipeline](pipeline/README.md) validates the workbook, extracts UK quotes, ranks offers and writes `public/corridor-data.json`. With Python 3.12 in a virtual environment, run the following from the repository root.

```bash
python3 -m pip install -r requirements.txt
python3 -m pipeline.run --period 2025_3Q
pnpm run check
```

Pass a local workbook as a positional argument or use `--download-url` for another release. Omit `--period` for the latest period matching the configured UK routes and providers.

`pnpm run check` runs TypeScript checks, Python and Node tests, and the GitHub Pages build in `docs/`. The [refresh workflow](.github/workflows/refresh-data.yml) runs quarterly or on demand. If the workbook URL changes, update `SOURCE_URL` in [settings.py](pipeline/settings.py) or pass `download_url` when triggering a refresh.

Data adapted from the World Bank’s *Remittance Prices Worldwide* under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
