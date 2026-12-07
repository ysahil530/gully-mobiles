import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { CartProvider } from './CartContext';

function RouteMarker() {
  const location = useLocation();
  return <main><h1>Catalogue</h1><output aria-label="Current route">{location.pathname}{location.search}</output></main>;
}
function mount(route = '/') {
  return render(<MemoryRouter initialEntries={[route]}><CartProvider>
    <Header openCart={jest.fn()} openAssistant={jest.fn()} /><RouteMarker />
  </CartProvider></MemoryRouter>);
}

it('shows the search route query but clears it when navigating elsewhere', async () => {
  const user = userEvent.setup();
  mount('/search?q=camera');
  expect(screen.getByRole('searchbox', { name: 'Search gadgets' })).toHaveValue('camera');
  await user.click(screen.getAllByRole('link', { name: 'Phones', hidden: true })[0]!);
  expect(screen.getByRole('searchbox', { name: 'Search gadgets' })).toHaveValue('');
});

it('saves, restores, reuses and clears recent searches without browser autofill', async () => {
  const user = userEvent.setup();
  mount();
  const search = screen.getByRole('searchbox', { name: 'Search gadgets' });
  expect(search).toHaveAttribute('autocomplete', 'off');
  await user.type(search, 'camera & lenses');
  await user.click(screen.getByRole('button', { name: 'Submit gadget search' }));
  expect(screen.getByLabelText('Current route')).toHaveTextContent('/search?q=camera%20%26%20lenses');
  await user.click(screen.getByRole('link', { name: /GullyMobiles.*Home/i }));
  await user.click(screen.getByRole('searchbox', { name: 'Search gadgets' }));
  const recent = screen.getByRole('region', { name: 'Recent searches' });
  await user.click(within(recent).getByRole('button', { name: 'camera & lenses' }));
  expect(screen.getByRole('searchbox', { name: 'Search gadgets' })).toHaveValue('camera & lenses');
  await user.click(screen.getByRole('link', { name: /GullyMobiles.*Home/i }));
  await user.click(screen.getByRole('searchbox', { name: 'Search gadgets' }));
  await user.click(screen.getByRole('button', { name: 'Clear' }));
  expect(screen.queryByRole('region', { name: 'Recent searches' })).not.toBeInTheDocument();
});

it('dismisses recent searches with Escape and rejects corrupt stored history', async () => {
  const user = userEvent.setup();
  localStorage.setItem('gullymobiles:recent-searches-v1', JSON.stringify(['phone']));
  const first = mount();
  await user.click(screen.getByRole('searchbox', { name: 'Search gadgets' }));
  expect(screen.getByRole('region', { name: 'Recent searches' })).toBeVisible();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('region', { name: 'Recent searches' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('searchbox', { name: 'Search gadgets' }));
  expect(screen.getByRole('region', { name: 'Recent searches' })).toBeVisible();
  first.unmount();
  localStorage.setItem('gullymobiles:recent-searches-v1', 'not json');
  mount();
  await user.click(screen.getByRole('searchbox', { name: 'Search gadgets' }));
  expect(screen.queryByRole('region', { name: 'Recent searches' })).not.toBeInTheDocument();
});
