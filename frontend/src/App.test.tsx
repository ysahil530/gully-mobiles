import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import App from './App';

it('shows the catalogue without fetching the backend', () => {
  const fetchMock = jest.fn();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchMock;
  try {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'The catalogue starts here.' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(24);
    expect(screen.getByText('₹8,499')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

it('has no axe violations on the phase-one review surface', async () => {
  const { container } = render(<App />);
  expect(await axe(container)).toHaveNoViolations();
});

it('exposes the skip link as the first keyboard focus target', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.tab();
  expect(screen.getByRole('link', { name: 'Skip to catalogue' })).toHaveFocus();
});
