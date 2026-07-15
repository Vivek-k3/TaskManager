'use strict';

const { PlatformAdapter } = require('./base');

const GROCERY = ['dairy', 'breakfast', 'fruits-vegetables', 'snacks', 'beverages', 'staples', 'household', 'personal-care', 'home-kitchen'];

// One adapter per supported platform. To take a platform live, subclass
// PlatformAdapter, implement fetchLive(), and register it here.
const ADAPTERS = [
  // Quick commerce — instant delivery, city-scoped dark stores
  new PlatformAdapter({
    id: 'blinkit', name: 'Blinkit', type: 'quick-commerce', domain: 'blinkit.com',
    categories: [...GROCERY, 'beauty', 'electronics'], discountPct: [2, 18], etaMinutes: [8, 15], cityCoverage: 0.95
  }),
  new PlatformAdapter({
    id: 'zepto', name: 'Zepto', type: 'quick-commerce', domain: 'zeptonow.com',
    categories: [...GROCERY, 'beauty'], discountPct: [3, 22], etaMinutes: [8, 14], cityCoverage: 0.9
  }),
  new PlatformAdapter({
    id: 'instamart', name: 'Swiggy Instamart', type: 'quick-commerce', domain: 'swiggy.com',
    categories: [...GROCERY, 'beauty'], discountPct: [2, 20], etaMinutes: [10, 20], cityCoverage: 0.9
  }),
  new PlatformAdapter({
    id: 'bigbasket', name: 'BigBasket (BB Now)', type: 'quick-commerce', domain: 'bigbasket.com',
    categories: GROCERY, discountPct: [4, 25], etaMinutes: [12, 25], cityCoverage: 0.85
  }),
  new PlatformAdapter({
    id: 'dmart', name: 'DMart Ready', type: 'quick-commerce', domain: 'dmart.in',
    categories: GROCERY, discountPct: [8, 30], etaMinutes: [45, 120], cityCoverage: 0.6
  }),
  new PlatformAdapter({
    id: 'jiomart', name: 'JioMart', type: 'quick-commerce', domain: 'jiomart.com',
    categories: [...GROCERY, 'electronics', 'home-kitchen'], discountPct: [5, 28], etaMinutes: [20, 60], cityCoverage: 0.8
  }),
  new PlatformAdapter({
    id: 'flipkart-minutes', name: 'Flipkart Minutes', type: 'quick-commerce', domain: 'flipkart.com',
    categories: [...GROCERY, 'electronics'], discountPct: [3, 20], etaMinutes: [10, 16], cityCoverage: 0.7
  }),

  // E-commerce — pan-India, standard shipping
  new PlatformAdapter({
    id: 'amazon', name: 'Amazon India', type: 'ecommerce', domain: 'amazon.in',
    categories: 'all', discountPct: [3, 35], etaMinutes: null, cityCoverage: 1
  }),
  new PlatformAdapter({
    id: 'flipkart', name: 'Flipkart', type: 'ecommerce', domain: 'flipkart.com',
    categories: 'all', discountPct: [4, 35], etaMinutes: null, cityCoverage: 1
  }),
  new PlatformAdapter({
    id: 'nykaa', name: 'Nykaa', type: 'ecommerce', domain: 'nykaa.com',
    categories: ['beauty', 'personal-care'], discountPct: [5, 30], etaMinutes: null, cityCoverage: 1
  }),
  new PlatformAdapter({
    id: 'myntra', name: 'Myntra', type: 'ecommerce', domain: 'myntra.com',
    categories: ['fashion', 'beauty'], discountPct: [10, 45], etaMinutes: null, cityCoverage: 1
  })
];

const byId = new Map(ADAPTERS.map((a) => [a.id, a]));

function getAdapter(id) {
  return byId.get(String(id).toLowerCase().trim()) || null;
}

function listAdapters({ type } = {}) {
  return type ? ADAPTERS.filter((a) => a.type === type) : ADAPTERS;
}

// Parse ?platforms=blinkit,zepto — returns { adapters, invalid }.
function selectAdapters(platformsParam, { type } = {}) {
  const pool = listAdapters({ type });
  if (!platformsParam) return { adapters: pool, invalid: [] };

  const wanted = String(platformsParam).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const invalid = wanted.filter((w) => !byId.has(w));
  const adapters = pool.filter((a) => wanted.includes(a.id));
  return { adapters, invalid };
}

module.exports = { ADAPTERS, getAdapter, listAdapters, selectAdapters };
