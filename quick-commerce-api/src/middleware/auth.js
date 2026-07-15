'use strict';

const config = require('../config');

// API-key auth + credit metering. The key comes from the `x-api-key` header
// (or `Authorization: Bearer <key>`). Each route declares its credit cost;
// credits are only charged after the handler succeeds (2xx).
function auth(keyStore, costName) {
  const cost = config.creditCost[costName];

  return (req, res, next) => {
    const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const key = req.headers['x-api-key'] || bearer;

    if (!key) {
      return res.status(401).json({
        error: 'missing_api_key',
        message: 'Pass your API key in the x-api-key header. Get one free at POST /v1/account/signup.'
      });
    }

    const rec = keyStore.get(key);
    if (!rec) {
      return res.status(401).json({ error: 'invalid_api_key', message: 'Unknown API key.' });
    }
    if (rec.credits < cost) {
      return res.status(402).json({
        error: 'insufficient_credits',
        message: `This call costs ${cost} credit(s); balance is ${rec.credits}. Top up to continue.`,
        credits_remaining: rec.credits
      });
    }

    req.apiKey = key;
    req.creditCost = cost;

    // Charge on successful completion only.
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        keyStore.charge(key, cost);
      }
    });
    // Surface balance after this call on every metered response.
    res.setHeader('x-credits-cost', String(cost));
    res.setHeader('x-credits-remaining', String(rec.credits - cost));
    next();
  };
}

module.exports = { auth };
