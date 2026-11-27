# Fork notes

Changes this fork makes on top of upstream ezBookkeeping. Kept in its own file so the upstream README stays untouched (fewer merge conflicts).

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
