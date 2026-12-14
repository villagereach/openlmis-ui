# OpenLMIS SELV UI

The new OpenLMIS UI for SELV. It is the [core OpenLMIS UI](https://github.com/OpenLMIS/openlmis-ui)
plus SELV's changes, served under `/v2` beside the current SELV UI.

- **Core repo:** [OpenLMIS/openlmis-ui](https://github.com/OpenLMIS/openlmis-ui) (`upstream`)
- **Image:** [`openlmismz/openlmis-ui`](https://hub.docker.com/r/openlmismz/openlmis-ui)
- **Version:** `project.properties`
- **Checks:** GitHub Actions on every pull request and `master` push
- **Image builds:** SELV's Jenkins, job "[New UI] OpenLMIS SELV UI"

## Set Up

```bash
git clone https://github.com/villagereach/openlmis-ui.git
cd openlmis-ui
git remote add upstream https://github.com/OpenLMIS/openlmis-ui.git
cp .env.example .env
pnpm install
pnpm dev
```

Requires Node 24 (`.nvmrc`) and pnpm 12. Point `VITE_API_PROXY_TARGET` and
`VITE_LEGACY_UI_URL` in `.env` at a SELV server to work against its data.

## Make A Change

- **Fixes and features for every country** go to [core](https://github.com/OpenLMIS/openlmis-ui)
  first, then reach SELV through a core update.
- **SELV-only changes**, such as branding, go here as a pull request to `master`.

## Update From Core

```bash
git fetch upstream
git checkout -b chore/sync-core origin/master
git merge upstream/master
git push -u origin chore/sync-core
```

Open a pull request and merge it with **Create a merge commit**, never squash or rebase, so
the next update only brings new core commits. On conflicts, keep SELV's `version` and
`projectName` in `project.properties`, the image and credentials in `Jenkinsfile`, and this
README.

## Build And Release

GitHub Actions runs lint, tests and the build on every pull request. Every `master` build on
Jenkins pushes `openlmismz/openlmis-ui:<version>`; pull request builds only build. SELV
versions are independent of core: bump `version` in `project.properties` to release, and note
the core version it is built on.

## SELV Configuration

The fork supplies the SELV crest, name and Portuguese default in code. English and Portuguese
are the only offered languages; a saved English choice is respected. Unpack and One Network
remain hidden regardless of their settings. Profile notifications offer Email only.

Use SELV backend services for Exchange Rate, DHIS2, district batch approval, cold chain capacity
and shipment confirmation. Their screens use the signed-in user's rights. Exchange Rate writes
need `EXCHANGE_RATE_MANAGE`; DHIS2 needs `MANAGE_DHIS2`, with `MANAGE_DHIS2_PERIODS` for period
mappings and `MANAGE_DHIS2_SUPERVISORY_NODES` grants for synchronization facility choices.
District Batch Approve needs `BATCH_APPROVE_SCREEN=true` and requisition approval access through
a supervisory node.

Keep `SYSTEM_SETTINGS` off on SELV: its backend does not provide the configuration endpoint.
`QUANTITY_UNIT_OPTION` (`PACKS`, `DOSES` or `BOTH`) and `DEFAULT_QUANTITY_UNIT` (`PACKS` or
`DOSES`) control quantity entry, including shipment fills. These are container settings written
to `config.json` at startup. See the [deployment guide](docs/deployment/deployment.md) for all
settings and the [SELV guide](docs/selv/selv.md) for the user-facing changes.

### Default Stock Reasons

`DEFAULT_ISSUE_REASON_ID` and `DEFAULT_RECEIVE_REASON_ID` lock their event's Reason field to
that reason and keep comments available. The app reads the configured reason by id, even when
it is absent from the facility's assigned list. An unreadable id prevents the editor opening.
Editable drafts adopt the configured reason and retain comments; queued and submitted events
stay unchanged. Without a configured id, the normal reason list remains available. Home downloads
include readable configured reasons for offline use. A missing configured reason makes that
event's download outdated; it does not prevent other home stock downloads.

Set the container variables above in production. For `pnpm dev`, use
`VITE_DEFAULT_ISSUE_REASON_ID` and `VITE_DEFAULT_RECEIVE_REASON_ID` in `.env`. SELV's reason ids
are `1c2ae47a-a6eb-4277-81c1-d11c082799cb` for Issue and
`2cf5f2eb-ad1c-49de-a387-fe961857318e` for Receive. Verify that the target server has them.

### Reports

Five fixed PDF template ids in `src/lib/selv-reports.ts` cover Stock On Hand, Stock Card,
Physical Inventory, Order and Proof Of Delivery. SELV report migrations supply those templates.
Requisition printing uses `/api/reports/requisitions/{id}/print`. `REPORTING_SERVICES` controls
the report catalog modules, not these template ids. Pick And Pack and stock event prints keep
their existing readers. There are no per-template environment overrides.

## More

The core [README](https://github.com/OpenLMIS/openlmis-ui#readme) covers environment
variables, scripts and offline testing. [AGENTS.md](AGENTS.md) holds the coding rules and
[docs/](docs/README.md) the user and deployment guides.
