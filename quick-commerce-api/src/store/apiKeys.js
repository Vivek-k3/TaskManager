'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

// File-backed API key + credit ledger. Adequate for a single instance;
// replace with Postgres/Redis for multi-instance deployments.
class KeyStore {
  constructor(filePath = config.keyStorePath) {
    this.filePath = filePath;
    this.keys = new Map();
    this.load();
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      for (const rec of raw) this.keys.set(rec.key, rec);
    } catch {
      // First run — no store yet.
    }
  }

  persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify([...this.keys.values()], null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  issueKey({ email, name }) {
    const key = `qc_live_${crypto.randomBytes(24).toString('hex')}`;
    const rec = {
      key,
      email,
      name: name || null,
      credits: config.signupCredits,
      total_used: 0,
      created_at: new Date().toISOString()
    };
    this.keys.set(key, rec);
    this.persist();
    return rec;
  }

  get(key) {
    return this.keys.get(key) || null;
  }

  // Atomically deduct credits; returns false if balance is insufficient.
  charge(key, amount) {
    const rec = this.keys.get(key);
    if (!rec || rec.credits < amount) return false;
    rec.credits -= amount;
    rec.total_used += amount;
    this.persist();
    return true;
  }

  topUp(key, amount) {
    const rec = this.keys.get(key);
    if (!rec) return null;
    rec.credits += amount;
    this.persist();
    return rec;
  }
}

module.exports = { KeyStore };
