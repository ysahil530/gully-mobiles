import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import * as price from '@/lib/format';
import { AssistantBlocks } from './AssistantBlocks';

jest.mock('@/lib/format', () => ({ formatPrice: jest.fn((value: number) => `₹${value}`) }));

const callbacks = { sources: [], onSource: jest.fn(), onFollowUp: jest.fn() };

it('safely handles missing catalogue products, unavailable EMI and unknown blocks', () => {
  render(<MemoryRouter><AssistantBlocks {...callbacks} blocks={[
    { type: 'product_carousel', product_ids: ['ph-99'] },
    { type: 'comparison_table', product_ids: ['ph-06', 'ph-99'] },
    { type: 'emi_calculator', product_id: 'ph-01', default_months: 6 },
    { type: 'delivery_card', product_id: 'ph-99', pincode: '110001',
      result: { status: 'available', days: 3, message: 'Demo.' } },
    { type: 'unknown', price: 1 },
  ]} /></MemoryRouter>);
  expect(screen.getByText('Product information is unavailable.')).toBeInTheDocument();
  expect(screen.getByText('Comparison information is unavailable.')).toBeInTheDocument();
  expect(screen.getByText('EMI information is unavailable.')).toBeInTheDocument();
  expect(screen.getByText('Delivery information is unavailable.')).toBeInTheDocument();
  expect(screen.getByText('Unsupported assistant content.')).toBeInTheDocument();
});

it('sends follow-up text when the user selects a suggestion', async () => {
  const user = userEvent.setup();
  const onFollowUp = jest.fn();
  render(<MemoryRouter><AssistantBlocks {...callbacks} onFollowUp={onFollowUp}
    blocks={[{ type: 'follow_ups', items: ['Show cameras'] }]} /></MemoryRouter>);
  await user.click(screen.getByRole('button', { name: 'Show cameras' }));
  expect(onFollowUp).toHaveBeenCalledWith('Show cameras');
});

it('closes the assistant when a product image or title is selected', async () => {
  const user = userEvent.setup();
  const onProductNavigate = jest.fn();
  const { container } = render(<MemoryRouter><AssistantBlocks {...callbacks} onProductNavigate={onProductNavigate}
    blocks={[{ type: 'product_carousel', product_ids: ['ph-06'] }]} /></MemoryRouter>);
  const image = container.querySelector('.assistant-product img')!;
  expect(image).toHaveAttribute('src', '/images/category-mobiles-480.webp');
  await user.click(image);
  expect(onProductNavigate).toHaveBeenCalledTimes(1);
});

it('contains a throwing renderer without exposing the exception', () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  const formatter = jest.mocked(price.formatPrice);
  formatter.mockImplementation(() => { throw new Error('secret'); });
  try {
    render(<MemoryRouter><AssistantBlocks {...callbacks}
      blocks={[{ type: 'product_carousel', product_ids: ['ph-06'] }]} /></MemoryRouter>);
    expect(screen.getByText('Unable to display this content.')).toBeInTheDocument();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
  } finally {
    formatter.mockImplementation((value: number) => `₹${value}`);
    log.mockRestore();
  }
});

it('updates the EMI amount and skips count-up for reduced motion', () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = jest.fn().mockReturnValue({ matches: true });
  try {
    render(<MemoryRouter><AssistantBlocks {...callbacks}
      blocks={[{ type: 'emi_calculator', product_id: 'ph-06', default_months: 6 }]} /></MemoryRouter>);
    const slider = screen.getByRole('slider');
    // jsdom does not implement native range dragging; Playwright checks keyboard operation.
    fireEvent.change(slider, { target: { value: '3' } });
    expect(screen.getByRole('status', { name: 'Monthly EMI' })).toHaveTextContent(/7,999.67/);
    expect(screen.getByText(/listed no-cost term/)).toBeInTheDocument();
  } finally {
    window.matchMedia = matchMedia;
  }
});

it('animates EMI changes and cancels an earlier frame', () => {
  jest.useFakeTimers();
  try {
    render(<MemoryRouter><AssistantBlocks {...callbacks}
      blocks={[{ type: 'emi_calculator', product_id: 'ph-06', default_months: 6 }]} /></MemoryRouter>);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '4' } });
    fireEvent.change(slider, { target: { value: '3' } });
    const output = screen.getByRole('status', { name: 'Monthly EMI' });
    expect(output.querySelector('.sr-only')).toHaveTextContent('7,999.67 per month');
    // The accessible target is stable while the aria-hidden visual counts up.
    expect(output.querySelector('[aria-hidden="true"]')).not.toHaveTextContent('7,999.67');
    act(() => { jest.advanceTimersByTime(500); });
    expect(screen.getByRole('status', { name: 'Monthly EMI' })).toHaveTextContent(/7,999.67/);
  } finally {
    jest.useRealTimers();
  }
});
