export type DhisServer = { id: string; name: string; url: string; username: string };
export type ServerValues = Omit<DhisServer, 'id'> & { password: string };
export type DhisDataset = {
  id: string;
  name: string;
  dhisDatasetId: string;
  cronExpression: string;
  timeOffset: number;
};
export type DhisElement = {
  id: string;
  name: string;
  source: string;
  indicator: string;
  orderable: string;
  element: string;
  categoryCombo: string;
};
export type ElementCombo = { fullComboName: string; element: string; categoryCombo: string };
export type RemoteDataset = { id: string; displayName: string; periodType?: string };
export type PeriodMapping = {
  id: string;
  name: string;
  source: string;
  dhisPeriod: string;
  processingPeriodId: string;
  startDate: string;
  endDate: string;
};
export type DhisLevel = 'servers' | 'datasets' | 'elements';
export type DhisRow = { id: string; name: string } & Partial<
  DhisServer & DhisDataset & DhisElement
>;
