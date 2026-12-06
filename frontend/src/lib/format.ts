const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError('Price must be a finite, non-negative amount.');
  }
  return rupees.format(value);
}
