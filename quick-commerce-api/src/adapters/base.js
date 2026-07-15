'use strict';

const { unitFloat, intBetween } = require('../core/hash');
const { getProduct, searchProducts } = require('../core/catalog');

/**
 * PlatformAdapter — one instance per platform.
 *
 * Every platform speaks the same interface: search(), getItem(), getEta(),
 * isServiceable(). Responses are normalized to the unified offer schema so
 * callers never see platform-specific payloads.
 *
 * DATA SOURCE: out of the box each adapter answers from a deterministic
 * simulated data layer (seeded from platform+product+city, so results are
 * stable across calls — same shape and behavior as live data). To wire a real
 * upstream (partner API, licensed data feed), override `fetchLive()` in a
 * subclass; when it returns a value the simulation is bypassed.
 */
class PlatformAdapter {
  /**
   * @param {object} cfg
   * @param {string} cfg.id             platform slug, e.g. "blinkit"
   * @param {string} cfg.name           display name
   * @param {'quick-commerce'|'ecommerce'} cfg.type
   * @param {string[]|'all'} cfg.categories  catalog categories this platform carries
   * @param {string} cfg.domain         storefront domain for deep links
   * @param {[number,number]} cfg.discountPct  min/max discount off MRP
   * @param {[number,number]} cfg.etaMinutes   delivery window (quick-commerce only)
   * @param {number} cfg.cityCoverage   0..1 fraction of cities serviced
   */
  constructor(cfg) {
    Object.assign(this, cfg);
  }

  /**
   * Integration point for real platform data. Return `null` (default) to use
   * the simulated layer, or an object matching the unified schema of the
   * corresponding method (`op` is 'search' | 'item' | 'eta').
   */
  // eslint-disable-next-line no-unused-vars
  async fetchLive(op, params) {
    return null;
  }

  isServiceable(cityId) {
    if (this.type === 'ecommerce') return true; // pan-India shipping
    return unitFloat('svc', this.id, cityId) < this.cityCoverage;
  }

  carriesCategory(category) {
    return this.categories === 'all' || this.categories.includes(category);
  }

  platformItemId(productId) {
    return `${this.id}_${productId}`;
  }

  // Reverse of platformItemId — accepts both "blinkit_p1001" and "p1001".
  resolveProductId(itemId) {
    const raw = String(itemId);
    const prefix = `${this.id}_`;
    return raw.startsWith(prefix) ? raw.slice(prefix.length) : raw;
  }

  buildOffer(product, city) {
    const seed = [this.id, product.id, city.id];

    const discountSpan = this.discountPct[1] - this.discountPct[0];
    const discountPct = this.discountPct[0] + unitFloat('disc', ...seed) * discountSpan;
    const price = Math.max(1, Math.round(product.mrp * (1 - discountPct / 100)));

    const inStock = unitFloat('stock', ...seed) > 0.12; // ~88% availability
    const stockQty = inStock ? intBetween(3, 60, 'qty', ...seed) : 0;

    const rating = Math.round((3.7 + unitFloat('rating', this.id, product.id) * 1.2) * 10) / 10;
    const ratingCount = intBetween(25, 12000, 'rc', this.id, product.id);

    const offer = {
      platform: this.id,
      platform_name: this.name,
      platform_type: this.type,
      item_id: this.platformItemId(product.id),
      name: product.name,
      brand: product.brand,
      category: product.category,
      quantity: product.quantity,
      image_url: `https://cdn.${this.domain}/images/products/${product.id}.jpg`,
      mrp: product.mrp,
      price,
      discount_pct: Math.round(((product.mrp - price) / product.mrp) * 100),
      currency: 'INR',
      in_stock: inStock,
      stock_qty: stockQty,
      rating,
      rating_count: ratingCount,
      buy_link: `https://www.${this.domain}/p/${encodeURIComponent(
        product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      )}/${this.platformItemId(product.id)}`
    };

    if (this.type === 'quick-commerce') {
      offer.delivery = this.buildEta(city);
    } else {
      const days = intBetween(1, 4, 'shipdays', this.id, city.id);
      offer.delivery = { type: 'standard', eta_text: `${days}-${days + 2} days` };
    }
    return offer;
  }

  buildEta(city) {
    const open = this.storeOpen(city);
    const base = intBetween(this.etaMinutes[0], this.etaMinutes[1], 'eta', this.id, city.id);
    return {
      type: 'instant',
      store_status: open ? 'open' : 'closed',
      eta_minutes: open ? base : null,
      eta_text: open ? `${base} mins` : 'Store closed'
    };
  }

  storeOpen(city) {
    // Dark stores typically run 06:00–00:00 IST; a small per-(platform,city)
    // jitter keeps some stores closed at the margins.
    const istHour = (new Date().getUTCHours() + 5.5) % 24;
    const opensAt = 6 + unitFloat('open', this.id, city.id); // 6:00–7:00
    const closesAt = 23 + unitFloat('close', this.id, city.id); // 23:00–24:00
    return istHour >= opensAt && istHour < closesAt;
  }

  async search(query, city) {
    const live = await this.fetchLive('search', { query, city });
    if (live) return live;

    if (!this.isServiceable(city.id)) return [];
    return searchProducts(query)
      .filter((p) => this.carriesCategory(p.category))
      .map((p) => this.buildOffer(p, city));
  }

  async getItem(itemId, city) {
    const live = await this.fetchLive('item', { itemId, city });
    if (live) return live;

    if (!this.isServiceable(city.id)) return null;
    const product = getProduct(this.resolveProductId(itemId));
    if (!product || !this.carriesCategory(product.category)) return null;
    return this.buildOffer(product, city);
  }

  async getEta(city) {
    const live = await this.fetchLive('eta', { city });
    if (live) return live;

    if (this.type !== 'quick-commerce') return null;
    if (!this.isServiceable(city.id)) {
      return {
        platform: this.id,
        platform_name: this.name,
        serviceable: false,
        store_status: 'not-serviceable',
        eta_minutes: null,
        eta_text: 'Not serviceable at this location'
      };
    }
    const eta = this.buildEta(city);
    return {
      platform: this.id,
      platform_name: this.name,
      serviceable: true,
      store_status: eta.store_status,
      eta_minutes: eta.eta_minutes,
      eta_text: eta.eta_text
    };
  }
}

module.exports = { PlatformAdapter };
