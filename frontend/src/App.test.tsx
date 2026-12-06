import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import App from './App';

function start(route = '/') {
  return render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>);
}

it('renders the home route offline with a single main heading and accessible landmarks', async () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = jest.fn();
  globalThis.fetch = fetchMock;
  try {
    const { container } = start();
    expect(await screen.findByRole('heading', { level: 1, name: /a little more wow/i })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('fictional products');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

it('opens a focus-managed cart, updates it and returns focus on Escape', async () => {
  const user = userEvent.setup();
  start();
  await screen.findByRole('heading', { level: 1 });
  await user.click(screen.getByRole('button', { name: 'Add Aarvya Roshni to bag' }));
  expect(screen.getByRole('status')).toHaveTextContent('Aarvya Roshni in bag, quantity 1');
  const trigger = screen.getByRole('button', { name: 'Shopping bag, 1 item' });
  await user.click(trigger);
  const dialog = screen.getByRole('dialog', { name: /your bag/i });
  expect(within(dialog).getByRole('button', { name: 'Close shopping bag' })).toHaveFocus();
  expect(within(dialog).getAllByText('₹23,999')).toHaveLength(2);
  await user.click(within(dialog).getByRole('button', { name: 'Increase Roshni quantity' }));
  expect(within(dialog).getByText('₹47,998')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Shopping bag, 2 items' })).toHaveFocus();
});

it('searches and filters locally, then hands the exact weak query to the upcoming AI', async () => {
  const user = userEvent.setup();
  start('/search?q=galactic%20mango');
  expect(await screen.findByRole('heading', { name: '0 good finds' })).toBeInTheDocument();
  const ask = within(screen.getByRole('region', { name: '0 good finds' })).getByRole('button', { name: 'Ask AI' });
  await user.click(ask);
  const dialog = screen.getByRole('dialog', { name: /a little help/i });
  expect(within(dialog).getByText('galactic mango')).toBeInTheDocument();
  expect(within(dialog).getByText(/No message has been sent/)).toBeInTheDocument();
  expect(sessionStorage.getItem('gadget-galli:assistant-draft')).toBe('galactic mango');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(ask).toBeInTheDocument();
});

it('debounces a search and supports category, brand, price and sorting filters', async () => {
  const user = userEvent.setup();
  start('/shop');
  await screen.findByRole('heading', { name: '24 good finds' });
  jest.useFakeTimers();
  try {
    const timedUser = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await timedUser.type(screen.getByRole('searchbox', { name: 'Search products' }), 'sasta phone');
    expect(screen.getByRole('heading', { name: '24 good finds' })).toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(220); });
    expect(screen.getByRole('heading', { name: '14 good finds' })).toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
  await user.clear(screen.getByRole('searchbox', { name: 'Search products' }));
  await user.selectOptions(screen.getByLabelText('Category'), 'phones');
  await user.selectOptions(screen.getByLabelText('Brand'), 'Aarvya');
  await user.type(screen.getByLabelText('Maximum price in rupees'), '25000');
  expect(await screen.findByRole('heading', { name: '3 good finds' })).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Sort by'), 'price-desc');
  const cards = within(screen.getByRole('region', { name: '3 good finds' })).getAllByRole('listitem');
  expect(within(cards[0]!).getByRole('heading', { name: /Roshni/i })).toBeInTheDocument();
  await user.type(screen.getByLabelText('Minimum price in rupees'), '30000');
  expect(screen.getByText('Minimum price must not exceed maximum price.')).toBeInTheDocument();
  expect(screen.getByLabelText('Minimum price in rupees')).toHaveAttribute('aria-invalid', 'true');
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  expect(await screen.findByRole('heading', { name: '24 good finds' })).toBeInTheDocument();
});

it('shows only listed offers and validates local demo delivery', async () => {
  const user = userEvent.setup();
  const { container } = start('/product/aarvya-roshni');
  expect(await screen.findByRole('heading', { level: 1, name: /Roshni/ })).toBeInTheDocument();
  expect(screen.getByText('₹23,999')).toBeInTheDocument();
  expect(screen.getByText(/No-cost EMI on 3, 6 months/)).toBeInTheDocument();
  expect(screen.getByText(/₹2,000 exchange bonus/)).toBeInTheDocument();
  const input = screen.getByLabelText('Check demo delivery');
  await user.type(input, '012345');
  await user.click(screen.getByRole('button', { name: 'Check' }));
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText(/valid 6-digit pincode/)).toBeInTheDocument();
  await user.clear(input);
  await user.type(input, '110001');
  await user.click(screen.getByRole('button', { name: 'Check' }));
  expect(screen.getByText('Estimated delivery in 3 days (demo estimate).')).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

it('recovers for missing products and disables adding out-of-stock items', async () => {
  const first = start('/product/not-a-product');
  expect(await screen.findByRole('heading', { level: 1, name: /couldn’t find/i })).toBeInTheDocument();
  first.unmount();
  start('/product/nivaanq-nazar-studio');
  expect(await screen.findByRole('button', { name: 'Out of stock' })).toBeDisabled();
});

it('exposes the skip link first in keyboard order', async () => {
  const user = userEvent.setup();
  start();
  await screen.findByRole('heading', { level: 1 });
  await user.tab();
  expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
});
