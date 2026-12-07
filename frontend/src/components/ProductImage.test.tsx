import { fireEvent, render, screen } from '@testing-library/react';
import { ProductImage } from './ProductImage';
import { productPhoto, products } from '@/lib/data';

jest.mock('@/lib/data', () => ({
  ...jest.requireActual<typeof import('@/lib/data')>('@/lib/data'),
  productPhoto: jest.fn(() => undefined),
}));
const product = products.find((item) => item.id === 'ph-06')!;
afterEach(() => jest.mocked(productPhoto).mockReset());

it('renders category artwork with dimensions and an honest accessible description', () => {
  render(<ProductImage product={product} decorative={false} />);
  const image = screen.getByRole('img', { name: /selection of smartphones; category illustration/i });
  expect(image).toHaveAttribute('src', '/images/category-mobiles-480.webp');
  expect(image).toHaveAttribute('width', '480');
  expect(image).toHaveAttribute('height', '358');
  expect(image).toHaveAttribute('loading', 'lazy');
});

it('prefers an individual photo and falls back safely if an asset fails', () => {
  jest.mocked(productPhoto).mockReturnValue(`/products/${product.slug}.webp`);
  const { container } = render(<ProductImage product={product} loading="eager" />);
  const image = container.querySelector('img')!;
  expect(image).toHaveAttribute('src', `/products/${product.slug}.webp`);
  expect(image).toHaveAttribute('loading', 'eager');
  fireEvent.error(image);
  expect(image).toHaveAttribute('src', '/images/category-mobiles-480.webp');
  fireEvent.error(image);
  expect(image).toHaveAttribute('src', product.image);
  fireEvent.error(image);
  expect(screen.getByText('Image unavailable')).toBeInTheDocument();
});
