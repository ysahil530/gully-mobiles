import { flyToCart, transitionPage } from './motion';
import { mockMatchMedia } from '../../tests/setup';

it('uses a temporary decorative flying dot and removes it after the animation', () => {
  jest.useFakeTimers();
  const origin = document.createElement('button');
  const target = document.createElement('button');
  target.id = 'cart-trigger';
  document.body.append(origin, target);
  try {
    flyToCart(origin);
    expect(document.querySelector('.flying-dot')).toHaveAttribute('aria-hidden', 'true');
    jest.advanceTimersByTime(400);
    expect(document.querySelector('.flying-dot')).not.toBeInTheDocument();
  } finally {
    origin.remove(); target.remove(); jest.useRealTimers();
  }
});

it('does not fly with reduced motion or without a cart target', () => {
  const origin = document.createElement('button');
  flyToCart(origin);
  expect(document.querySelector('.flying-dot')).not.toBeInTheDocument();
  const target = document.createElement('button');
  target.id = 'cart-trigger';
  document.body.append(target);
  mockMatchMedia(true);
  flyToCart(origin);
  expect(document.querySelector('.flying-dot')).not.toBeInTheDocument();
  target.remove();
});

it('navigates instantly when view transitions are unsupported or reduced motion is requested', () => {
  const change = jest.fn();
  transitionPage(change);
  expect(change).toHaveBeenCalledTimes(1);
  mockMatchMedia(true);
  document.startViewTransition = jest.fn();
  transitionPage(change);
  expect(document.startViewTransition).not.toHaveBeenCalled();
  expect(change).toHaveBeenCalledTimes(2);
  Reflect.deleteProperty(document, 'startViewTransition');
});

it('uses supported view transitions and still navigates if starting one throws', () => {
  const change = jest.fn();
  document.startViewTransition = jest.fn((callback: () => void) => {
    callback();
    return { finished: Promise.resolve() };
  }) as unknown as Document['startViewTransition'];
  transitionPage(change);
  expect(change).toHaveBeenCalledTimes(1);
  document.startViewTransition = jest.fn(() => { throw new Error('unsupported context'); });
  transitionPage(change);
  expect(change).toHaveBeenCalledTimes(2);
  Reflect.deleteProperty(document, 'startViewTransition');
});
