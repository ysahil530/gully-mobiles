import { formatPrice } from './format';

describe('Indian rupee formatting', () => {
  test.each([[8999, '₹8,999'], [125000, '₹1,25,000'], [0, '₹0']])('%i formats as %s', (input, expected) => {
    expect(formatPrice(input)).toBe(expected);
  });
  test.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects invalid price %s', (input) => {
    expect(() => formatPrice(input)).toThrow(RangeError);
  });
});
