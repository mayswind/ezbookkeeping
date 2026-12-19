import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

import { useAccountsStore } from '@/stores/account.ts';
import { useTokensStore } from '@/stores/token.ts';
import { useTransactionsStore } from '@/stores/transaction.ts';
import { useUserStore } from '@/stores/user.ts';
import { AccountCategory } from '@/core/account.ts';
import { TransactionType } from '@/core/transaction.ts';
import { Account } from '@/models/account.ts';
import { Transaction } from '@/models/transaction.ts';
import { EMPTY_USER_BASIC_INFO, LAST_USED_ACCOUNT_ID } from '@/models/user.ts';
import { setTransactionModelByTransaction } from '@/lib/transaction.ts';
import services from '@/lib/services.ts';

vi.hoisted(() => {
    const data = new Map<string, string>();
    const storage = {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
        clear: () => data.clear()
    };

    Object.assign(globalThis, {
        window: { location: { pathname: '/', origin: 'http://localhost', href: 'http://localhost/' }, localStorage: storage, sessionStorage: storage },
        localStorage: storage,
        sessionStorage: storage
    });
});

function loadAccounts(): void {
    const cash = Account.createNewAccount(AccountCategory.Cash, 'ARS', 0);
    const card = Account.createNewAccount(AccountCategory.CreditCard, 'ARS', 0);
    cash.id = '1';
    card.id = '2';
    useAccountsStore().allAccounts = [cash, card];
}

function newExpense(accountId?: string): Transaction {
    const accounts = useAccountsStore();
    const transaction = Transaction.createNewTransaction(TransactionType.Expense, 1000, 'UTC', 0);
    setTransactionModelByTransaction(transaction, null, {}, {}, accounts.allVisiblePlainAccounts, {}, accounts.defaultAccountId, { accountId }, true);
    return transaction;
}

function save(transaction: Transaction, isEdit = false): Promise<Transaction> {
    return useTransactionsStore().saveTransaction({ transaction, defaultCurrency: 'ARS', isEdit, clientSessionId: '' });
}

describe('default transaction account', () => {
    beforeEach(() => {
        localStorage.clear();
        setActivePinia(createPinia());
        useUserStore().storeUserBasicInfo({ ...EMPTY_USER_BASIC_INFO, defaultAccountId: LAST_USED_ACCOUNT_ID, lastUsedAccountId: '2' });
        loadAccounts();
    });

    it('remembers cash and then credit card after each successful creation, including after a reload', async () => {
        const add = vi.spyOn(services, 'addTransaction');
        expect(newExpense().sourceAccountId).toBe('2');

        for (const id of ['1', '2']) {
            const transaction = newExpense(id);
            expect(transaction.sourceAccountId).toBe(id);
            add.mockResolvedValueOnce({ data: { success: true, result: transaction } } as never);
            await save(transaction);
            expect(newExpense().sourceAccountId).toBe(id);

            setActivePinia(createPinia());
            loadAccounts();
            expect(useUserStore().currentUserBasicInfo?.defaultAccountId).toBe(LAST_USED_ACCOUNT_ID);
            expect(useUserStore().currentUserBasicInfo?.lastUsedAccountId).toBe(id);
            expect(newExpense().sourceAccountId).toBe(id);
        }
    });

    it('does not remember canceled, failed or edited entries', async () => {
        const transaction = newExpense('1');
        expect(newExpense().sourceAccountId).toBe('2');
        vi.spyOn(services, 'addTransaction').mockResolvedValue({ data: { success: false, result: transaction } } as never);
        await expect(save(transaction)).rejects.toBeDefined();
        expect(newExpense().sourceAccountId).toBe('2');
        vi.spyOn(services, 'modifyTransaction').mockResolvedValue({ data: { success: true, result: transaction } } as never);
        await save(transaction, true);
        expect(newExpense().sourceAccountId).toBe('2');
    });

    it('keeps the saved account after editing, deleting and refreshing the session', async () => {
        useUserStore().storeUserBasicInfo({ ...EMPTY_USER_BASIC_INFO, defaultAccountId: LAST_USED_ACCOUNT_ID, lastUsedAccountId: '1' });
        const transaction = newExpense('2');
        transaction.id = '123';
        vi.spyOn(services, 'addTransaction').mockResolvedValue({ data: { success: true, result: transaction } } as never);
        await save(transaction);
        transaction.sourceAccountId = '1';
        vi.spyOn(services, 'modifyTransaction').mockResolvedValue({ data: { success: true, result: transaction } } as never);
        await save(transaction, true);
        expect(newExpense().sourceAccountId).toBe('2');

        vi.spyOn(services, 'deleteTransaction').mockResolvedValue({ data: { success: true, result: true } } as never);
        await useTransactionsStore().deleteTransaction({ transaction, defaultCurrency: 'ARS' });
        expect(newExpense().sourceAccountId).toBe('2');

        localStorage.clear();
        setActivePinia(createPinia());
        loadAccounts();
        expect(newExpense().sourceAccountId).toBe('1');
        const user = { ...EMPTY_USER_BASIC_INFO, defaultAccountId: LAST_USED_ACCOUNT_ID, lastUsedAccountId: '2' };
        vi.spyOn(services, 'refreshToken').mockResolvedValue({ data: { success: true, result: { user } } } as never);
        await useTokensStore().refreshTokenAndRevokeOldToken();
        expect(useUserStore().currentUserBasicInfo?.lastUsedAccountId).toBe('2');
        expect(newExpense().sourceAccountId).toBe('2');
    });

    it('keeps a fixed default even when saving a transaction on another account', async () => {
        useUserStore().storeUserBasicInfo({ ...EMPTY_USER_BASIC_INFO, defaultAccountId: '2' });
        const transaction = newExpense('1');
        vi.spyOn(services, 'addTransaction').mockResolvedValue({ data: { success: true, result: transaction } } as never);
        await save(transaction);
        expect(newExpense().sourceAccountId).toBe('2');
    });

    it('remembers the source of a transfer and respects an explicit account on the next entry', async () => {
        const transaction = newExpense('1');
        transaction.type = TransactionType.Transfer;
        transaction.destinationAccountId = '2';
        vi.spyOn(services, 'addTransaction').mockResolvedValue({ data: { success: true, result: transaction } } as never);
        await save(transaction);
        expect(newExpense().sourceAccountId).toBe('1');
        expect(newExpense('2').sourceAccountId).toBe('2');
    });

    it('uses the last row of a batch', async () => {
        const transactions = [newExpense('2'), newExpense('1')];
        vi.spyOn(services, 'addTransactionBatch').mockResolvedValue({ data: { success: true, result: transactions } } as never);
        await useTransactionsStore().batchCreateTransactions({ transactions });
        expect(newExpense().sourceAccountId).toBe('1');
    });

    it('falls back to the first visible account without creating a draft', () => {
        useAccountsStore().allAccounts[1]!.visible = false;
        expect(newExpense().sourceAccountId).toBe('1');
        expect(useTransactionsStore().isTransactionDraftModified(newExpense())).toBe(false);
        useAccountsStore().allAccounts = [];
        expect(newExpense().sourceAccountId).toBe('');
    });
});
