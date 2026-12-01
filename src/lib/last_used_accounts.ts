import { TransactionType } from '@/core/transaction.ts';

import { isObject, isString } from './common.ts';

const lastUsedAccountsLocalStorageKey: string = 'ebk_user_last_used_accounts';

// Remembers, per device, the account the user last saved a new transaction with.
// source: transaction type -> source account id; destination: transfer destination account id.
interface LastUsedAccounts {
    source: Record<number, string>;
    destination: string;
}

export interface LastUsedAccountIds {
    sourceAccountId?: string;
    destinationAccountId?: string;
}

function isRememberedType(type: number): boolean {
    return type === TransactionType.Expense || type === TransactionType.Income || type === TransactionType.Transfer;
}

function readLastUsedAccounts(): LastUsedAccounts {
    const result: LastUsedAccounts = { source: {}, destination: '' };

    try {
        const data = localStorage.getItem(lastUsedAccountsLocalStorageKey);

        if (!data) {
            return result;
        }

        const parsed = JSON.parse(data) as unknown;

        if (!isObject(parsed)) {
            return result;
        }

        const source = (parsed as Record<string, unknown>)['source'];
        const destination = (parsed as Record<string, unknown>)['destination'];

        if (isObject(source)) {
            for (const [type, accountId] of Object.entries(source as Record<string, unknown>)) {
                if (isString(accountId) && accountId) {
                    result.source[parseInt(type)] = accountId;
                }
            }
        }

        if (isString(destination)) {
            result.destination = destination;
        }
    } catch {
        // ignore broken or unavailable storage
    }

    return result;
}

export function getLastUsedAccountIds(type: number): LastUsedAccountIds {
    if (!isRememberedType(type)) {
        return {};
    }

    const accounts = readLastUsedAccounts();

    return {
        sourceAccountId: accounts.source[type] || undefined,
        destinationAccountId: type === TransactionType.Transfer ? (accounts.destination || undefined) : undefined
    };
}

export function setLastUsedAccountIds(type: number, sourceAccountId: string, destinationAccountId?: string): void {
    if (!isRememberedType(type) || !sourceAccountId) {
        return;
    }

    try {
        const accounts = readLastUsedAccounts();
        accounts.source[type] = sourceAccountId;

        if (type === TransactionType.Transfer && destinationAccountId) {
            accounts.destination = destinationAccountId;
        }

        localStorage.setItem(lastUsedAccountsLocalStorageKey, JSON.stringify(accounts));
    } catch {
        // ignore unavailable storage
    }
}
