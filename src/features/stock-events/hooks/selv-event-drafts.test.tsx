import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useLoginData } from '@/features/auth/store/login-data';
import { useEventForm } from '@/features/stock-events/hooks/use-event-form';
import { useStockEventAutosave } from '@/features/stock-events/hooks/use-stock-event-autosave';
import { eventPayload, newEventLine } from '@/features/stock-events/lib/event-form';
import {
  createStockEventContext,
  readStockEventDraft,
  saveStockEventDraft,
} from '@/features/stock-events/lib/stock-event-local';
import { enqueueStockEvent } from '@/features/stock-events/lib/stock-event-queue';
import { getLocalDb, LOCAL_TABLES } from '@/integrations/local-db';

const selection = { kind: 'issue' as const, facilityId: 'home', programId: 'p' };
const today = '2026-12-11';

afterEach(async () => {
  await getLocalDb().table(LOCAL_TABLES.stockEventDrafts).clear();
  await getLocalDb().table(LOCAL_TABLES.stockEventQueue).clear();
  useLoginData.getState().clearLoginData();
});

it('reopens editable corrections with the locked reason and preserves their comments and frozen originals', async () => {
  useLoginData
    .getState()
    .setLoginData({ referenceDataUserId: 'draft-owner', username: 'owner', accessToken: 'token' });
  const context = createStockEventContext(selection);
  const line = {
    ...newEventLine(
      {
        orderable: { id: 'product', productCode: 'P', fullProductName: 'Product' },
        stockOnHand: 10,
        lot: null,
      },
      undefined,
      today,
      { kind: 'issue', productHasLots: false },
    ),
    counterparty: 'destination',
    reasonId: 'old',
    reasonFreeText: 'Original explanation',
  };
  line.quantity.doses = '2';
  const draft = await saveStockEventDraft(context, undefined, [line]);
  if (!draft) throw new Error('Missing draft');
  const queued = await enqueueStockEvent(
    context,
    draft,
    eventPayload({ ...selection, lines: [line], signature: 'Owner' }),
    {
      facility: { id: 'home', code: 'H', name: 'Home' },
      program: { id: 'p', code: 'P', name: 'Program' },
    },
  );
  const frozen = await context.db.table(LOCAL_TABLES.stockEventDrafts).get(draft.draftId);
  await saveStockEventDraft(context, undefined, [line]);
  const { result, unmount } = renderHook(() => {
    const form = useEventForm({
      kind: 'issue',
      reasons: [],
      today,
      onValid: () => {},
      onInvalid: () => {},
    });
    const autosave = useStockEventAutosave(
      true,
      selection,
      form,
      undefined,
      today,
      undefined,
      'locked',
    );
    return { form, autosave };
  });
  await waitFor(() => expect(result.current.autosave.loading).toBe(false));
  expect(result.current.form.state.values.lines[0]).toMatchObject({
    reasonId: 'locked',
    reasonFreeText: 'Original explanation',
  });
  await act(async () => {
    await result.current.autosave.flush();
  });
  expect((await readStockEventDraft(context))?.lines[0]).toMatchObject({
    reasonId: 'locked',
    reasonFreeText: 'Original explanation',
  });
  expect(await context.db.table(LOCAL_TABLES.stockEventDrafts).get(draft.draftId)).toEqual(frozen);
  expect(await context.db.table(LOCAL_TABLES.stockEventQueue).get(queued.sequence)).toEqual(queued);
  unmount();
});
