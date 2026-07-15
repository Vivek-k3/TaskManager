'use strict';

const express = require('express');
const config = require('../config');
const { resolveLocation, CITIES } = require('../core/cities');
const { TtlCache } = require('../core/cache');
const { listAdapters, selectAdapters, getAdapter } = require('../adapters');
const { getProduct, searchProducts } = require('../core/catalog');
const { auth } = require('../middleware/auth');

function badRequest(res, message, extra = {}) {
  return res.status(400).json({ error: 'bad_request', message, ...extra });
}

// Resolve ?city= / ?lat=&lng= or respond 400/422. Returns null on failure.
function requireLocation(req, res) {
  const loc = resolveLocation(req.query);
  if (loc) return loc;

  if (!req.query.city && !(req.query.lat && req.query.lng)) {
    badRequest(res, 'Provide a location: either ?city=<id> or ?lat=&lng=.', {
      supported_cities: CITIES.map((c) => c.id)
    });
  } else {
    res.status(422).json({
      error: 'not_serviceable',
      message: 'No supported city within 60 km of the given location.',
      supported_cities: CITIES.map((c) => c.id)
    });
  }
  return null;
}

function createV1Router(keyStore) {
  const router = express.Router();
  const cache = new TtlCache(config.cacheTtlMs);

  // ---------------------------------------------------------------- account
  router.post('/account/signup', (req, res) => {
    const { email, name } = req.body || {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return badRequest(res, 'A valid email is required.');
    }
    const rec = keyStore.issueKey({ email, name });
    res.status(201).json({
      message: `API key created with ${rec.credits} free credits. Pass it in the x-api-key header.`,
      api_key: rec.key,
      credits: rec.credits,
      created_at: rec.created_at
    });
  });

  router.get('/account/usage', (req, res) => {
    const key = req.headers['x-api-key'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const rec = keyStore.get(key);
    if (!rec) return res.status(401).json({ error: 'invalid_api_key', message: 'Unknown API key.' });
    res.json({
      email: rec.email,
      credits_remaining: rec.credits,
      credits_used: rec.total_used,
      created_at: rec.created_at
    });
  });

  // -------------------------------------------------------------- platforms
  router.get('/platforms', (req, res) => {
    res.json({
      count: listAdapters().length,
      platforms: listAdapters().map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        instant_delivery: a.type === 'quick-commerce',
        categories: a.categories === 'all' ? 'all' : a.categories
      }))
    });
  });

  // ----------------------------------------------------------------- search
  // GET /v1/search?q=milk&city=bangalore[&platforms=blinkit,zepto][&in_stock=true][&sort=price]
  router.get('/search', auth(keyStore, 'search'), async (req, res, next) => {
    try {
      const started = Date.now();
      const q = (req.query.q || '').trim();
      if (!q) return badRequest(res, 'Query parameter ?q= is required.');
      const loc = requireLocation(req, res);
      if (!loc) return;

      const { adapters, invalid } = selectAdapters(req.query.platforms);
      if (invalid.length) {
        return badRequest(res, `Unknown platform(s): ${invalid.join(', ')}.`, {
          supported_platforms: listAdapters().map((a) => a.id)
        });
      }

      const cacheKey = `search|${q.toLowerCase()}|${loc.city.id}|${adapters.map((a) => a.id).join(',')}`;
      let results = cache.get(cacheKey);
      if (!results) {
        const perPlatform = await Promise.all(adapters.map((a) => a.search(q, loc.city)));
        results = perPlatform.flat();
        cache.set(cacheKey, results);
      }

      let out = results;
      if (String(req.query.in_stock) === 'true') out = out.filter((r) => r.in_stock);
      if (req.query.sort === 'price') out = [...out].sort((a, b) => a.price - b.price);
      else if (req.query.sort === 'discount') out = [...out].sort((a, b) => b.discount_pct - a.discount_pct);
      else if (req.query.sort === 'rating') out = [...out].sort((a, b) => b.rating - a.rating);

      const limit = Math.min(Number(req.query.limit) || 50, 100);
      res.json({
        query: q,
        city: loc.city.id,
        count: Math.min(out.length, limit),
        total: out.length,
        latency_ms: Date.now() - started,
        results: out.slice(0, limit)
      });
    } catch (err) {
      next(err);
    }
  });

  // ------------------------------------------------------------------- item
  // GET /v1/item?id=blinkit_p1001&city=bangalore
  //   or ?id=p1001&platform=zepto
  router.get('/item', auth(keyStore, 'item'), async (req, res, next) => {
    try {
      const started = Date.now();
      const id = (req.query.id || '').trim();
      if (!id) return badRequest(res, 'Query parameter ?id= is required (e.g. blinkit_p1001).');
      const loc = requireLocation(req, res);
      if (!loc) return;

      const platformId = req.query.platform || id.split('_')[0];
      const adapter = getAdapter(platformId);
      if (!adapter) {
        return badRequest(res, `Unknown platform "${platformId}". Use an item_id like blinkit_p1001 or pass ?platform=.`, {
          supported_platforms: listAdapters().map((a) => a.id)
        });
      }

      const cacheKey = `item|${adapter.id}|${id}|${loc.city.id}`;
      let item = cache.get(cacheKey);
      if (item === undefined) {
        item = await adapter.getItem(id, loc.city);
        cache.set(cacheKey, item);
      }
      if (!item) {
        return res.status(404).json({
          error: 'item_not_found',
          message: `No item "${id}" on ${adapter.name} at ${loc.city.name} (not carried or not serviceable).`
        });
      }
      res.json({ city: loc.city.id, latency_ms: Date.now() - started, item });
    } catch (err) {
      next(err);
    }
  });

  // -------------------------------------------------------------------- eta
  // GET /v1/eta?city=bangalore[&platforms=blinkit,zepto]  (quick commerce only)
  router.get('/eta', auth(keyStore, 'eta'), async (req, res, next) => {
    try {
      const started = Date.now();
      const loc = requireLocation(req, res);
      if (!loc) return;

      const { adapters, invalid } = selectAdapters(req.query.platforms, { type: 'quick-commerce' });
      if (invalid.length) {
        return badRequest(res, `Unknown platform(s): ${invalid.join(', ')}.`, {
          supported_platforms: listAdapters({ type: 'quick-commerce' }).map((a) => a.id)
        });
      }

      const etas = (await Promise.all(adapters.map((a) => a.getEta(loc.city)))).filter(Boolean);
      etas.sort((a, b) => (a.eta_minutes ?? Infinity) - (b.eta_minutes ?? Infinity));
      res.json({ city: loc.city.id, latency_ms: Date.now() - started, count: etas.length, etas });
    } catch (err) {
      next(err);
    }
  });

  // ---------------------------------------------------------------- compare
  // GET /v1/compare?id=p1001&city=bangalore   — one product across all platforms
  // GET /v1/compare?q=milk 500ml&city=...     — best text match, then compare
  router.get('/compare', auth(keyStore, 'compare'), async (req, res, next) => {
    try {
      const started = Date.now();
      const loc = requireLocation(req, res);
      if (!loc) return;

      let product = null;
      if (req.query.id) {
        product = getProduct(String(req.query.id).replace(/^[a-z-]+_/, ''));
      } else if (req.query.q) {
        product = searchProducts(req.query.q)[0] || null;
      } else {
        return badRequest(res, 'Provide ?id=<product_id> or ?q=<query> to compare.');
      }
      if (!product) {
        return res.status(404).json({ error: 'product_not_found', message: 'No matching product in the catalog.' });
      }

      const offers = (
        await Promise.all(listAdapters().map((a) => a.getItem(product.id, loc.city)))
      ).filter(Boolean);
      offers.sort((a, b) => a.price - b.price);

      const inStock = offers.filter((o) => o.in_stock);
      res.json({
        product: { id: product.id, name: product.name, brand: product.brand, quantity: product.quantity, mrp: product.mrp },
        city: loc.city.id,
        latency_ms: Date.now() - started,
        best_price: inStock[0] ? { platform: inStock[0].platform, price: inStock[0].price, buy_link: inStock[0].buy_link } : null,
        offers
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = { createV1Router };
