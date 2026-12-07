import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { Pagination } from './Pagination';
import { getPagination, pageRange } from '@/hooks/usePagination';

it('produces stable boundary and ellipsis ranges', () => {
  expect(pageRange(1, 0)).toEqual([]);
  expect(pageRange(1, 3)).toEqual([1, 2, 3]);
  expect(pageRange(1, 10)).toEqual([1, 2, 'ellipsis', 10]);
  expect(pageRange(5, 10)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
  expect(pageRange(10, 10)).toEqual([1, 'ellipsis', 9, 10]);
  expect(getPagination(24, '999').page).toBe(3);
  expect(getPagination(24, '-1').page).toBe(1);
  expect(getPagination(24, '1.5').page).toBe(1);
});

it('renders accessible controls, current page, disabled boundaries and clicks', async () => {
  const user = userEvent.setup();
  const onChange = jest.fn();
  const { container, rerender } = render(<Pagination page={1} totalPages={3} items={[1, 2, 3]} onChange={onChange} />);
  expect(screen.getByRole('navigation', { name: 'Search result pages' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(onChange).toHaveBeenNthCalledWith(1, 2);
  expect(onChange).toHaveBeenNthCalledWith(2, 2);
  expect(await axe(container)).toHaveNoViolations();
  rerender(<Pagination page={3} totalPages={3} items={[1, 2, 3]} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Previous' }));
  expect(onChange).toHaveBeenLastCalledWith(2);
  rerender(<Pagination page={1} totalPages={1} items={[1]} onChange={onChange} />);
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
});
