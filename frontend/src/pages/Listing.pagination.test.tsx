import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { CartProvider } from '@/components/CartContext';
import Listing from './Listing';

function History() {
  const location = useLocation();
  const navigate = useNavigate();
  return <><output aria-label="Current URL">{location.pathname}{location.search}</output>
    <button type="button" onClick={() => { void navigate(-1); }}>Back</button>
    <button type="button" onClick={() => { void navigate(1); }}>Forward</button></>;
}
function mount(route: string) {
  return render(<MemoryRouter initialEntries={[route]}><CartProvider>
    <History /><Listing openAssistant={() => {}} />
  </CartProvider></MemoryRouter>);
}

it('updates URL, announces and focuses page changes, and restores history', async () => {
  const user = userEvent.setup();
  mount('/search?q=phone&sort=price-asc');
  expect(screen.getByText('Showing 1 to 8 of 14 results')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  expect(screen.getByLabelText('Current URL')).toHaveTextContent('q=phone&sort=price-asc&page=2');
  expect(screen.getByText('Showing 9 to 14 of 14 results')).toBeInTheDocument();
  expect(screen.getByText('Page 2 of 2, showing 9 to 14 of 14 results')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('heading', { name: '14 good finds' })).toHaveFocus());
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText('Showing 1 to 8 of 14 results')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Forward' }));
  expect(screen.getByText('Showing 9 to 14 of 14 results')).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Brand'), 'Aarvya');
  expect(screen.getByLabelText('Current URL')).not.toHaveTextContent('page=2');
  expect(screen.getByLabelText('Current URL')).toHaveTextContent('brand=Aarvya');
  expect(screen.getByLabelText('Sort by')).toHaveValue('price-asc');
});

it.each([
  ['/shop?page=bad', 'Showing 1 to 8 of 24 results', ''],
  ['/shop?page=999', 'Showing 17 to 24 of 24 results', 'page=3'],
])('normalizes invalid or out-of-range page URLs: %s', async (route, expected, page) => {
  mount(route);
  expect(screen.getByText(expected)).toBeInTheDocument();
  await waitFor(() => {
    const output = screen.getByLabelText('Current URL');
    if (page) expect(output).toHaveTextContent(page);
    else expect(output).not.toHaveTextContent('page=');
  });
});

it('resets the page when the query or sort changes', async () => {
  const user = userEvent.setup();
  mount('/shop?page=2');
  await user.selectOptions(screen.getByLabelText('Sort by'), 'rating');
  expect(screen.getByLabelText('Current URL')).not.toHaveTextContent('page=2');
  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  await user.type(screen.getByRole('searchbox', { name: 'Search products' }), 'camera');
  expect(screen.getByLabelText('Current URL')).not.toHaveTextContent('page=2');
  expect(screen.getByLabelText('Current URL')).toHaveTextContent('sort=rating');
});

it('restores a page from history after a different query has settled', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/search?q=phone&page=2', '/search?q=camera']} initialIndex={1}>
    <CartProvider><History /><Listing openAssistant={() => {}} /></CartProvider>
  </MemoryRouter>);
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(screen.getByText('Showing 9 to 14 of 14 results')).toBeInTheDocument());
  expect(screen.getByLabelText('Current URL')).toHaveTextContent('q=phone&page=2');
});
