import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatUsd } from '../services/format';
import { CountUp, Reveal } from './motion';

describe('CountUp', () => {
  it('shows the final value immediately when reduced motion is on', () => {
    render(<p data-testid="v"><CountUp value={12.34} format={(n) => formatUsd(n)} /></p>);
    expect(screen.getByTestId('v')).toHaveTextContent('$12.34');
  });

  it('shows missing values as Unavailable, never 0', () => {
    render(<p data-testid="v"><CountUp value={null} format={(n) => formatUsd(n)} /></p>);
    expect(screen.getByTestId('v')).toHaveTextContent('Unavailable');
    expect(screen.getByTestId('v')).not.toHaveTextContent('$0');
  });
});

describe('Reveal', () => {
  it('renders its children visibly when the browser cannot observe', () => {
    render(<Reveal><span>content</span></Reveal>);
    expect(screen.getByText('content').parentElement).toHaveClass('cl-in');
  });
});
