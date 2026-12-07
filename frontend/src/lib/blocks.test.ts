import contracts from '../../../backend/tests/block-contracts.json';
import { agentAnswerSchema, blockSchema, deliveryResultSchema } from './blocks';

describe('Phase 4 backend/frontend block contract parity', () => {
  it.each(contracts.valid)('accepts a valid backend fixture %#', (value) => {
    expect(agentAnswerSchema.safeParse(value).success).toBe(true);
  });
  it.each(contracts.invalid)('rejects an invalid backend fixture %#', (value) => {
    expect(agentAnswerSchema.safeParse(value).success).toBe(false);
  });
  it('bounds lists and content and keeps generated numbers out of product blocks', () => {
    expect(blockSchema.safeParse({ type: 'text', content: 'x'.repeat(4001) }).success).toBe(false);
    expect(blockSchema.safeParse({ type: 'product_carousel', product_ids: [] }).success).toBe(false);
    expect(blockSchema.safeParse({ type: 'product_carousel', product_ids: Array(7).fill('ph-06') }).success).toBe(false);
    expect(blockSchema.safeParse({ type: 'product_carousel', product_ids: ['ph-06'], price_inr: 1 }).success).toBe(false);
    expect(blockSchema.safeParse({ type: 'follow_ups', items: Array(5).fill('Question?') }).success).toBe(false);
    expect(agentAnswerSchema.safeParse({ blocks: Array(11).fill({ type: 'text', content: 'Hi' }) }).success).toBe(false);
  });
  it('defaults nullable fields and validates delivery states', () => {
    expect(blockSchema.parse({ type: 'comparison_table', product_ids: ['ph-05', 'ph-06'] }))
      .toHaveProperty('highlight_row', null);
    expect(deliveryResultSchema.parse({ status: 'invalid', message: 'Check your pincode.' }))
      .toHaveProperty('days', null);
    expect(deliveryResultSchema.safeParse({ status: 'available', days: 0, message: 'Demo.' }).success).toBe(false);
  });
});
