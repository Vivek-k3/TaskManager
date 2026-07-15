'use strict';

const config = require('./config');
const { createApp } = require('./app');

const app = createApp();
app.listen(config.port, () => {
  console.log(`Quick Commerce API listening on http://localhost:${config.port}`);
  console.log(`Endpoint index: GET /  ·  OpenAPI spec: GET /openapi.yaml`);
});
