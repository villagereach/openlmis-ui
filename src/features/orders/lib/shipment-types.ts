export type ShipmentStockCard = {
  orderable: { id: string };
  lot?: { id: string } | null;
  stockOnHand: number | null;
  stockCard: { id: string };
  active: boolean;
};
export type ShipmentSummary = {
  orderable: { id: string };
  stockOnHand: number | null;
  canFulfillForMe?: ShipmentStockCard[];
};
export type ShipmentSavedLine = {
  id?: string;
  orderable: { id: string; versionNumber: number } | null;
  lot: { id: string } | null;
  quantityShipped: number | null;
};
export type ShipmentRecord = {
  id: string;
  order: { id: string };
  notes?: string | null;
  lineItems: ShipmentSavedLine[];
};
export type ShipmentBody = {
  shipmentDate?: string;
  extraData?: Record<string, string>;
  order: { id: string };
  notes?: string | null;
  lineItems: ShipmentSavedLine[];
};
export type ShipmentDraftBody = ShipmentBody & { id: string };
