# PLAN: dedicated transaction `name` field

Branch: `feature-add-name-field` (fork: `tan-73/ezbookkeeping`)
Issue: none (Linear requirement waived by the user for this work)

## Goal

Add a short, dedicated **name** (title/payee) to every transaction, separate from the free-text `comment`
(which stays as "notes"). The name shows in lists, can be searched, is editable on desktop and mobile, and
round-trips through export, import, templates, the API and MCP.

## Decisions (change these before coding if you disagree)

| Topic | Decision | Why |
|---|---|---|
| Column | `Name string` on `Transaction`, `VARCHAR(128) NOT NULL DEFAULT ''` | `Sync2` adds the column automatically, and existing rows need a default or the ALTER fails on non-empty tables. Verify on SQLite, then MySQL/Postgres if used. |
| Required? | Optional, empty string allowed | Existing transactions and imports have no name. |
| Max length | 128 (API `binding:"max=128"`, frontend const) | Names are short. Comment stays 255. |
| Search | `keyword` matches `name` OR `comment` | Users expect searching for a payee to work. |
| Imports | Name stays empty by default. Add an optional `Name` column type to import mapping. | No behavior change for existing imports. |
| Templates | **Decided (option a)**: separate `TransactionName` column on `TransactionTemplate` (`VARCHAR(128) NOT NULL DEFAULT ''`), JSON key `transactionName`. The existing template `name` stays the template's title. | Explicit, and existing templates and scheduled output are unchanged. |
| Fork hygiene | Keep edits to shared files minimal. Put new constants and helpers in new files where it makes sense. | Fewer upstream merge conflicts. |

## Baseline (step 1, run 2026-11-26 on `main` @ 3580459f, before any changes)

| Check | Result |
|---|---|
| `go build ./...`, `go vet ./pkg/...` | pass |
| `go test ./pkg/...` | 41 packages ok, **1 fails: `pkg/exchangerates`**, 3 tests (Belarus, Malaysia, Myanmar data sources). They call live third-party APIs, so this is network-dependent and unrelated to this feature. Ignore it, and run `go test` per package for the packages we touch. |
| `npm ci` | pass |
| `vue-tsc --noEmit` | pass, 0 errors. Needs `NODE_OPTIONS=--max-old-space-size=3072` (OOMs at Node 18's default heap). |
| `eslint .` (without `--fix`) | pass, 0 problems. Same heap setting. Don't use `npm run lint` for checking, since it runs `eslint --fix` and rewrites files. |
| `vitest run` | pass: 14 files, 38688 tests. Needs Node >= 22.12 (installed via nvm, see below). |

Node setup (host system Node is 18.19.1, too old): nvm 0.41.0 in `~/.nvm`, Node 22.23.5 (default alias). The installer was run with `PROFILE=/dev/null`, so **shell profiles were not edited**. In each shell run:
`export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 22`
`node_modules` must be installed under Node 22. A `npm ci` under Node 18 silently skips rolldown's native binding.

Commands for later steps:
- Go: `go test ./pkg/models/... ./pkg/services/... ./pkg/api/... ./pkg/converters/...`
- Frontend: `NODE_OPTIONS=--max-old-space-size=3072 npx vue-tsc --noEmit && NODE_OPTIONS=--max-old-space-size=3072 npx eslint .` (the heap flag is still needed on Node 22), then `npx vitest run`

## Touch points (from grep of `Comment` / `comment` on main)

### Backend (Go)
- `pkg/models/transaction.go`: `Transaction` struct (~l.140), create and modify requests (~l.177, ~l.196), response (~l.444), conversion (~l.692), any "info response" helpers.
- `pkg/services/transactions.go`:
  - update column diff (~l.1054, add `name` next to `comment`)
  - duplicate/copy helper (~l.2175)
  - template to transaction (~l.3288)
  - keyword search in 3 SQL places: `buildTransactionQueryCondition` (~l.3134) and the two monthly/total aggregates (~l.2352, ~l.2509)
- `pkg/api/transactions.go`: create (~l.3472), modify (~l.1540), and the "no change" equality check (~l.1562, must include `Name` or edits that only change the name get rejected as unchanged).
- `pkg/models/transaction_template.go`: struct (~l.63), requests (~l.100, ~l.128), conversion (~l.439).
- `pkg/models/imported_transaction.go`: struct, response and sort (~l.34, 54, 97, 145).
- `pkg/converters/converter/data_table_transaction_data_exporter.go` (~l.72): add a `Name` export column.
- `pkg/converters/converter/data_table_transaction_data_importer.go` (~l.383): optional Name mapping.
- `pkg/converters/default/default_transaction_data_json_file_importer.go`: JSON import of name.
- Check `pkg/converters/datatable` for a `TRANSACTION_DATA_TABLE_*` column enum to extend.
- `pkg/mcp/add_transaction_tool_handler.go`, `query_transactions_tool_handler.go`: expose `name`.
- Explorer/insights query models (`pkg/models/explorer.go`, `pkg/api/explorers.go`): check whether they select comment.
- Tests: update `*_test.go` for models, services, api, converters and templates. Add a test that a name-only edit persists.

### Frontend (Vue/TS)
- Models: `src/models/transaction.ts` (constructor, `toCreateRequest`/`toModifyRequest`/clone, response mapping, draft), `src/models/transaction_template.ts`, `src/models/imported_transaction.ts`, `src/models/explorer.ts`.
- `src/lib/transaction.ts`: options, copy and equality (~l.32, 167, 212, 232).
- `src/consts/transaction.ts`: add `TRANSACTION_MAX_NAME_LENGTH = 128`. `src/consts/import_mapping.ts`: new column type.
- `src/stores/transaction.ts`, `src/stores/explorer.ts`.
- Edit forms: `views/desktop/transactions/list/dialogs/EditDialog.vue`, `BatchAddDialog.vue`, `views/mobile/transactions/EditPage.vue`, `views/base/transactions/TransactionEditPageBase.ts`.
- Display: `views/desktop/transactions/ListPage.vue`, `views/mobile/transactions/ListPage.vue`, both `RecentTransactionsWidget.vue`, `views/mobile/HomePage.vue`, `views/desktop/insights/tabs/ExplorerDataTableTab.vue`, reconciliation statement pages.
- Import UI: `ImportTransactionCheckDataTab.vue` plus the mapping UI.
- i18n: add keys to `src/locales/*.json` (English first, other locales fall back or get English text). Check `src/locales/helpers.ts`.

## Steps

1. **Baseline**: run `go build ./...`, `go test ./pkg/...`, `npm ci`, `npm run lint` and the frontend tests so we know what passes before changes. Record failures that already exist.
2. **Backend model and schema** (DONE for the model, SQLite verified): added `Name` to `Transaction`, create/modify requests, `TransactionInfoResponse` and `ToTransactionInfoResponse` in `pkg/models/transaction.go`, plus `MaximumTransactionNameLength = 128`.
   - Verified with a throwaway test (deleted) on in-memory SQLite: real `Transaction` schema, `name` column dropped, row inserted, then `Sync2` re-added it. The old row reads back `name=""`, and a new row round-trips its name. `DEFAULT ''` is honored by xorm.
   - **Still to verify**: MySQL/Postgres, whichever the homelab uses, before deploying. `gofmt` already flags `TransactionCreateBatchRequest` on main (pre-existing, left alone).
3. **Service layer** (DONE except templates, see below), all in `pkg/services/transactions.go`:
   - `ModifyTransaction`: `name` added to the update-column diff. `getRelatedUpdateColumns` passes it through, so transfer pairs stay in sync.
   - `GetRelatedTransferTransaction`: the transfer-in/out mirror copies `Name`.
   - Keyword search: the 3 copy-pasted `comment LIKE` blocks are now one helper, `buildTransactionKeywordCondition`, matching `name OR comment` (exact and `LOWER()` modes). Checked on real SQLite (throwaway test, deleted). Note: LIKE case sensitivity still depends on the DB (SQLite and MySQL default to case-insensitive, Postgres to case-sensitive), as it did for `comment`.
   - Added unit tests: keyword condition (both modes), related-transfer name copy, non-transfer returns nil.
   - Scheduled creation: `createTransactionByScheduledTransactionTemplate` now sets `Name` from the template's `TransactionName` (not from its title). Done together with the template work below.
   - Not covered yet: a DB-backed test that a name-only `ModifyTransaction` persists. The service tests have no DB harness, so this goes in step 6 with a SQLite-backed test.
   - **Template `TransactionName` (DONE)**: `models/transaction_template.go` (column, create/modify requests, `TransactionTemplateInfoResponse.TransactionName`, embedded transaction view uses it), `services/transaction_templates.go` (update column list), `api/transaction_templates.go` (create, modify, and the "nothing to update" equality check).
     - JSON gotcha handled: `TransactionTemplateInfoResponse` embeds `TransactionInfoResponse` (now with `json:"name"`) and has its own `name` (title). Go's JSON picks the shallower field, so `name` = template title and the transaction name is exposed only as `transactionName`. Covered by a test. **Frontend must read `transactionName` for templates, never `name`.**
     - SQLite upgrade of the populated template table verified (throwaway test, deleted).
4. **API layer** (DONE): `pkg/api/transactions.go` now sets `Name` in `createNewTransactionModel` (create, batch and import all go through it) and in the modify handler, and the "nothing will be updated" check includes `Name`. Max length 128 is enforced by the request binding.
   - Unit tests added: `createNewTransactionModel` copies name and comment, and the list response includes `name`.
   - **End-to-end verified** against the real server (loopback only, throwaway SQLite DB and user, since deleted): 32/32 checks. They cover create/get/list names, a legacy client with no `name` key, a name-only edit being accepted and persisted (and an identical edit still rejected), clearing the name, 128 vs 129 chars, search by name vs comment, the statistics keyword filter, both sides of a transfer staying in sync, templates (`name` title vs `transactionName`), and the DB columns. The script is `e2e_name_field.py` in the session scratchpad (not in the repo). Note it needs a fresh DB per run.
5. **Import, export, MCP** (DONE; templates were done under step 3):
   - New data table column `TRANSACTION_DATA_TABLE_NAME = 15` (`pkg/converters/datatable/transaction_data_table.go`). The frontend import mapping needs a matching `Name = 15` in `ImportTransactionColumnType` (step 10).
   - Default CSV/TSV export gains a **last** `Name` column (after `Description`, so existing column positions don't move). Delimiters and newlines in names are neutralised like descriptions.
   - Default CSV/TSV/JSON import and the custom column-mapping importers read `Name` if present (guarded by `HasColumn`). Older exports with no `Name` column still import, with an empty name. JSON import accepts an optional `name` key.
   - `ImportTransactionResponse` and `ImportTransactionRequestItem` carry `name`. The imported-transaction sort now compares name before comment, so ordering stays deterministic.
   - MCP: `add_transaction` takes an optional `name`. `query_transactions` returns `name` (also selectable via `response_fields`), and its `keyword` now matches name or comment (it already did, through the shared search).
   - **Deliberately not changed**: the format-specific importers (WeChat, Alipay, OFX, CAMT, Beancount, MT940, GnuCash, and others) keep mapping their payee/memo into the description. Name stays empty for them. Making them populate `Name` is a per-format follow-up if wanted.
   - Tests added: export with names (including delimiter and newline cases), CSV import with and without a Name column, export-then-import round trip, JSON import, custom mapping with column 15, imported-transaction response and sort order.
   - **End-to-end verified** on a throwaway server (since deleted): 16/16 export/import checks (CSV and TSV export, own-export re-import, pre-Name file, custom mapping with column 15, JSON, committed import), 10/10 MCP checks (tools/list schema, add with and without name, search by name, `response_fields`), and the 32 step-4 checks re-run on the final binary. Scripts: `e2e_import_export.py`, `e2e_mcp.py`, `e2e_name_field.py`, `e2e_up.sh` in the session scratchpad.
   - Known gaps: neither the MCP `add_transaction` tool nor the import parsers validate name length (the same is true of `comment`). A name over 128 characters in an imported file passes parsing and is then rejected by the `max=128` binding when the batch is committed. Consider truncating or flagging overlong names at parse time.
6. **Backend tests** (DONE):
   - New `pkg/services/transactions_name_db_test.go`: runs the real `TransactionService` against a real temporary SQLite database (real datastore, UUID generator and models). Covers: name stored on create, a **name-only** `ModifyTransaction` persists (and leaves the comment and amount alone), clearing the name, and a transfer pair staying in sync after a name-only edit (the mirror row copies the name on create, and the paired transfer-in row follows an edit).
   - Mutation-checked: removing `name` from the update-column diff in `ModifyTransaction` makes both tests fail; restored afterwards.
   - `go build`, `go vet` and `go test ./pkg/...`: 41 packages pass. Only `pkg/exchangerates` fails (live third-party APIs; which banks time out varies between runs). Unrelated to this work.
7. **Frontend models, lib and stores** (DONE):
   - **Key decision: the model property is `transactionName`, not `name`.** `TransactionTemplate extends Transaction` and its `name` is the template title (the edit dialog and page already bind `transaction.name` to the title input). A base-class `name` would have type-checked but silently meant different things for templates. So `Transaction.transactionName` maps to the API's `name` for transactions and to `transactionName` for templates (same as the backend). **Steps 8 and 9 must bind the Name input and display to `transaction.transactionName`, never `.name`.**
   - `src/models/transaction.ts`: `transactionName` field and constructor param; `name` in create/modify requests, `TransactionInfoResponse` (required), `TransactionDraft` (optional, so old saved drafts still load). `Transaction implements Omit<TransactionInfoResponse, 'name'>`.
   - New `TransactionSource` type and `getTransactionSourceName()`: accepts an API response (`name`) or a model object (`transactionName`). Used by `Transaction.of`, `isTransactionEquals`, `isTransactionsEquals`, `removeTransactionFromTransactionList` and `deleteTransaction`. Needed because `Transaction.of(transaction.value)` (snapshot of an edit model, which can be a template) and the list comparison pass model objects where responses are expected. Without it a snapshot would silently lose the name and a name-only change would be ignored.
   - `src/models/transaction_template.ts`: `transactionName` in constructor, create/modify requests and `ofTemplate`/`createNewTransactionTemplate`. `TransactionTemplateInfoResponse extends Omit<TransactionInfoResponse, 'name'>` with `name` (title) plus `transactionName`.
   - `src/models/imported_transaction.ts`: `name` on the model, request and response; a name over 128 characters marks the row invalid (same as comment), which closes the overlong-name gap for the UI import flow.
   - `src/lib/transaction.ts`: `name` URL option (`SetTransactionOptions.name`), copy in `setTransactionModelByTransaction`, name in equality. `src/consts/transaction.ts`: `TRANSACTION_MAX_NAME_LENGTH = 128`. `src/stores/transaction.ts`: a non-empty name counts as a modified draft.
   - `src/stores/explorer.ts` needed no change: it spreads the response, so `name` flows through.
   - Not done on purpose: explorer "description contains" conditions and import replace rules still match the comment only. Matching the name would need new condition types, UI and translations. Possible follow-up.
   - Verified: `vue-tsc` clean, eslint clean on changed files, vitest 15 files passing, including the new `src/models/__tests__/transaction_name.test.ts` (14 tests: model mapping, requests, clone, drafts, URL option, equality, template title vs transaction name, applying a template, import validity).
   - (The mobile `name` URL option was done in step 8.)
8. **Edit UI** (DONE, not yet exercised in a browser):
   - **Field order (changed after review):** Transaction Name is the **second** field, right after the amount (after both amounts for a transfer), and Description stays last. In template mode "Template Name" stays at the very top. Same order on desktop and mobile, including the mobile loading skeleton. (It was first placed above Description, then briefly above the amount, before the final order.)
   - Desktop `EditDialog.vue`: "Transaction Name" text field, bound to `transaction.transactionName`, `maxlength` 128, read-only in View mode. In template mode the form shows both "Template Name" (the title) and "Transaction Name".
   - Desktop `BatchAddDialog.vue`: new "Transaction Name" column before Description (plus a column style). Duplicating a row copies the name (it goes through `Transaction.of`).
   - Mobile `EditPage.vue`: name input (clearable, `maxlength` 128, read-only styling in View mode, no placeholder in View mode), and the `name` URL query option is passed through (`getQueryTransactionOptions`).
   - `TransactionEditPageBase.ts`: `name` added to the options subset copied by `setTransactionModel`. `updateTransactionModelFromRecognizedResponse` (AI receipt recognition) does not set a name; the recognition response has none.
   - i18n: `Transaction Name` and `Your transaction name (optional)` added to `en.json` only. Other locales fall back to English (`fallbackLocale` is the default language), so they show English text until translated (step 10 decides).
   - All requests are built by the models (`toCreateRequest`, `toModifyRequest`, `toTemplate*Request`), so no hand-built request skips the name. The desktop "unsaved changes" check compares `toModifyRequest()` against a `Transaction.of(...)` snapshot, so a name-only edit counts as a change thanks to `TransactionSource` (step 7).
   - Verified: `vue-tsc` and eslint clean on the edited files, `en.json` parses, production `vite build` succeeds (built into the scratchpad; the new strings are in the desktop and mobile bundles). **Not verified:** actual rendering and `v-model` behavior in a browser (none on this machine). That is covered by step 11 manual verification.
   - Not done: no character counter for the name (the input just caps at 128).
9. **List/display UI** (DONE, not yet viewed in a browser):
   - **Display rule:** where a list has a description slot, the name is shown first, emphasised, then ` · ` and the comment. Where a name is empty nothing changes. Category titles stay as they are (mobile list titles are still the category), so no category information is hidden. If you'd rather have the name replace the category as the mobile title, that is a one-line change per list; say so.
   - Desktop `transactions/ListPage.vue`: description cell shows name (medium weight) + comment. No new column, so the skeleton colspan is unchanged.
   - Mobile `transactions/ListPage.vue`, mobile `RecentTransactionsWidget.vue` and mobile `ReconciliationStatementPage.vue`: description line shows `<strong>` name + comment (plain `<strong>` so it does not depend on page CSS; these pages share list styles). The line is also shown when only a name exists.
   - Desktop `RecentTransactionsWidget.vue`: subtitle is now `time · account · name · comment`.
   - Explorer data table and the desktop reconciliation dialog table: new sortable "Transaction Name" column before Description (`name` key). Their exports (explorer export, reconciliation CSV/TSV/SSV) also get a Transaction Name column before Description. These are human-readable exports, not the round-trip import format (that one is in step 5, Name last).
   - Which type each list uses: lists use the `Transaction` model (`transactionName`); widgets, reconciliation and explorer use API responses (`name`).
   - Not changed: mobile loading skeletons, the gallery view (it has no description), mobile `HomePage.vue` (it only passes AI-recognition params).
   - Verified: `vue-tsc`, eslint on the edited files, vitest (15 files) and a production `vite build` (scratchpad, deleted) all pass. **Not verified in a browser** (step 11).
10. **Import UI, i18n, lint, type-check** (DONE; English only, by decision):
   - `ImportTransactionColumnType.Name = 15` ("Transaction Name"), matching the backend column 15. It appears in the column-mapping UI automatically (the tab builds its list from `values()`), and its header is auto-detected.
   - `src/consts/import_mapping.ts`: headers `Name` (in the ezBookkeeping export group) and `Transaction Name` map to it. Plain "Payee" is deliberately not mapped.
   - `ImportTransactionCheckDataTab.vue`: new sortable, inline-editable "Transaction Name" column before Description, with an over-limit warning and tooltip like the description; the check-result export gains a trailing Name column (same position as the default export, so it re-imports).
   - `ImportTransactionExecuteCustomScriptTab.vue`: script items may set `name`.
   - **Translations: English only** (user decision). Nothing added to other locale files.
   - New `src/lib/__tests__/import_mapping_name.test.ts` (type 15, unique type numbers, header detection, existing headers unchanged).
   - Final checks: `vue-tsc` clean, eslint clean on every touched file (check-only), vitest 16 files / 38,706 tests pass, production `vite build` succeeds.
11. **Manual verification** (PARTLY done; the browser part is yours):
   - Done by me on a throwaway loopback server built from the final code (since removed): 32/32 name-field API checks and 16/16 import/export checks (create, name-only edit, clear, 128 vs 129, search by name vs comment, statistics keyword, transfer sync, templates, CSV/TSV export, re-import including a file without a Name column, custom mapping column 15, JSON import, committed import). The MCP suite (10 checks) was run in step 5; MCP code has not changed since.
   - **Not done: any check in a real browser** (none on this machine). A test instance is available: `~/ezbk-test/start.sh` serves the final build on the Tailscale IP, port 18080, own SQLite DB, demo user `admin`. Things to check by hand: add and edit a transaction (name only), duplicate, batch add, save as template and apply it (title vs name), search by name, export CSV and re-import (also choose the new "Transaction Name" column in the custom mapping), mobile edit page and lists, reconciliation and explorer tables.
12. **Docs** (DONE): new `FORK_NOTES.md` at the repo root (behaviour, DB columns, API shape, import/export format, MCP, what is not done, tests, the template/`transactionName` gotcha, upstream-merge advice). A separate file, so the upstream README is untouched. `~/docs/deployments.md` was **not** changed: nothing is deployed to the homelab. `~/ezbk-test` is a throwaway test instance, not a deployment. Update that file when the fork is actually deployed.

## Risks and open questions

- **Schema sync on MySQL/Postgres**: confirm `DEFAULT ''` works with the DB this fork will run on. The homelab deployment's database is the one that matters.
- **Unique index** `UQE_transaction_uid_time`: untouched, but remember it when writing tests (two transactions at the same time per user conflict).
- **Upstream merges**: `Transaction` and the transaction service are hot files upstream. Merge or rebase upstream often while this is in flight. Add an `upstream` remote if there isn't one.
- **Import/export format compat**: adding an export column changes CSV output. **Resolved:** `Name` is the last column (step 5), and files without it still import.
- **Display fallback**: when there is no name, the list shows the category/comment as before. Don't hide the comment when a name exists.

- **Template naming**: resolved, see the decisions table. Frontend `src/models/transaction_template.ts` must map `transactionName` (not `name`) into the transaction part of a template.

## Definition of done

- [ ] Name can be set and edited on desktop and mobile (code and builds done; **needs a check in a browser**)
- [x] Name persists, and a name-only edit isn't rejected as "no change" (service test on SQLite, API e2e)
- [x] Search by name works (API e2e)
- [x] Export and import round-trip the name (API e2e, unit tests)
- [x] Templates and MCP carry the name (API e2e, MCP e2e in step 5)
- [x] Existing data upgrades cleanly (empty name), verified on SQLite only. **MySQL/PostgreSQL unverified.**
- [x] `go test ./pkg/...` (except the network-dependent exchangerates tests), lint and frontend tests pass
