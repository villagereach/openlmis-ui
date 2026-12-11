import { useSuspenseQueries } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { ClipboardPenLineIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/app-shell/load-error';
import { NoAccess } from '@/components/app-shell/no-access-page';
import { QueryBoundary } from '@/components/app-shell/query-boundary';
import {
  FacilityProgramSelector,
  FacilityProgramSelectorSkeleton,
} from '@/components/pickers/facility-program-selector/facility-program-selector';
import {
  Workspace,
  WorkspaceContent,
  WorkspaceDescription,
  WorkspaceHeader,
  WorkspaceHeading,
  WorkspaceIcon,
  WorkspaceTitle,
} from '@/components/workspace/workspace';
import { isForbidden } from '@/features/auth/lib/access';
import {
  homeFacilityOptions,
  stockPickerFacilitiesOptions,
  userProgramsOptions,
  userRecordOptions,
} from '@/features/reference-data/api/queries';
import { PendingDeviceWork } from '@/features/stock-events/components/pending-device-work';
import {
  type ConfiguredEventKind,
  EVENT_KINDS,
  homeStockDataset,
  receiveCatalogDataset,
} from '@/features/stock-events/lib/event-kinds';
import {
  homeStockProvider,
  selvHomeStockAcceptance,
} from '@/features/stock-events/lib/home-stock-provider';
import { programReadiness } from '@/features/stock-events/lib/program-readiness';
import {
  acceptsReceiveCatalog,
  receiveCatalogProvider,
} from '@/features/stock-events/lib/receive-catalog-provider';
import {
  configuredEventReasonId,
  isHomeEventPair,
} from '@/features/stock-events/lib/selv-event-policy';
import { useDownloadedScopes } from '@/hooks/use-downloaded-scopes';
import { facilityProgramOptions, recordLabel } from '@/lib/facility-program-selection';
import { useOnline } from '@/lib/online';
import { type Permissions, programGrants } from '@/lib/permissions';
import { homeStockPrograms } from '@/lib/stock-programs';
import { TOUR_ANCHORS } from '@/lib/tour-anchors';

const TITLES = {
  adjustment: 'nav.stock-management.adjustments',
  issue: 'nav.stock-management.issue',
  receive: 'nav.stock-management.receive',
  unpack: 'nav.stock-management.unpack',
} as const;

export function SelvStockEventPicker({
  kind,
  userId,
  permissions,
}: {
  kind: ConfiguredEventKind;
  userId?: string;
  permissions?: Permissions;
}) {
  const { t } = useTranslation();
  return (
    <Workspace>
      <WorkspaceHeader>
        <WorkspaceHeading>
          <WorkspaceIcon>
            <ClipboardPenLineIcon />
          </WorkspaceIcon>
          <WorkspaceTitle>{t(TITLES[kind])}</WorkspaceTitle>
          <WorkspaceDescription>{t(EVENT_KINDS[kind].copy.pageDescription)}</WorkspaceDescription>
        </WorkspaceHeading>
      </WorkspaceHeader>
      <WorkspaceContent>
        {userId && (
          <PendingDeviceWork
            match={(event) => event.kind === kind}
            message={{
              online: 'offline-events.program-pending-online',
              offline: 'offline-events.program-pending-offline',
              values: { kind },
            }}
          />
        )}
        <QueryBoundary
          resetKey={userId}
          pendingFallback={<FacilityProgramSelectorSkeleton />}
          errorComponent={({ error, reset }) =>
            isForbidden(error) ? (
              <NoAccess />
            ) : (
              <LoadError
                error={error}
                reset={reset}
                title={t('stock-programs.load-error-title')}
                description={t('stock-programs.load-error')}
              />
            )
          }
        >
          {userId && permissions ? (
            <EventFacilityOptions kind={kind} userId={userId} permissions={permissions} />
          ) : (
            <FacilityProgramSelectorSkeleton />
          )}
        </QueryBoundary>
      </WorkspaceContent>
    </Workspace>
  );
}

function EventFacilityOptions({
  kind,
  userId,
  permissions,
}: {
  kind: ConfiguredEventKind;
  userId: string;
  permissions: Permissions;
}) {
  const online = useOnline();
  const [user, programs, facilities] = useSuspenseQueries({
    queries: [
      userRecordOptions(userId),
      userProgramsOptions(userId),
      stockPickerFacilitiesOptions(online),
    ],
  });
  return user.data.homeFacilityId ? (
    <HomeEventFacilityOptions
      kind={kind}
      homeId={user.data.homeFacilityId}
      permissions={permissions}
      programs={programs.data}
      facilities={facilities.data}
    />
  ) : (
    <EventPairSelector
      kind={kind}
      homeFacility={undefined}
      permissions={permissions}
      programs={programs.data}
      facilities={facilities.data}
    />
  );
}

type PairSources = Parameters<typeof homeStockPrograms>[0];
type SelectorProps = Pick<PairSources, 'homeFacility' | 'programs'> & {
  kind: ConfiguredEventKind;
  permissions: Permissions;
  facilities: Parameters<typeof facilityProgramOptions>[0]['facilities'];
};

function HomeEventFacilityOptions({
  homeId,
  ...props
}: Omit<SelectorProps, 'homeFacility'> & { homeId: string }) {
  const [home] = useSuspenseQueries({ queries: [homeFacilityOptions(homeId)] });
  return <EventPairSelector {...props} homeFacility={home.data} />;
}

function EventPairSelector({
  kind,
  permissions,
  homeFacility,
  programs,
  facilities,
}: SelectorProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const online = useOnline();
  const config = EVENT_KINDS[kind];
  const grants = useMemo(() => programGrants(permissions, config.right), [permissions, config]);
  const sources = useMemo(
    () => ({ homeFacility, programs, grants }),
    [homeFacility, programs, grants],
  );
  const options = useMemo(
    () => ({
      ...facilityProgramOptions({ homeFacilityId: homeFacility?.id, programs, facilities, grants }),
      myPrograms: homeStockPrograms(sources),
    }),
    [homeFacility, programs, facilities, grants, sources],
  );
  const scopes = useMemo(
    () =>
      options.myPrograms.map((program) => ({
        id: program.id,
        name: recordLabel(program),
        key: [homeFacility?.id ?? '', program.id],
      })),
    [options.myPrograms, homeFacility],
  );
  const provider = useMemo(() => homeStockProvider(), []);
  const catalogProvider = useMemo(() => receiveCatalogProvider(), []);
  const homeStock = homeStockDataset(config);
  const minimumFormat = homeStock?.minimumFormat ?? 4;
  const reasonId = configuredEventReasonId(kind);
  const acceptsHomeStock = useMemo(
    () => selvHomeStockAcceptance(minimumFormat, reasonId),
    [minimumFormat, reasonId],
  );
  const downloaded = useDownloadedScopes(provider, scopes, {
    enabled: !online && !!homeStock,
    accepts: acceptsHomeStock,
  });
  const catalog = useDownloadedScopes(catalogProvider, scopes, {
    enabled: !online && receiveCatalogDataset(config),
    accepts: acceptsReceiveCatalog,
  });
  const unavailable = (programId: string, facilityId?: string): string | undefined => {
    if (online || !programId) return undefined;
    if (!facilityId) {
      const home = options
        .facilitiesFor(programId)
        .find((facility) => isHomeEventPair(sources, facility.id, programId));
      return home ? unavailable(programId, home.id) : t('selv.stock-events.supervised-online');
    }
    if (!isHomeEventPair(sources, facilityId, programId))
      return t('selv.stock-events.supervised-online');
    const readiness = programReadiness({
      programId,
      datasets: config.download,
      states: { 'home-stock': downloaded, 'receive-catalog': catalog },
    });
    if (readiness.state === 'ready') return undefined;
    if (readiness.state === 'checking') return '';
    return t(
      readiness.state === 'not-downloaded'
        ? (
            {
              'catalog-missing': 'stock-programs.catalog-missing-description',
              'no-stock-card-right': 'stock-programs.no-stock-card-right-description',
              'older-download': 'stock-programs.older-download-description',
              'not-downloaded': 'stock-programs.offline-description',
            } as const
          )[readiness.reason]
        : 'stock-programs.offline-description',
    );
  };
  return (
    <div data-tour={TOUR_ANCHORS.stockEventPrograms}>
      <FacilityProgramSelector
        options={options}
        applied={{}}
        programUnavailable={unavailable}
        unavailableDisplay="inline"
        onDraftChange={() => {}}
        onSearch={({ facilityId, programId }) =>
          void navigate({ to: config.editorRoute, params: { facilityId, programId } })
        }
      />
    </div>
  );
}
