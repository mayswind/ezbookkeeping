# Fork notes

Changes this fork makes on top of upstream ezBookkeeping. Kept in its own file so the upstream README stays untouched (fewer merge conflicts).

## Transaction entry flow (mobile and desktop)

Changes to the "add transaction" page on mobile (`src/views/mobile/transactions/EditPage.vue`) and to the desktop add/edit dialog (`src/views/desktop/transactions/list/dialogs/EditDialog.vue`). The desktop equivalents are listed at the end of this section.

### Behaviour

- **Amount pad opens by itself** when a new transaction is opened (and after "save and add new"). Not when the amount is already filled (template, duplicate, draft with an amount, `amount` in the URL, AI recognition) and not when editing or viewing.
- **OK on the amount moves on**: expense and income go to the **Transaction Name** field with the keyboard open. A transfer first opens the **Transfer In** amount pad, and OK there goes to the name. Dismissing a pad (swipe, tap outside) does not move on, and neither does the "=" of a pending calculation.
- **Enter on the name opens the category picker** and closes the keyboard. The keyboard's action key is set to "next".
- **Accounts are picked in one tap**: the account sheets (source and destination) are a single list grouped by account category, with balances and the search box, instead of the two-column category/account sheet. Component: `components/mobile/GroupedAccountSelectionSheet.vue`. The two-column sheet is unchanged and still used elsewhere.
- **Last used accounts**: a new transaction starts on the account last *saved* for that type (expense, income, transfer source) and, for transfers, the last destination, instead of the profile default. Switching the type segment follows the remembered account of the new type, unless an account was picked by hand. A remembered account that is hidden or deleted falls back to the profile default. Stored per browser in `localStorage` key `ebk_user_last_used_accounts` (`src/lib/last_used_accounts.ts`); nothing is stored on the server.
- The "save this draft?" check treats the pre-selected remembered accounts as untouched (new optional `initDestinationAccountId` argument on `isTransactionDraftModified` / `saveTransactionDraft`).

### Notes

- The focus on the name field must run synchronously inside the tap on OK, or mobile browsers will not show the keyboard. `NumberPadSheet` therefore emits `confirmed` (OK pressed) and `closed` (finished closing) events; the transfer-in pad opens on `closed` so two sheets never animate at once.
- Verified in headless Chromium with an Android-sized touch viewport (not a real phone keyboard): the pad, focus, Enter, one-tap account, remembered accounts, type switching, draft prompt, transfer chain and untouched edit mode.
- Not done: no setting to switch the auto-open off.

### More Options (mobile and desktop)

**Transaction Timezone** and **Description** are no longer on the main form. They sit under a **More Options** row at the bottom of the page (a fold that opens and closes on tap, closed by default). It opens by itself when it already holds something: a description, or a timezone that differs from the current one (editing/viewing, templates, drafts). Nothing changes in the stored data. The timezone row still only exists for transactions and scheduled templates. Only the English string `More Options` was added; other languages fall back to English.

### Desktop equivalents

- **Amount focused when the dialog opens** (new transaction only; not for templates, drafts with an amount, AI recognition or editing/viewing).
- **Enter on the amount** goes to the next field: for a transfer, source amount -> Transfer In amount -> Transaction Name. **Enter on the name** opens the category dropdown (`TwoColumnSelect` gained an exposed `open()`).
- **Accounts in one click**: the source and destination account dropdowns are a single list grouped by category (`components/desktop/GroupedAccountSelect.vue`, a `v-autocomplete` with category headers, balances and typing to filter; typing a category name shows its accounts). `TwoColumnSelect` is unchanged and still used for categories and elsewhere.
- **Last used accounts** and the draft-prompt handling behave exactly as on mobile and share `src/lib/last_used_accounts.ts` (so a browser remembers one set of accounts for both UIs).
- Verified in headless Chromium (desktop viewport): focus, Enter chain, flat list, search, remembered accounts per type, draft prompt, More Options, view mode.
- The batch add dialog and other screens that use `TwoColumnSelect` for accounts are not changed.

## Transaction name

Every transaction has an optional short **name** (payee or title, up to 128 characters), separate from the free-text description (`comment`, up to 255).

### Behaviour

- Empty by default. Existing transactions get an empty name when the database is upgraded.
- Shown in lists first and emphasised, then ` · ` and the description. Editable on desktop (edit dialog, batch add) and mobile (edit page), as the second field after the amount.
- The list search keyword matches **name or description**.
- Transfers are stored as two rows. Editing the name updates both.
- Templates keep two separate things: the template **title** (`name`) and the **transaction name** the template fills in (`transactionName`). Applying a template sets only the transaction name.

### Database

- `transaction.name`: `VARCHAR(128) NOT NULL DEFAULT ''`.
- `transaction_template.transaction_name`: `VARCHAR(128) NOT NULL DEFAULT ''`.
- Added automatically by the startup schema sync (`database update`). Verified on SQLite. **MySQL and PostgreSQL are not verified**; check before deploying to either.

### API

- Transaction create, modify, list and get use `name`. Max 128 (validated by request binding).
- Template create, modify and info use `transactionName` for the transaction name. `name` is the template title.
- A client that sends no `name` leaves the name empty.

### Import and export

- The default CSV/TSV export has a `Name` column **last**, after `Description`, so existing column positions do not move.
- The default CSV/TSV/JSON importers and the custom column mapping read `Name` (column type 15) when present. Older exports without it still import, with an empty name.
- In the import mapping UI the column is called "Transaction Name"; headers `Name` and `Transaction Name` are auto-detected.
- The custom-script importer accepts an optional `name` key on each item.
- A name over 128 characters marks the row invalid in the import review table.
- Not changed: the format-specific importers (WeChat, Alipay, OFX, CAMT, Beancount, MT940, GnuCash and others) still put payee or memo into the description, so the name stays empty for them.

### MCP

- `add_transaction` takes an optional `name`. `query_transactions` returns `name`, and its `keyword` matches name or description.

### Not done

- The explorer's "description contains" conditions and the import replace rules match the description only.
- No translations: the new labels exist in `en.json` only; other languages show English.
- No character counter on the name input (it just stops at 128).

### Tests

- Go: unit tests in `pkg/services`, `pkg/api`, `pkg/models` and `pkg/converters`, plus SQLite-backed service tests in `pkg/services/transactions_name_db_test.go` (name stored, name-only edit persists, cleared, transfer pair stays in sync).
- Frontend: `src/models/__tests__/transaction_name.test.ts` and `src/lib/__tests__/import_mapping_name.test.ts`.
- Known unrelated failures: `pkg/exchangerates` tests call live third-party APIs and fail when those are unreachable.

### Frontend gotcha

`TransactionTemplate` extends `Transaction`, and a template's `name` is its title. So the frontend model stores the transaction name in `transactionName` (mapped to the API's `name` for transactions). Never bind a transaction name input to `.name`. `TransactionSource` and `getTransactionSourceName()` (in `src/models/transaction.ts`) accept either an API response or a model object.

### Merging upstream

`pkg/models/transaction.go`, `pkg/services/transactions.go` and the transaction edit views are busy upstream. Merge or rebase upstream regularly and re-run the Go and frontend tests afterwards.
