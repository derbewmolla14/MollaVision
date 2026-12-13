import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashReferenceCode,
  normalizeReferenceCode,
  referenceCodesMatch,
} from '../utils/upgradeCode.js';

test('FX references compare case-insensitively and ignore whitespace', () => {
  assert.equal(normalizeReferenceCode('  AbC \t- 123 '), 'abc-123');
  assert.equal(referenceCodesMatch(
    hashReferenceCode('  AbC \t- 123 '),
    hashReferenceCode('abc-123')
  ), true);
});

test('different or missing FX references do not match', () => {
  assert.equal(referenceCodesMatch(hashReferenceCode('FX-123'), hashReferenceCode('FX-124')), false);
  assert.equal(referenceCodesMatch('', hashReferenceCode('FX-123')), false);
});
