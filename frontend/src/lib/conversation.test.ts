import { conversationHistory } from './conversation';

it('preserves product references for card-only follow-ups without trusting them as facts', () => {
  const history = conversationHistory([
    { role: 'user', content: 'Find phones' },
    { role: 'assistant', content: '', blocks: [
      { type: 'product_carousel', product_ids: ['ph-06'] },
      { type: 'comparison_table', product_ids: ['ph-06', 'ph-09'] },
      { type: 'emi_calculator', product_id: 'ph-06', default_months: 6 },
      { type: 'unknown' },
    ] },
  ]);
  expect(history[0]).toEqual({ role: 'user', content: 'Find phones' });
  expect(history[1]?.content).toContain('ph-06: Aarvya Roshni');
  expect(history[1]?.content.match(/ph-06/g)).toHaveLength(1);
});

it('bounds context by turn and character count, retaining the newest turns', () => {
  const history = conversationHistory(Array.from({ length: 40 }, (_, index) => ({
    role: 'user' as const, content: `${index} ` + 'x'.repeat(5000),
  })));
  expect(history).toHaveLength(3);
  expect(history[0]?.content.startsWith('37 ')).toBe(true);
  expect(history.reduce((total, turn) => total + turn.content.length, 0)).toBe(12000);
  expect(history.every((turn) => turn.content.length <= 4000)).toBe(true);
});

it('handles missing content and unrecognised product IDs', () => {
  expect(conversationHistory([{ role: 'assistant', content: '' }])[0]?.content).toBe('Product results.');
  expect(conversationHistory([{ role: 'assistant', content: '', blocks: [
    { type: 'product_carousel', product_ids: ['ph-99'] },
  ] }])[0]?.content).toContain('ph-99');
});
