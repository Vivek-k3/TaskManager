'use strict';

const express = require('express');
const { KeyStore } = require('./store/apiKeys');
const { rateLimit } = require('./middleware/rateLimit');
const { createV1Router } = require('./routes/v1');

function createApp({ keyStore } = {}) {
  const app = express();
  const store = keyStore || new KeyStore();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));
  app.use(rateLimit());

  app.get('/', (req, res) => {
    res.json({
      name: 'Quick Commerce API',
      version: 'v1',
      description:
        'Unified real-time product search, pricing, and delivery ETA across Indian quick-commerce and e-commerce platforms.',
      docs: '/openapi.yaml',
      endpoints: {
        'POST /v1/account/signup': 'Get a free API key (100 credits)',
        'GET /v1/account/usage': 'Credit balance and usage',
        'GET /v1/platforms': 'Supported platforms (free)',
        'GET /v1/search': 'Search products across platforms (1 credit)',
        'GET /v1/item': 'Live price/stock for one platform item (1 credit)',
        'GET /v1/eta': 'Delivery ETA per quick-commerce platform (1 credit)',
        'GET /v1/compare': 'Price comparison for one product across all platforms (2 credits)'
      }
    });
  });

  app.get('/health', (req, res) => res.json({ status: 'ok', uptime_s: Math.round(process.uptime()) }));
  app.get('/openapi.yaml', (req, res) => res.sendFile('openapi.yaml', { root: `${__dirname}/..` }));

  app.use('/v1', createV1Router(store));

  app.use((req, res) => {
    res.status(404).json({ error: 'not_found', message: `No route ${req.method} ${req.path}. See GET / for the endpoint list.` });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'bad_request', message: 'Request body is not valid JSON.' });
    }
    console.error(err);
    res.status(500).json({ error: 'internal_error', message: 'Something went wrong on our side.' });
  });

  return app;
}

module.exports = { createApp };
