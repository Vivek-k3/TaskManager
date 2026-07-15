# Quick Commerce API

A unified REST API for product **search**, **live pricing**, **availability**, and **delivery ETA** across India's quick-commerce and e-commerce platforms — one request, one schema, every platform.

| Type | Platforms |
|---|---|
| Quick commerce (instant delivery) | Blinkit, Zepto, Swiggy Instamart, BigBasket (BB Now), DMart Ready, JioMart, Flipkart Minutes |
| E-commerce (standard shipping) | Amazon India, Flipkart, Nykaa, Myntra |

Built for price-comparison apps, inventory/price monitoring, and commerce dashboards.

## Quick start

```bash
cd quick-commerce-api
npm install
npm start          # http://localhost:4000
```

Get a key (100 free credits) and search:

```bash
curl -s -X POST localhost:4000/v1/account/signup \
  -H 'content-type: application/json' \
  -d '{"email":"you@example.com"}'
# → { "api_key": "qc_live_...", "credits": 100 }

curl -s 'localhost:4000/v1/search?q=milk&city=bangalore&sort=price' \
  -H 'x-api-key: qc_live_...'
```

Example offer (same shape from every platform):

```json
{
  "platform": "blinkit",
  "platform_name": "Blinkit",
  "platform_type": "quick-commerce",
  "item_id": "blinkit_p1001",
  "name": "Amul Taaza Toned Milk",
  "brand": "Amul",
  "quantity": "500 ml",
  "mrp": 29,
  "price": 27,
  "discount_pct": 7,
  "currency": "INR",
  "in_stock": true,
  "stock_qty": 42,
  "rating": 4.6,
  "rating_count": 8123,
  "buy_link": "https://www.blinkit.com/p/amul-taaza-toned-milk/blinkit_p1001",
  "delivery": { "type": "instant", "store_status": "open", "eta_minutes": 9, "eta_text": "9 mins" }
}
```

## Endpoints

| Endpoint | Credits | Description |
|---|---|---|
| `POST /v1/account/signup` | free | Issue an API key with 100 free credits |
| `GET /v1/account/usage` | free | Credit balance + lifetime usage |
| `GET /v1/platforms` | free | Supported platforms and their categories |
| `GET /v1/search?q=&city=` | 1 | Location-aware search across platforms; filters: `platforms`, `in_stock`, `sort=price\|discount\|rating`, `limit` |
| `GET /v1/item?id=blinkit_p1001&city=` | 1 | Live price/stock/ETA for one platform item |
| `GET /v1/eta?city=` | 1 | Store status + delivery ETA per quick-commerce platform, fastest first |
| `GET /v1/compare?id=p1001&city=` (or `?q=`) | 2 | One product priced across **all** platforms, with `best_price` |

- **Location**: every commerce endpoint takes `?city=<id>` (see `/v1/platforms` docs / `src/core/cities.js` — 12 metros) **or** `?lat=&lng=` (snapped to the nearest serviceable city within 60 km, else `422`).
- **Auth**: `x-api-key` header or `Authorization: Bearer`. Unknown key → `401`, empty balance → `402`.
- **Billing**: credits are deducted only on successful (2xx) responses; every metered response returns `x-credits-cost` / `x-credits-remaining` headers.
- **Rate limit**: 120 req/min per key (`429` + `Retry-After`).
- **Caching**: upstream lookups cached 30 s.

Full request/response schemas: [`openapi.yaml`](openapi.yaml) (served at `GET /openapi.yaml`).

## Architecture

```
src/
  server.js            bootstrap
  app.js               express app, health, root index
  config.js            credits, rate limits, cache TTL
  routes/v1.js         /search /item /eta /compare /platforms /account
  middleware/
    auth.js            API-key auth + credit metering (charge on 2xx only)
    rateLimit.js       sliding-window per-key limiter
  adapters/
    base.js            PlatformAdapter — the unified platform interface
    index.js           registry of 11 platform adapters
  core/
    catalog.js         canonical product catalog (unified product ids)
    cities.js          serviceable cities + lat/lng resolution
    cache.js           in-process TTL cache
    hash.js            deterministic seeding for the simulated data layer
  store/apiKeys.js     file-backed key + credit ledger
```

Every platform is a `PlatformAdapter` speaking one interface (`search`, `getItem`, `getEta`, `isServiceable`), so route handlers never see platform-specific payloads — adding a platform is one registry entry.

### Data source — read this

Blinkit, Zepto, Instamart, etc. **do not offer public APIs**. Commercial aggregators run licensed feeds or scraping infrastructure with proxy fleets — that part cannot be shipped in a repo. So:

- Out of the box, adapters answer from a **deterministic simulated data layer**: a real Indian product catalog with per-(platform, product, city) pricing, stock, ratings, and ETAs derived from a stable hash — identical inputs always return identical data, and response shapes are exactly what a live integration would return.
- To take a platform live, subclass `PlatformAdapter` and implement **`fetchLive(op, params)`** (see `src/adapters/base.js`). When it returns data, the simulation is bypassed — no route or schema changes needed.

### Scaling notes

Single-instance friendly by design: in-process cache, in-process rate limiter, JSON-file key store. For multi-instance deployments swap `core/cache.js` for Redis, back `middleware/rateLimit.js` with Redis, and move `store/apiKeys.js` to Postgres — each is a drop-in seam.

## Tests

```bash
npm test    # node --test — covers auth, credits, all endpoints, error paths
```
