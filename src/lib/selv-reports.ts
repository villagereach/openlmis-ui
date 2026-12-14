const SELV_REPORT_TEMPLATES = {
  stockOnHand: '7d37ec81-a24d-402c-bd2d-3e37f43d7c2d',
  stockCard: 'e67b09ad-4cc6-4fd7-83f8-f33e7aea060a',
  physicalInventory: '968b4abc-ea64-4285-9f46-64544d8af37e',
  order: 'a32c5b59-a102-46c4-9ecc-2b56d985a12c',
  proofOfDelivery: '2db2b18e-ceff-4d24-b20b-5a232608f8a4',
} as const;

type ReportParams = {
  stockOnHand: { programId: string; facilityId: string };
  stockCard: { stockCardId: string };
  physicalInventory: { physInventoryId: string };
  order: { orderId: string };
  proofOfDelivery: { orderId: string };
};

export function selvReportUrl<T extends keyof ReportParams>(
  report: T,
  params: ReportParams[T] & { lang?: string },
) {
  const query = new URLSearchParams(params);
  return `/reports/templates/common/${SELV_REPORT_TEMPLATES[report]}/pdf?${query}`;
}
