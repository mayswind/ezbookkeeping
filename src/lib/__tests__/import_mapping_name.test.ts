import { describe, expect, it } from 'vitest';

import { ImportTransactionColumnType } from '@/core/import_transaction.ts';
import { KNOWN_COLUMN_NAME_MAPPING } from '@/consts/import_mapping.ts';

describe('import column type Name', () => {
    it('uses type 15, matching the backend TRANSACTION_DATA_TABLE_NAME column', () => {
        expect(ImportTransactionColumnType.Name.type).toBe(15);
        expect(ImportTransactionColumnType.Name.name).toBe('Transaction Name');
    });

    it('has a unique type number among all column types', () => {
        const types = ImportTransactionColumnType.values().map(c => c.type);
        expect(new Set(types).size).toBe(types.length);
    });

    it('auto-detects "Name" and "Transaction Name" headers', () => {
        expect(KNOWN_COLUMN_NAME_MAPPING['name']).toBe(ImportTransactionColumnType.Name);
        expect(KNOWN_COLUMN_NAME_MAPPING['transactionname']).toBe(ImportTransactionColumnType.Name);
    });

    it('does not change how existing headers are detected', () => {
        expect(KNOWN_COLUMN_NAME_MAPPING['description']).toBe(ImportTransactionColumnType.Description);
        expect(KNOWN_COLUMN_NAME_MAPPING['comment']).toBe(ImportTransactionColumnType.Description);
        expect(KNOWN_COLUMN_NAME_MAPPING['account']).toBe(ImportTransactionColumnType.AccountName);
    });
});
