'use strict';

// FNV-1a 32-bit — deterministic seed for the simulated data layer, so the
// same (product, platform, city) always yields the same price/stock/ETA.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Deterministic float in [0, 1) derived from any number of string parts.
function unitFloat(...parts) {
  return fnv1a(parts.join('|')) / 0x100000000;
}

// Deterministic integer in [min, max] inclusive.
function intBetween(min, max, ...parts) {
  return min + Math.floor(unitFloat(...parts) * (max - min + 1));
}

module.exports = { fnv1a, unitFloat, intBetween };
