import { checkMockDelivery } from './delivery';

describe('fictional delivery policy kn-35', () => {
  it.each(['', '012345', '12345', '1234567', '12a456', ' 110001'])('rejects an invalid pincode %s', (pin) => {
    expect(checkMockDelivery(pin, 1).kind).toBe('invalid');
  });
  it.each([['110001', 3], ['300001', 3], ['400001', 4], ['600001', 4], ['700001', 5], ['800001', 5]])(
    'estimates %s in %i days', (pin, days) => {
      expect(checkMockDelivery(pin, 1)).toMatchObject({ kind: 'available', days });
    },
  );
  it('does not invent delivery for an out-of-stock or unserviceable item', () => {
    expect(checkMockDelivery('110001', 0).kind).toBe('out-of-stock');
    expect(checkMockDelivery('900001', 1).kind).toBe('unavailable');
    expect(checkMockDelivery('bad', 0).kind).toBe('invalid');
  });
});
