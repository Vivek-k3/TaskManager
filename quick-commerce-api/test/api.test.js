'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createApp } = require('../src/app');
const { KeyStore } = require('../src/store/apiKeys');

let server;
let baseUrl;
let apiKey;
let tmpDir;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qc-test-'));
  const keyStore = new KeyStore(path.join(tmpDir, 'keys.json'));
  const app = createApp({ keyStore });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function api(pathname, opts = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    ...opts,
    headers: { 'content-type': 'application/json', ...(apiKey ? { 'x-api-key': apiKey } : {}), ...opts.headers }
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('signup issues a key with 100 credits', async () => {
  const { status, body } = await api('/v1/account/signup', {
    method: 'POST',
    body: JSON.stringify({ email: 'dev@example.com', name: 'Dev' })
  });
  assert.equal(status, 201);
  assert.match(body.api_key, /^qc_live_/);
  assert.equal(body.credits, 100);
  apiKey = body.api_key;
});

test('signup rejects invalid email', async () => {
  const { status } = await api('/v1/account/signup', { method: 'POST', body: JSON.stringify({ email: 'nope' }) });
  assert.equal(status, 400);
});

test('platforms endpoint is free and lists all 11 platforms', async () => {
  const { status, body } = await api('/v1/platforms', { headers: { 'x-api-key': '' } });
  assert.equal(status, 200);
  assert.equal(body.count, 11);
  const ids = body.platforms.map((p) => p.id);
  for (const expected of ['blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'jiomart', 'flipkart-minutes', 'amazon', 'flipkart', 'nykaa', 'myntra']) {
    assert.ok(ids.includes(expected), `missing platform ${expected}`);
  }
});

test('search requires an API key', async () => {
  const res = await fetch(`${baseUrl}/v1/search?q=milk&city=bangalore`);
  assert.equal(res.status, 401);
});

test('search returns unified offers and charges 1 credit', async () => {
  const { status, body, headers } = await api('/v1/search?q=milk&city=bangalore');
  assert.equal(status, 200);
  assert.ok(body.total > 0, 'expected results for milk');
  const offer = body.results[0];
  for (const field of ['platform', 'item_id', 'name', 'price', 'mrp', 'in_stock', 'buy_link', 'delivery']) {
    assert.ok(field in offer, `offer missing ${field}`);
  }
  assert.equal(headers.get('x-credits-cost'), '1');
});

test('search supports lat/lng resolution and platform filter', async () => {
  const { status, body } = await api('/v1/search?q=milk&lat=12.93&lng=77.61&platforms=blinkit,zepto');
  assert.equal(status, 200);
  assert.equal(body.city, 'bangalore');
  assert.ok(body.results.every((r) => ['blinkit', 'zepto'].includes(r.platform)));
});

test('search sort=price is ascending', async () => {
  const { body } = await api('/v1/search?q=milk&city=delhi&sort=price');
  const prices = body.results.map((r) => r.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('search rejects unknown platform and unserviceable location', async () => {
  const bad = await api('/v1/search?q=milk&city=bangalore&platforms=quickmart');
  assert.equal(bad.status, 400);
  const far = await api('/v1/search?q=milk&lat=10.0&lng=92.0'); // Andaman Sea
  assert.equal(far.status, 422);
});

test('item returns a deterministic offer', async () => {
  const a = await api('/v1/item?id=blinkit_p1001&city=bangalore');
  const b = await api('/v1/item?id=blinkit_p1001&city=bangalore');
  assert.equal(a.status, 200);
  assert.equal(a.body.item.platform, 'blinkit');
  assert.equal(a.body.item.price, b.body.item.price, 'same item+city must price identically');
});

test('item 404s for a platform that does not carry the category', async () => {
  // p7002 (jeans, fashion) is not carried by BigBasket.
  const { status } = await api('/v1/item?id=bigbasket_p7002&city=bangalore');
  assert.equal(status, 404);
});

test('eta lists only quick-commerce platforms, fastest first', async () => {
  const { status, body } = await api('/v1/eta?city=mumbai');
  assert.equal(status, 200);
  assert.ok(body.count >= 5);
  assert.ok(body.etas.every((e) => !['amazon', 'flipkart', 'nykaa', 'myntra'].includes(e.platform)));
  const mins = body.etas.filter((e) => e.eta_minutes != null).map((e) => e.eta_minutes);
  assert.deepEqual(mins, [...mins].sort((a, b) => a - b));
});

test('compare returns cross-platform offers sorted by price', async () => {
  const { status, body, headers } = await api('/v1/compare?id=p1001&city=bangalore');
  assert.equal(status, 200);
  assert.equal(headers.get('x-credits-cost'), '2');
  assert.ok(body.offers.length >= 3, 'milk should be on several platforms');
  const prices = body.offers.map((o) => o.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.ok(body.best_price === null || body.best_price.price <= prices[prices.length - 1]);
});

test('usage reflects credits consumed', async () => {
  const { status, body } = await api('/v1/account/usage');
  assert.equal(status, 200);
  assert.ok(body.credits_used > 0);
  assert.equal(body.credits_remaining + body.credits_used, 100);
});

test('credits run out with a 402', async () => {
  const { body: signup } = await api('/v1/account/signup', {
    method: 'POST',
    body: JSON.stringify({ email: 'broke@example.com' })
  });
  const poorKey = signup.api_key;
  // Burn all 100 credits on the cheapest endpoint.
  for (let i = 0; i < 100; i++) {
    const r = await fetch(`${baseUrl}/v1/eta?city=pune`, { headers: { 'x-api-key': poorKey } });
    assert.equal(r.status, 200);
  }
  const broke = await fetch(`${baseUrl}/v1/eta?city=pune`, { headers: { 'x-api-key': poorKey } });
  assert.equal(broke.status, 402);
});
