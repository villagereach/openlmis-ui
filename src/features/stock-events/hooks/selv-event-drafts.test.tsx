import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useLoginData } from '@/features/auth/store/login-data';
import { useEventForm } from '@/features/stock-events/hooks/use-event-form';
import { useStockEventAutosave } from '@/features/stock-events/hooks/use-stock-event-autosave';
import { newEventLine } from '@/features/stock-events/lib/event-form';
import {
  createStockEventContext,
  readStockEventDraft,
  saveStockEventDraft,
} from '@/features/stock-events/lib/stock-event-local';
import { getLocalDb, LOCAL_TABLES } from '@/integrations/local-db';

const selection = { kind: 'issue' as const, facilityId: 'home', programId: 'p' };
const today = '2026-12-11';

afterEach(async () => {
  await getLocalDb().table(LOCAL_TABLES.stockEventDrafts).clear();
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
    reasonId: 'old',
    reasonFreeText: 'Original explanation',
  };
  const draft = await saveStockEventDraft(context, undefined, [line]);
  const frozen = { ...draft, draftId: 'frozen', localEventId: 'queued', state: 'frozen' };
  await context.db.table(LOCAL_TABLES.stockEventDrafts).put(frozen);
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
  expect(await context.db.table(LOCAL_TABLES.stockEventDrafts).get('frozen')).toEqual(frozen);
  unmount();
});
