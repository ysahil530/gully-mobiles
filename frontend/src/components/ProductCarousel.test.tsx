import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { CartProvider } from './CartContext';
import { ProductCarousel } from './ProductCarousel';
import { products } from '@/lib/data';
import * as data from '@/lib/data';
import { mockMatchMedia } from '../../tests/setup';

jest.mock('@/lib/data', () => ({
  ...jest.requireActual<typeof import('@/lib/data')>('@/lib/data'),
  productPhoto: jest.fn(() => undefined),
}));

function mount(items = products.slice(0, 4)) {
  return render(<MemoryRouter><CartProvider><ProductCarousel title="Selected phones" products={items} /></CartProvider></MemoryRouter>);
}

it('renders the supplied products and exposes an accessible region', async () => {
  const { container } = mount();
  const region = screen.getByRole('region', { name: 'Selected phones' });
  expect(region).toHaveAttribute('aria-roledescription', 'carousel');
  expect(within(region).getAllByRole('listitem')).toHaveLength(4);
  expect(within(region).getByRole('link', { name: /Aarvya Udaan Mini/ })).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

it('uses labelled category images as fallbacks and prefers supplied product photos', () => {
  const phone = products.find((product) => product.category === 'phones')!;
  const camera = products.find((product) => product.category === 'cameras')!;
  const accessory = products.find((product) => product.category === 'accessories')!;
  const photo = jest.mocked(data.productPhoto).mockImplementation((slug) =>
    slug === accessory.slug ? `/products/${slug}.webp` : undefined);
  try {
    const { container } = mount([phone, camera, accessory]);
    const cards = container.querySelectorAll('.product-card');
    expect(cards[0]!.querySelector('img')).toHaveAttribute('src', '/images/category-mobiles-480.webp');
    expect(cards[1]!.querySelector('img')).toHaveAttribute('src', '/images/category-cameras-480.webp');
    expect(cards[2]!.querySelector('img')).toHaveAttribute('src', `/products/${accessory.slug}.webp`);
    expect(within(cards[0] as HTMLElement).getByText('Illustrative category image')).toBeVisible();
    expect(within(cards[2] as HTMLElement).queryByText('Illustrative category image')).not.toBeInTheDocument();
  } finally {
    photo.mockReset();
  }
});

it('scrolls by one viewport and updates end states on scroll', async () => {
  const client = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
  const width = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(600);
  try {
    const user = userEvent.setup();
    mount();
    const track = screen.getByRole('list', { name: 'Selected phones products' });
    const scrollBy = jest.fn();
    Object.defineProperty(track, 'scrollBy', { value: scrollBy });
    const previous = screen.getByRole('button', { name: 'Scroll Selected phones left' });
    const next = screen.getByRole('button', { name: 'Scroll Selected phones right' });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();
    await user.click(next);
    expect(scrollBy).toHaveBeenCalledWith({ left: 200, behavior: 'smooth' });
    Object.defineProperty(track, 'scrollLeft', { configurable: true, value: 400 });
    act(() => { fireEvent.scroll(track); });
    expect(next).toBeDisabled();
    expect(previous).toBeEnabled();
    await user.click(previous);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -200, behavior: 'smooth' });
    track.focus();
    await user.keyboard('{ArrowLeft}');
    expect(scrollBy).toHaveBeenCalledTimes(3);
  } finally {
    client.mockRestore();
    width.mockRestore();
  }
});

it('shows an empty state without scroll buttons', () => {
  mount([]);
  expect(screen.getByText('No products in this selection.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Scroll Selected phones/ })).not.toBeInTheDocument();
});

it('allows keyboard focus through every card and uses instant scrolling with reduced motion', async () => {
  mockMatchMedia(true);
  const client = jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200);
  const width = jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(600);
  try {
    const user = userEvent.setup();
    mount();
    const track = screen.getByRole('list', { name: 'Selected phones products' });
    const scrollBy = jest.fn();
    Object.defineProperty(track, 'scrollBy', { value: scrollBy });
    await user.click(screen.getByRole('button', { name: 'Scroll Selected phones right' }));
    expect(scrollBy).toHaveBeenCalledWith({ left: 200, behavior: 'auto' });
    track.focus();
    for (const card of within(track).getAllByRole('listitem')) {
      await user.tab();
      expect(card).toContainElement(document.activeElement as HTMLElement);
      await user.tab();
      expect(card).toContainElement(document.activeElement as HTMLElement);
    }
  } finally {
    client.mockRestore();
    width.mockRestore();
  }
});
