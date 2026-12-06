export type DeliveryResult =
  | { kind: 'invalid'; message: string }
  | { kind: 'out-of-stock'; message: string }
  | { kind: 'unavailable'; message: string }
  | { kind: 'available'; days: number; message: string };

// Mirrors the approved fictional policy kn-35; no courier or network is involved.
export function checkMockDelivery(pincode: string, stock: number): DeliveryResult {
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return { kind: 'invalid', message: 'Enter a valid 6-digit pincode that does not start with 0.' };
  }
  if (stock <= 0) return { kind: 'out-of-stock', message: 'This item is currently out of stock.' };
  const region = Number(pincode[0]);
  if (region === 9) return { kind: 'unavailable', message: 'Delivery is not available to this pincode in the demo.' };
  const days = region <= 3 ? 3 : region <= 6 ? 4 : 5;
  return { kind: 'available', days, message: `Estimated delivery in ${days} days (demo estimate).` };
}
