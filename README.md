# OpenLMIS SELV UI

The new OpenLMIS UI for SELV. It is the [core OpenLMIS UI](https://github.com/OpenLMIS/openlmis-ui)
plus SELV's changes, served under `/v2` beside the current SELV UI.

- **Core repo:** [OpenLMIS/openlmis-ui](https://github.com/OpenLMIS/openlmis-ui) (`upstream`)
- **Image:** [`openlmismz/openlmis-ui`](https://hub.docker.com/r/openlmismz/openlmis-ui)
- **Version:** `project.properties`
- **Checks:** GitHub Actions on every pull request and `master` push
- **Image builds:** SELV's Jenkins, job "[New UI] OpenLMIS SELV UI"

## Set up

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

## Make a change

- **Fixes and features for every country** go to [core](https://github.com/OpenLMIS/openlmis-ui)
  first, then reach SELV through a core update.
- **SELV-only changes**, such as branding, go here as a pull request to `master`.

## Update from core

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

## Build and release

GitHub Actions runs lint, tests and the build on every pull request. Every `master` build on
Jenkins pushes `openlmismz/openlmis-ui:<version>`; pull request builds only build. SELV
versions are independent of core: bump `version` in `project.properties` to release, and note
the core version it is built on.

## Default stock reasons

`DEFAULT_ISSUE_REASON_ID` and `DEFAULT_RECEIVE_REASON_ID` lock their event's Reason field to
that reason and keep comments available. The app reads the configured reason by id, even when
it is absent from the facility's assigned list. An unreadable id prevents the editor opening.
Editable drafts adopt the configured reason and retain comments; submitted events stay unchanged.
Without a configured id, the normal reason list remains available. Home downloads include the
configured reasons for offline use.

## More

The core [README](https://github.com/OpenLMIS/openlmis-ui#readme) covers environment
variables, scripts and offline testing. [AGENTS.md](AGENTS.md) holds the coding rules and
[docs/](docs/README.md) the user and deployment guides.
