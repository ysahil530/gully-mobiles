import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider, useCart } from './CartContext';
import { products } from '@/lib/data';

const key = 'gullymobiles:cart:v1';
const legacyKey = 'gadget-galli:cart:v1';
function CartExample() {
  const cart = useCart();
  return <div>
    <p>Items: {cart.count}</p><p>Total: {cart.total}</p>
    <p>{cart.announcement}</p>
    <ul>{cart.lines.map((line) => <li key={line.product.id}>{line.product.name}: {line.quantity}</li>)}</ul>
    <button onClick={() => cart.add(products[0]!)}>Add mini</button>
    <button onClick={() => cart.add(products[5]!)}>Add Roshni</button>
    <button onClick={() => cart.add(products[12]!)}>Add sold out</button>
    <button onClick={() => cart.setQuantity('ph-01', 3)}>Set mini to 3</button>
    <button onClick={() => cart.setQuantity('ph-01', 100)}>Set mini above stock</button>
    <button onClick={() => cart.setQuantity('ph-99', 2)}>Update missing</button>
    <button onClick={() => cart.setQuantity('ph-01', NaN)}>Set invalid quantity</button>
    <button onClick={() => cart.remove('ph-01')}>Remove mini</button>
  </div>;
}

function mount() { return render(<CartProvider><CartExample /></CartProvider>); }

it('adds, changes and removes items, computes totals and persists across mounts', async () => {
  const user = userEvent.setup();
  const first = mount();
  await user.click(screen.getByRole('button', { name: 'Add mini' }));
  await user.click(screen.getByRole('button', { name: 'Add Roshni' }));
  expect(screen.getByText('Items: 2')).toBeInTheDocument();
  expect(screen.getByText('Total: 32498')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Set mini to 3' }));
  expect(screen.getByText('Udaan Mini: 3')).toBeInTheDocument();
  expect(screen.getByText('Total: 49496')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual(expect.arrayContaining([
    { id: 'ph-01', quantity: 3 }, { id: 'ph-06', quantity: 1 },
  ]));
  first.unmount();
  mount();
  expect(screen.getByText('Udaan Mini: 3')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Remove mini' }));
  expect(screen.queryByText('Udaan Mini: 3')).not.toBeInTheDocument();
  expect(screen.getByText('Items: 1')).toBeInTheDocument();
  expect(screen.getByText('Aarvya Udaan Mini removed from bag.')).toBeInTheDocument();
});

it('safely recovers from corrupt or invalid storage', () => {
  localStorage.setItem(key, '{broken');
  const first = mount();
  expect(screen.getByText('Items: 0')).toBeInTheDocument();
  first.unmount();
  localStorage.setItem(key, JSON.stringify([{ id: 'ph-01', quantity: -1 }]));
  mount();
  expect(screen.getByText('Items: 0')).toBeInTheDocument();
});

it('ignores missing and sold-out IDs, clamps stock, and rejects invalid quantity updates', async () => {
  localStorage.setItem(key, JSON.stringify([{ id: 'ph-99', quantity: 2 }, { id: 'ph-13', quantity: 1 }, { id: 'ph-01', quantity: 500 }]));
  const user = userEvent.setup();
  mount();
  expect(screen.getByText('Udaan Mini: 42')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add sold out' }));
  await user.click(screen.getByRole('button', { name: 'Update missing' }));
  await user.click(screen.getByRole('button', { name: 'Set invalid quantity' }));
  expect(screen.getByText('Items: 42')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Set mini to 3' }));
  await user.click(screen.getByRole('button', { name: 'Set mini above stock' }));
  expect(screen.getByText('Udaan Mini: 42')).toBeInTheDocument();
});

it('remains usable if browser storage is blocked', async () => {
  const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  try {
    const user = userEvent.setup();
    mount();
    await user.click(screen.getByRole('button', { name: 'Add mini' }));
    expect(screen.getByText('Items: 1')).toBeInTheDocument();
  } finally {
    get.mockRestore(); set.mockRestore();
  }
});

it('migrates a validated legacy cart and preserves stock bounds', () => {
  localStorage.setItem(legacyKey, JSON.stringify([
    { id: 'ph-01', quantity: 500 }, { id: 'ph-13', quantity: 2 }, { id: 'ph-99', quantity: 1 },
  ]));
  const first = mount();
  expect(screen.getByText('Udaan Mini: 42')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([{ id: 'ph-01', quantity: 42 }]);
  expect(localStorage.getItem(legacyKey)).toBeNull();
  first.unmount();
  mount();
  expect(screen.getByText('Items: 42')).toBeInTheDocument();
});

it('prefers a saved new cart, including an empty cart, over legacy items', () => {
  localStorage.setItem(key, '[]');
  localStorage.setItem(legacyKey, JSON.stringify([{ id: 'ph-01', quantity: 2 }]));
  mount();
  expect(screen.getByText('Items: 0')).toBeInTheDocument();
  expect(localStorage.getItem(legacyKey)).toBeNull();
});

it.each(['{broken', '[{"id":"ph-01","quantity":-1}]'])('rejects corrupt legacy cart data: %s', (raw) => {
  localStorage.setItem(legacyKey, raw);
  mount();
  expect(screen.getByText('Items: 0')).toBeInTheDocument();
  expect(localStorage.getItem(key)).toBe('[]');
});

it('keeps the legacy cart recoverable if the new storage write fails', () => {
  const raw = JSON.stringify([{ id: 'ph-01', quantity: 2 }]);
  localStorage.setItem(legacyKey, raw);
  const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  try {
    mount();
    expect(screen.getByText('Items: 2')).toBeInTheDocument();
    expect(localStorage.getItem(legacyKey)).toBe(raw);
    expect(localStorage.getItem(key)).toBeNull();
  } finally {
    set.mockRestore();
  }
});
