import { z } from 'zod';

const label = z.string().trim().min(1);
// Mirror the backend block contract; load validators only with the assistant.
const productId = z.string().trim().regex(/^(ph|cam|acc)-\d{2}$/);
const boundedText = (maximum: number) => label.max(maximum);
export const deliveryResultSchema = z.strictObject({
  status: z.enum(['available', 'unavailable', 'out_of_stock', 'invalid']),
  days: z.number().int().min(1).max(30).nullable().default(null),
  message: boundedText(300),
}).superRefine((result, ctx) => {
  if ((result.status === 'available') !== (result.days !== null)) {
    ctx.addIssue({ code: 'custom', message: 'Only available delivery has an estimate.' });
  }
});
export const blockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text'), content: boundedText(4000) }),
  z.strictObject({
    type: z.literal('product_carousel'), product_ids: z.array(productId).min(1).max(6),
  }),
  z.strictObject({
    type: z.literal('comparison_table'), product_ids: z.array(productId).min(2).max(3),
    highlight_row: boundedText(60).nullable().default(null),
  }),
  z.strictObject({
    type: z.literal('emi_calculator'), product_id: productId,
    default_months: z.number().int().min(1).max(60),
  }),
  z.strictObject({
    type: z.literal('delivery_card'), product_id: productId, pincode: boundedText(16),
    result: deliveryResultSchema,
  }),
  z.strictObject({
    type: z.literal('follow_ups'), items: z.array(boundedText(160)).min(1).max(4),
  }),
]);
export const agentAnswerSchema = z.strictObject({
  blocks: z.array(blockSchema).min(1).max(10),
  citations: z.array(z.string().trim().regex(/^kn-\d{2}$/)).max(10).default([]),
});
export type AssistantBlock = z.infer<typeof blockSchema>;
export type DeliveryResult = z.infer<typeof deliveryResultSchema>;
export type AgentAnswer = z.infer<typeof agentAnswerSchema>;
