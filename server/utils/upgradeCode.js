import crypto from 'node:crypto';

export const normalizeReferenceCode = (value) => (
  typeof value === 'string'
    ? value.normalize('NFKC').replace(/\s+/gu, '').toLowerCase()
    : ''
);

export const hashReferenceCode = (value) => {
  const normalized = normalizeReferenceCode(value);
  return normalized ? crypto.createHash('sha256').update(normalized).digest('hex') : '';
};

export const referenceCodesMatch = (firstHash, secondHash) => {
  if (!firstHash || !secondHash) return false;
  const first = Buffer.from(firstHash, 'hex');
  const second = Buffer.from(secondHash, 'hex');
  return first.length === second.length
    && first.length > 0
    && crypto.timingSafeEqual(first, second);
};
