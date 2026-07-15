'use strict';

module.exports = {
  port: process.env.PORT || 4000,

  // Credits charged per successful API call, per endpoint.
  creditCost: {
    search: 1,
    item: 1,
    eta: 1,
    compare: 2 // fans out to every quick-commerce platform
  },

  // Credits granted to every newly issued API key.
  signupCredits: 100,

  // Sliding-window rate limit per API key.
  rateLimit: {
    windowMs: 60_000,
    maxRequests: 120
  },

  // Upstream responses are cached briefly; quick-commerce prices move fast.
  cacheTtlMs: 30_000,

  // File-backed persistence for API keys / credits.
  keyStorePath: process.env.QC_KEYSTORE_PATH || `${__dirname}/../data/keys.json`
};
