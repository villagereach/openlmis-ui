import { describe, expect, it } from 'vitest';
import {
  coldChainExtraData,
  orderVolume,
  overCapacity,
} from '@/features/requisitions/lib/cold-chain';
import { column, line, product, record } from '@/features/requisitions/lib/fixtures/builders';

describe('SELV cold chain', () => {
  const chilled = product({
    maximumTemperature: { value: 8, temperatureMeasurementUnitCode: 'CEL' },
    inBoxCubeDimension: { value: 25, measurementUnitCode: 'MLT' },
  });
  it('uses rounded packs and includes non-full supply while excluding skipped and warm products', () => {
    const requisition = record({
      requisitionLineItems: [
        line({ requestedQuantity: 26 }),
        line({ id: 'skip', skipped: true, requestedQuantity: 1000 }),
        line({
          id: 'non-full',
          orderable: { id: 'other', versionNumber: 1 },
          requestedQuantity: 20,
        }),
      ],
    });
    const other = { ...chilled, id: 'other', programs: [] };
    expect(orderVolume(requisition, [chilled, other])).toBe(1.25);
    expect(
      orderVolume(requisition, [{ ...chilled, maximumTemperature: { value: 9 } }, other]),
    ).toBe(0.5);
    expect(orderVolume(requisition, [{ ...chilled, netContent: null }])).toBe(0);
    expect(orderVolume(requisition, [{ ...chilled, inBoxCubeDimension: null }])).toBe(0);
  });
  it('uses approved quantities after authorization and preserves a manually entered packs value', () => {
    const requisition = record({
      status: 'AUTHORIZED',
      requisitionLineItems: [line({ requestedQuantity: 100, approvedQuantity: 16 })],
    });
    expect(orderVolume(requisition, [chilled])).toBe(0.5);
    expect(
      orderVolume(
        {
          ...requisition,
          template: {
            columnsMap: { packsToShip: column('packsToShip', 0, { source: 'USER_INPUT' }) },
          },
          requisitionLineItems: [line({ packsToShip: 4 })],
        },
        [chilled],
      ),
    ).toBe(1);
  });
  it('compares strictly, including zero and negative capacities, without treating unavailable capacity as zero', () => {
    expect(overCapacity(1, 1)).toBe(0);
    expect(overCapacity(1.5, 1)).toBe(0.5);
    expect(overCapacity(1, 0)).toBe(1);
    expect(overCapacity(0, -2)).toBe(2);
    expect(overCapacity(2, undefined)).toBe(0);
  });
  it('merges server metadata and keeps stored capacity when unavailable while recalculating the sent record', () => {
    const requisition = {
      ...record({ requisitionLineItems: [line({ requestedQuantity: 20 })] }),
      extraData: { originalRequisition: 'original', custom: 'kept', availableCceCapacity: 7 },
    };
    expect(coldChainExtraData(requisition, [chilled], undefined)).toEqual({
      originalRequisition: 'original',
      custom: 'kept',
      availableCceCapacity: 7,
      orderVolume: 0.5,
    });
    expect(coldChainExtraData(requisition, [chilled], 0).availableCceCapacity).toBe(0);
    expect(requisition.extraData).not.toHaveProperty('orderVolume');
  });
});
