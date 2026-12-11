import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { RecordSummary, RecordSummaryFields } from '@/components/display/record-summary';
import { ColdChainHeader } from '@/features/requisitions/components/cold-chain-header';

it('marks both volume and capacity when over capacity and clears warnings for unavailable capacity', () => {
  const header = (state: 'ready' | 'calculating' | 'error', available?: number, excess = 0) => (
    <RecordSummary>
      <RecordSummaryFields>
        <ColdChainHeader volume={3} available={available} excess={excess} state={state} />
      </RecordSummaryFields>
    </RecordSummary>
  );
  const { rerender } = render(header('ready', 1, 2));
  expect(screen.getAllByLabelText('requisitions.cold-chain.over-capacity')).toHaveLength(2);
  for (const icon of screen.getAllByLabelText('requisitions.cold-chain.over-capacity'))
    expect(icon.parentElement).toHaveClass('text-destructive');
  rerender(header('calculating'));
  expect(screen.getByText('requisitions.cold-chain.calculating')).toBeInTheDocument();
  expect(screen.queryByLabelText('requisitions.cold-chain.over-capacity')).not.toBeInTheDocument();
  rerender(header('error'));
  expect(screen.getByText('requisitions.cold-chain.error')).toBeInTheDocument();
  expect(screen.queryByLabelText('requisitions.cold-chain.over-capacity')).not.toBeInTheDocument();
});
