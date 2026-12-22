import { describe, expect, it } from 'vitest';
import { QUOTES } from '../../data/quotes';

describe('QUOTES', () => {
  it('contains complete quotes with unique text and authors', () => {
    expect(QUOTES.length).toBeGreaterThan(25);
    const seen = new Set<string>();
    for (const quote of QUOTES) {
      expect(quote.es.trim().length).toBeGreaterThan(0);
      expect(quote.en.trim().length).toBeGreaterThan(0);
      expect(quote.author.trim().length).toBeGreaterThan(0);
      const key = `${quote.es.toLowerCase()}|${quote.en.toLowerCase()}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});
