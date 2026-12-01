import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TransactionType } from '@/core/transaction.ts';
import { getLastUsedAccountIds, setLastUsedAccountIds } from '@/lib/last_used_accounts.ts';

const STORAGE_KEY = 'ebk_user_last_used_accounts';

function stubLocalStorage(): Map<string, string> {
    const store = new Map<string, string>();

    vi.stubGlobal('localStorage', {
        getItem: (key: string) => store.has(key) ? store.get(key)! : null,
        setItem: (key: string, value: string) => { store.set(key, value); },
        removeItem: (key: string) => { store.delete(key); }
    });

    return store;
}

describe('last used accounts', () => {
    let store: Map<string, string>;

    beforeEach(() => {
        store = stubLocalStorage();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('returns nothing before anything is saved', () => {
        expect(getLastUsedAccountIds(TransactionType.Expense)).toEqual({ sourceAccountId: undefined, destinationAccountId: undefined });
    });

    it('remembers the source account separately for each transaction type', () => {
        setLastUsedAccountIds(TransactionType.Expense, '100');
        setLastUsedAccountIds(TransactionType.Income, '200');

        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBe('100');
        expect(getLastUsedAccountIds(TransactionType.Income).sourceAccountId).toBe('200');
        expect(getLastUsedAccountIds(TransactionType.Transfer).sourceAccountId).toBeUndefined();
    });

    it('remembers the destination account for transfers only', () => {
        setLastUsedAccountIds(TransactionType.Transfer, '100', '300');
        setLastUsedAccountIds(TransactionType.Expense, '100', '300');

        expect(getLastUsedAccountIds(TransactionType.Transfer)).toEqual({ sourceAccountId: '100', destinationAccountId: '300' });
        expect(getLastUsedAccountIds(TransactionType.Expense).destinationAccountId).toBeUndefined();
    });

    it('overwrites the previous account with the latest one', () => {
        setLastUsedAccountIds(TransactionType.Expense, '100');
        setLastUsedAccountIds(TransactionType.Expense, '101');

        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBe('101');
    });

    it('ignores modify balance transactions and empty account ids', () => {
        setLastUsedAccountIds(TransactionType.ModifyBalance, '100');
        setLastUsedAccountIds(TransactionType.Expense, '');

        expect(store.has(STORAGE_KEY)).toBe(false);
        expect(getLastUsedAccountIds(TransactionType.ModifyBalance)).toEqual({});
    });

    it('survives corrupted stored data', () => {
        store.set(STORAGE_KEY, '{not json');
        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBeUndefined();

        store.set(STORAGE_KEY, JSON.stringify({ source: { '3': 42, '2': '' }, destination: 7 }));
        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBeUndefined();
        expect(getLastUsedAccountIds(TransactionType.Transfer).destinationAccountId).toBeUndefined();

        setLastUsedAccountIds(TransactionType.Expense, '100');
        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBe('100');
    });

    it('does not throw when storage is unavailable', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => { throw new Error('blocked'); },
            setItem: () => { throw new Error('blocked'); },
            removeItem: () => { throw new Error('blocked'); }
        });

        expect(() => setLastUsedAccountIds(TransactionType.Expense, '100')).not.toThrow();
        expect(getLastUsedAccountIds(TransactionType.Expense).sourceAccountId).toBeUndefined();
    });
});
