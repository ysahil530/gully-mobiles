import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import Assistant from './Assistant';

const key = 'gullymobiles:conversation-v1';
const legacyKey = 'gadget-galli:conversation-v1';
const source = { id: 'kn-04', title: 'Camera review', text: 'A fictional review.', product_id: 'ph-06' };
const blocks = [
  { type: 'text', content: 'A review is available [kn-04].' },
  { type: 'product_carousel', product_ids: ['ph-06'] },
  { type: 'comparison_table', product_ids: ['ph-06', 'ph-09'], highlight_row: 'price_inr' },
  { type: 'emi_calculator', product_id: 'ph-06', default_months: 6 },
  { type: 'delivery_card', product_id: 'ph-06', pincode: '110001',
    result: { status: 'available', days: 3, message: 'Estimated delivery in 3 days (demo estimate).' } },
  { type: 'follow_ups', items: ['Compare phones'] },
  { type: 'invented', price: 1 },
];

function sse(name: string, data: unknown) {
  return `event: ${name}\r\ndata: ${JSON.stringify(data)}\r\n\r\n`;
}

function streamResponse(text: string): Response {
  const bytes = new TextEncoder().encode(text);
  let cursor = 0;
  return {
    ok: true,
    body: new ReadableStream<Uint8Array>({
      pull(controller) {
        if (cursor >= bytes.length) { controller.close(); return; }
        controller.enqueue(bytes.slice(cursor, cursor + 17));
        cursor += 17;
      },
    }),
  } as Response;
}

function successResponse() {
  return streamResponse(
    sse('status', { step: 'search_products' })
    + sse('token', { text: 'A review is available [kn-04].' })
    + sse('blocks', { blocks, citations: ['kn-04'], sources: [source] })
    + sse('usage', { usage: { total_tokens: 300 } })
    + sse('done', { status: 'ok', limit: null, iterations: 3, tool_calls: [] }),
  );
}

const oldFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = oldFetch; });

function mount(query = '') {
  return render(<MemoryRouter><Assistant initialQuery={query} onClose={jest.fn()} /></MemoryRouter>);
}

it('streams a handoff, validates blocks and renders catalogue facts and citations', async () => {
  const user = userEvent.setup();
  const fetchMock = jest.fn().mockResolvedValue(successResponse());
  globalThis.fetch = fetchMock;
  const { container } = mount('phone comparison');
  expect(await screen.findByRole('table', { name: 'Product comparison' })).toBeInTheDocument();
  expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string).message).toBe('phone comparison');
  const table = screen.getByRole('table');
  expect(within(table).getByRole('rowheader', { name: 'price inr' })).toBeInTheDocument();
  expect(within(table).getByRole('columnheader', { name: 'Aarvya Roshni' })).toBeInTheDocument();
  expect(within(table).getByText('₹23,999')).toBeInTheDocument();
  expect(screen.getByText('Unsupported assistant content.')).toBeInTheDocument();
  expect(screen.queryByText('₹1')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Open source 1' }));
  expect(screen.getByRole('region', { name: 'Source details' })).toHaveTextContent('A fictional review.');
  await user.click(screen.getByRole('button', { name: 'Close source' }));
  expect(screen.queryByRole('region', { name: 'Source details' })).not.toBeInTheDocument();
  const slider = screen.getByRole('slider', { name: /repayment period/i });
  expect(slider).toHaveValue('6');
  expect(screen.getByRole('status', { name: 'Monthly EMI' })).toHaveTextContent(/3,999.83/);
  const pincode = screen.getByLabelText('Pincode');
  await user.clear(pincode);
  await user.type(pincode, '012345');
  await user.click(within(screen.getByRole('form')).getByRole('button', { name: 'Check' }));
  expect(pincode).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText(/valid 6-digit pincode/)).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

it('shows an error and can retry', async () => {
  const user = userEvent.setup();
  const fetchMock = jest.fn().mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce(successResponse());
  globalThis.fetch = fetchMock;
  mount();
  await user.type(screen.getByLabelText('Ask a question'), 'camera phone');
  await user.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach');
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('shows progress during a bounded provider retry', async () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
      controller.enqueue(new TextEncoder().encode(sse('status', { step: 'retrying' })));
    },
  });
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, body } as Response);
  mount('phone');
  expect(await screen.findByText(/AI service is busy/)).toBeInTheDocument();
  await act(async () => {
    controller.enqueue(new TextEncoder().encode(
      sse('blocks', { blocks: [{ type: 'text', content: 'Please choose a phone.' }], sources: [] })
      + sse('done', { status: 'ok', limit: null }),
    ));
    controller.close();
  });
  expect(await screen.findByText('Please choose a phone.')).toBeInTheDocument();
});

it('explains persistent 503 errors without exposing provider details', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(streamResponse(
    sse('blocks', { blocks: [{ type: 'text', content: 'The AI service is temporarily busy.' }], sources: [] })
    + sse('error', { code: 'service_unavailable', message: 'SECRET provider response' })
    + sse('done', { status: 'error', stop_reason: 'api_error', limit: null }),
  ));
  mount('phone');
  expect(await screen.findByRole('alert')).toHaveTextContent('Wait a moment before retrying');
  expect(screen.queryByText(/SECRET/)).not.toBeInTheDocument();
});

it('shows catalogue product details while the AI service is unavailable', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(streamResponse(
    sse('blocks', { blocks: [
      { type: 'text', content: 'The AI service is temporarily unavailable. Here is the matching catalogue product.' },
      { type: 'product_carousel', product_ids: ['ph-02'] },
    ], sources: [] })
    + sse('error', { code: 'service_unavailable' })
    + sse('done', { status: 'error', stop_reason: 'api_error', limit: null }),
  ));
  mount('Tell me about Nivaanq Saathi');
  expect(await screen.findByRole('alert')).toHaveTextContent('AI service is still busy');
  expect(screen.getByRole('link', { name: /Nivaanq Saathi/ })).toHaveAttribute('href', '/product/nivaanq-saathi');
});

it('does not blame the backend connection when the assistant returns an error', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(streamResponse(
    sse('blocks', { blocks: [{ type: 'text', content: "Sorry, I couldn't complete your request. Please try again." }], sources: [] })
    + sse('error', { message: 'private provider details' })
    + sse('done', { status: 'error', stop_reason: 'api_error', limit: null }),
  ));
  mount('phone');
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry');
  expect(screen.getByText(/couldn't complete your request/)).toBeInTheDocument();
  expect(screen.queryByText(/private provider details/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
});

it('restores and clears a validated session conversation', async () => {
  const user = userEvent.setup();
  sessionStorage.setItem(key, JSON.stringify({
    sessionId: 'a'.repeat(32), messages: [{ role: 'user', content: 'Find a camera' }],
  }));
  mount();
  expect(screen.getByText('Find a camera')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Clear conversation' }));
  expect(screen.queryByText('Find a camera')).not.toBeInTheDocument();
  await waitFor(() => expect(JSON.parse(sessionStorage.getItem(key)!).messages).toEqual([]));
});

it('migrates a legacy conversation and uses its original provider session ID', async () => {
  sessionStorage.setItem(legacyKey, JSON.stringify({
    sessionId: 'b'.repeat(32), messages: [{ role: 'user', content: 'Find a camera' }],
  }));
  const user = userEvent.setup();
  const fetchMock = jest.fn().mockResolvedValue(successResponse());
  globalThis.fetch = fetchMock;
  mount();
  expect(screen.getByText('Find a camera')).toBeInTheDocument();
  expect(sessionStorage.getItem(legacyKey)).toBeNull();
  expect(JSON.parse(sessionStorage.getItem(key)!).sessionId).toBe('b'.repeat(32));
  await user.type(screen.getByLabelText('Ask a question'), 'Compare those phones');
  await user.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByRole('table')).toBeInTheDocument();
  const sent = JSON.parse(fetchMock.mock.calls[0]![1]!.body as string);
  expect(sent.session_id).toBe('b'.repeat(32));
  expect(sent.history).toEqual([{ role: 'user', content: 'Find a camera' }]);
});

it('does not resurrect a legacy conversation after clearing the migrated one', async () => {
  sessionStorage.setItem(legacyKey, JSON.stringify({
    sessionId: 'b'.repeat(32), messages: [{ role: 'user', content: 'Find a camera' }],
  }));
  const user = userEvent.setup();
  const first = mount();
  await user.click(screen.getByRole('button', { name: 'Clear conversation' }));
  first.unmount();
  mount();
  expect(screen.queryByText('Find a camera')).not.toBeInTheDocument();
  expect(sessionStorage.getItem(legacyKey)).toBeNull();
});

it('prefers the new conversation over stale legacy history', () => {
  sessionStorage.setItem(key, JSON.stringify({ sessionId: 'c'.repeat(32), messages: [] }));
  sessionStorage.setItem(legacyKey, JSON.stringify({
    sessionId: 'b'.repeat(32), messages: [{ role: 'user', content: 'Find a camera' }],
  }));
  mount();
  expect(screen.queryByText('Find a camera')).not.toBeInTheDocument();
  expect(JSON.parse(sessionStorage.getItem(key)!).sessionId).toBe('c'.repeat(32));
});

it.each(['{broken', '{"sessionId":"invalid","messages":[]}'])('rejects corrupt legacy chat: %s', (raw) => {
  sessionStorage.setItem(legacyKey, raw);
  mount();
  const saved = JSON.parse(sessionStorage.getItem(key)!);
  expect(saved.messages).toEqual([]);
  expect(saved.sessionId).toMatch(/^[a-f0-9]{32}$/);
});

it('retains legacy history when saving the new conversation fails', () => {
  const raw = JSON.stringify({
    sessionId: 'b'.repeat(32), messages: [{ role: 'user', content: 'Find a camera' }],
  });
  sessionStorage.setItem(legacyKey, raw);
  const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  try {
    mount();
    expect(screen.getByText('Find a camera')).toBeInTheDocument();
    expect(sessionStorage.getItem(legacyKey)).toBe(raw);
    expect(sessionStorage.getItem(key)).toBeNull();
  } finally {
    set.mockRestore();
  }
});

it('shows the named limit from a finished stream', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(streamResponse(
    sse('blocks', { blocks: [{ type: 'text', content: 'Please try again.' }], sources: [] })
    + sse('done', { status: 'limit_reached', limit: 'max_iterations' }),
  ));
  mount('phone');
  expect(await screen.findByText('Limit reached: max_iterations.')).toBeInTheDocument();
});

it('stops an in-flight request', async () => {
  const user = userEvent.setup();
  const fetchMock = jest.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
  }));
  globalThis.fetch = fetchMock as typeof fetch;
  mount();
  await user.type(screen.getByLabelText('Ask a question'), 'phone');
  await user.click(screen.getByRole('button', { name: 'Send' }));
  await user.click(screen.getByRole('button', { name: 'Stop' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Assistant stopped.');
  expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
});

it('shows an offline state without attempting a request', async () => {
  const user = userEvent.setup();
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
  const fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  try {
    mount();
    expect(screen.getByText('You are offline.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Ask a question'), 'phone');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('alert')).toHaveTextContent('You are offline.');
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    if (descriptor) Object.defineProperty(navigator, 'onLine', descriptor);
    else delete (navigator as { onLine?: boolean }).onLine;
  }
});

it('reports an interrupted stream instead of treating it as complete', async () => {
  globalThis.fetch = jest.fn().mockResolvedValue(streamResponse(sse('status', { step: 'thinking' })));
  mount('phone');
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach');
});
