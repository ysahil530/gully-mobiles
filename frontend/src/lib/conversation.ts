import { blockSchema } from '@/lib/blocks';
import { products } from '@/lib/data';

type Message = { role: 'user' | 'assistant'; content: string; blocks?: unknown[] };

// Bound repeated context while preserving product references in answers that
// contain only cards. History helps resolve "that phone"; it is not fact evidence.
export function conversationHistory(messages: Message[]) {
  let remaining = 12000;
  return messages.slice(-12).map((message) => {
    const ids = new Set<string>();
    for (const raw of message.blocks ?? []) {
      const parsed = blockSchema.safeParse(raw);
      if (!parsed.success) continue;
      const block = parsed.data;
      if ('product_ids' in block) block.product_ids.forEach((id) => ids.add(id));
      else if ('product_id' in block) ids.add(block.product_id);
    }
    const references = [...ids].map((id) => {
      const product = products.find((item) => item.id === id);
      return product ? `${id}: ${product.brand} ${product.name}` : id;
    });
    const content = [message.content, references.length ? `Referenced products: ${references.join('; ')}.` : '']
      .filter(Boolean).join('\n') || 'Product results.';
    return { role: message.role, content: content.slice(0, 4000) };
  }).reverse().flatMap((turn) => {
    if (remaining <= 0) return [];
    const content = turn.content.slice(0, remaining);
    remaining -= content.length;
    return [{ ...turn, content }];
  }).reverse();
}
