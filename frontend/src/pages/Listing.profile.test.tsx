import { Profiler } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CartProvider } from '@/components/CartContext';
import Listing from './Listing';

it('records React Profiler evidence for typing without changing the debounced grid', async () => {
  jest.useFakeTimers();
  try {
    const durations: number[] = [];
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    render(<MemoryRouter initialEntries={['/search']}><CartProvider>
      <Profiler id="listing" onRender={(_id, phase, duration) => {
        if (phase !== 'mount') durations.push(duration);
      }}>
        <Listing openAssistant={() => {}} />
      </Profiler>
    </CartProvider></MemoryRouter>);
    await user.type(screen.getByRole('searchbox', { name: 'Search products' }), 'camera wala phone');
    expect(screen.getByRole('heading', { name: '24 good finds' })).toBeInTheDocument();
    expect(durations.length).toBeGreaterThan(0);
    if (process.env.PROFILE_LABEL) console.info('PROFILE_JSON ' + JSON.stringify({
      label: process.env.PROFILE_LABEL,
      method: 'React development Profiler in jsdom; scripted typing before debounce; not browser INP',
      commits: durations.length,
      total_actual_duration_ms: durations.reduce((sum, duration) => sum + duration, 0),
      durations_ms: durations,
    }));
  } finally {
    jest.useRealTimers();
  }
});
