import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { MemoryRouter } from 'react-router-dom';
import { mockMatchMedia } from '../../tests/setup';
import { HeroSlider } from './HeroSlider';

function mount() {
  return render(<MemoryRouter><HeroSlider /></MemoryRouter>);
}

it('renders labelled slides, navigation, looping and excludes hidden slide links', async () => {
  const user = userEvent.setup();
  const { container } = mount();
  const region = screen.getByRole('region', { name: 'Featured offers' });
  expect(region).toHaveAttribute('aria-roledescription', 'carousel');
  const slides = within(region).getAllByRole('group', { hidden: true });
  expect(slides).toHaveLength(4);
  slides.forEach((slide, index) => expect(slide).toHaveAttribute('aria-label', `${index + 1} of 4`));
  expect(within(region).getByRole('link', { name: /shop phones/i })).toBeVisible();
  expect(within(region).queryByRole('link', { name: /shop cameras/i })).not.toBeInTheDocument();
  expect(within(region).queryByRole('button', { name: 'Previous slide' })).not.toBeInTheDocument();
  expect(within(region).queryByRole('button', { name: 'Next slide' })).not.toBeInTheDocument();
  await user.click(within(region).getByRole('button', { name: 'Show slide 4' }));
  expect(within(region).getByRole('link', { name: /shop accessories/i })).toBeVisible();
  await user.keyboard('{ArrowRight}');
  expect(within(region).getByRole('link', { name: /shop phones/i })).toBeVisible();
  await user.click(within(region).getByRole('button', { name: 'Show slide 2' }));
  expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
  await user.keyboard('{ArrowRight}');
  expect(within(region).getByRole('link', { name: /exchange offer/i })).toBeVisible();
  await user.keyboard('{ArrowLeft}');
  expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
  expect(await axe(container)).toHaveNoViolations();
});

it('renders an eager responsive decorative image on the first slide', () => {
  const { container } = mount();
  const picture = container.querySelector('.hero-slide--featured picture');
  const source = picture?.querySelector('source');
  const image = picture?.querySelector('img');
  expect(source).toHaveAttribute('media', '(max-width: 767px)');
  expect(source).toHaveAttribute('srcset', expect.stringContaining('hero-mobile-480.webp'));
  expect(source).toHaveAttribute('sizes', expect.stringContaining('100vw'));
  expect(image).toHaveAttribute('alt', '');
  expect(image).toHaveAttribute('fetchpriority', 'high');
  expect(image).toHaveAttribute('srcset', expect.stringContaining('hero-desktop-960.webp'));
  expect(image).not.toHaveAttribute('loading', 'lazy');
});

it('shows lazy, illustrative category artwork on the other slides', async () => {
  const user = userEvent.setup();
  const { container } = mount();
  for (const [number, image] of [[2, 'category-cameras'], [3, 'category-mobiles'], [4, 'category-accessories']] as const) {
    await user.click(screen.getByRole('button', { name: `Show slide ${number}` }));
    const slide = screen.getByRole('group', { name: `${number} of 4` });
    const artwork = within(slide).getByAltText('');
    expect(artwork).toHaveAttribute('srcset', expect.stringContaining(`${image}-1440.webp`));
    expect(artwork).toHaveAttribute('loading', 'lazy');
    expect(within(slide).getByText('Illustrative category image')).toBeVisible();
  }
  expect(await axe(container)).toHaveNoViolations();
});

it('autoplays, pauses on hover and focus, and can be manually paused', async () => {
  jest.useFakeTimers();
  try {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    mount();
    const region = screen.getByRole('region', { name: 'Featured offers' });
    act(() => { jest.advanceTimersByTime(4999); });
    expect(within(region).getByRole('link', { name: /shop phones/i })).toBeVisible();
    act(() => { jest.advanceTimersByTime(1); });
    expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
    await user.hover(region);
    act(() => { jest.advanceTimersByTime(12000); });
    expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
    await user.unhover(region);
    await user.tab();
    act(() => { jest.advanceTimersByTime(5000); });
    expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
    await user.click(within(region).getByRole('button', { name: 'Pause slides' }));
    await user.unhover(region);
    act(() => { (document.activeElement as HTMLElement).blur(); });
    act(() => { jest.advanceTimersByTime(12000); });
    expect(within(region).getByRole('link', { name: /shop cameras/i })).toBeVisible();
    expect(within(region).getByRole('button', { name: 'Play slides' })).toBeEnabled();
  } finally {
    jest.useRealTimers();
  }
});

it('does not autoplay with reduced motion or a hidden tab', () => {
  jest.useFakeTimers();
  try {
    mockMatchMedia(true);
    const first = mount();
    act(() => { jest.advanceTimersByTime(12000); });
    expect(screen.getByRole('link', { name: /shop phones/i })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Autoplay disabled for reduced motion' })).toBeDisabled();
    first.unmount();
    mockMatchMedia(false);
    const descriptor = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    const second = mount();
    act(() => { jest.advanceTimersByTime(12000); });
    expect(screen.getByRole('link', { name: /shop phones/i })).toBeVisible();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    act(() => { fireEvent(document, new Event('visibilitychange')); jest.advanceTimersByTime(0); });
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByRole('link', { name: /shop cameras/i })).toBeVisible();
    second.unmount();
    if (descriptor) Object.defineProperty(document, 'hidden', descriptor);
    else delete (document as { hidden?: boolean }).hidden;
  } finally {
    jest.useRealTimers();
  }
});

it('slides forward left, including wraparound, and hides outgoing links after the transition', () => {
  jest.useFakeTimers();
  try {
    const { container } = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Show slide 4' }));
    const fourth = screen.getByRole('group', { name: '4 of 4' });
    expect(fourth).toHaveClass('hero-slide--enter-forward');
    const first = container.querySelector('.hero-slide--featured')!;
    expect(first).toHaveClass('hero-slide--exit-forward');
    expect(first).toHaveAttribute('aria-hidden', 'true');
    expect(first.querySelector('a')).toHaveAttribute('tabindex', '-1');
    act(() => { jest.advanceTimersByTime(600); });
    expect(first).toHaveAttribute('hidden');
    fireEvent.keyDown(screen.getByRole('button', { name: 'Show slide 4' }), { key: 'ArrowRight' });
    expect(first).toHaveClass('hero-slide--enter-forward');
    expect(fourth).toHaveClass('hero-slide--exit-forward');
    act(() => { jest.advanceTimersByTime(600); });
    expect(fourth).toHaveAttribute('hidden');
  } finally {
    jest.useRealTimers();
  }
});

it('changes slides without transition when reduced motion is requested', () => {
  mockMatchMedia(true);
  const { container } = mount();
  fireEvent.click(screen.getByRole('button', { name: 'Show slide 2' }));
  expect(container.querySelector('.hero-slide--featured')).toHaveAttribute('hidden');
  expect(screen.getByRole('group', { name: '2 of 4' })).not.toHaveClass('hero-slide--enter-forward');
  mockMatchMedia(false);
});

it('moves focus out of an outgoing slide and handles rapid navigation', () => {
  jest.useFakeTimers();
  try {
    const { container } = mount();
    const link = screen.getByRole('link', { name: /shop phones/i });
    link.focus();
    fireEvent.keyDown(link, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: 'Show slide 2' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Show slide 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show slide 4' }));
    expect(screen.getByRole('group', { name: '4 of 4' })).toBeVisible();
    act(() => { jest.advanceTimersByTime(600); });
    expect(container.querySelectorAll('.hero-slide:not([hidden])')).toHaveLength(1);
  } finally {
    jest.useRealTimers();
  }
});

it('stays paused after reduced motion is enabled and then switched off', () => {
  jest.useFakeTimers();
  try {
    let changed: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: jest.fn((_type: string, listener: () => void) => { changed = listener; }),
      removeEventListener: jest.fn(),
    };
    window.matchMedia = jest.fn(() => media as unknown as MediaQueryList);
    mount();
    act(() => { media.matches = true; changed?.(); });
    act(() => { media.matches = false; changed?.(); });
    act(() => { jest.advanceTimersByTime(12000); });
    expect(screen.getByRole('link', { name: /shop phones/i })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Play slides' })).toBeEnabled();
  } finally {
    jest.useRealTimers();
  }
});
