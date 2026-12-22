import { keys, keysIfValueEquals, values } from '@/core/base.ts';
import { NormalizedText } from '@/core/text.ts';
import { AccountType, AccountCategory } from '@/core/account.ts';

import { ACCOUNT_CURRENCY_NOT_SET_VALUE } from '@/consts/currency.ts';

import { type AccountBalance, type CategorizedAccount, Account } from '@/models/account.ts';

import { isDefined } from '@/lib/common.ts';
import { parseBigDecimal } from '@/lib/numeral.ts';

export function getCategorizedAccountsMap(allAccounts: Account[]): Record<number, CategorizedAccount> {
    const ret: Record<number, CategorizedAccount> = {};

    for (const account of allAccounts) {
        if (!ret[account.category]) {
            const categoryInfo = AccountCategory.valueOf(account.category);

            if (categoryInfo) {
                ret[account.category] = {
                    category: account.category,
                    name: categoryInfo.name,
                    icon: categoryInfo.defaultAccountIconId,
                    accounts: []
                };
            }
        }

        const categorizedAccount = ret[account.category];

        if (categorizedAccount) {
            const accountList = categorizedAccount.accounts;
            accountList.push(account);
        }
    }

    return ret;
}

export function getCategorizedAccounts(allAccounts: Account[], customAccountCategoryOrder: string): CategorizedAccount[] {
    const ret: CategorizedAccount[] = [];
    const allCategories = AccountCategory.values(customAccountCategoryOrder);
    const categorizedAccounts = getCategorizedAccountsMap(allAccounts);

    for (const category of allCategories) {
        if (!categorizedAccounts[category.type]) {
            continue;
        }

        const accountCategory = categorizedAccounts[category.type];

        if (accountCategory) {
            ret.push(accountCategory);
        }
    }

    return ret;
}

export function getAccountMapByName(allAccounts: Account[]): Record<string, Account> {
    const ret: Record<string, Account> = {};

    if (!allAccounts) {
        return ret;
    }

    for (const account of allAccounts) {
        if (account.type === AccountType.SingleAccount.type) {
            ret[account.name] = account;
        } else if (account.type === AccountType.MultiSubAccounts.type && account.subAccounts) {
            for (const subAccount of account.subAccounts) {
                ret[subAccount.name] = subAccount;
            }
        }
    }

    return ret;
}

export function filterCategorizedAccounts(categorizedAccountsMap: Record<number, CategorizedAccount>, customAccountCategoryOrder: string, allowAccountName?: string, showHidden?: boolean): CategorizedAccount[] {
    const ret: CategorizedAccount[] = [];
    const allCategories = AccountCategory.values(customAccountCategoryOrder);
    const normalizedFilterContent = allowAccountName ? NormalizedText.normalizeForSearch(allowAccountName) : '';

    for (const accountCategory of allCategories) {
        const categorizedAccount = categorizedAccountsMap[accountCategory.type];

        if (!categorizedAccount || !categorizedAccount.accounts || categorizedAccount.accounts.length < 1) {
            continue;
        }

        const allFilteredAccounts: Account[] = [];

        for (const account of categorizedAccount.accounts) {
            if (!showHidden && account.hidden) {
                continue;
            }

            const accountMatchesName = !normalizedFilterContent || NormalizedText.normalizeForSearch(account.name).includes(normalizedFilterContent);
            const filteredSubAccounts: Account[] = [];

            if (account.subAccounts) {
                for (const subAccount of account.subAccounts) {
                    if (!showHidden && subAccount.hidden) {
                        continue;
                    }

                    if (!accountMatchesName && normalizedFilterContent && !NormalizedText.normalizeForSearch(subAccount.name).includes(normalizedFilterContent)) {
                        continue;
                    }

                    const filteredSubAccount = subAccount.clone();
                    filteredSubAccounts.push(filteredSubAccount);
                }
            }

            if (!accountMatchesName && filteredSubAccounts.length < 1) {
                continue;
            }

            const filteredAccount = account.cloneSelf();

            if (filteredAccount.type === AccountType.MultiSubAccounts.type) {
                filteredAccount.subAccounts = filteredSubAccounts;
            }

            allFilteredAccounts.push(filteredAccount);
        }

        if (allFilteredAccounts.length > 0) {
            ret.push({
                category: categorizedAccount.category,
                name: categorizedAccount.name,
                icon: categorizedAccount.icon,
                accounts: allFilteredAccounts
            });
        }
    }

    return ret;
}

export function getAllFilteredAccountsBalance(categorizedAccounts: Record<number, CategorizedAccount>, customAccountCategoryOrder: string, accountFilter: (account: Account) => boolean): AccountBalance[] {
    const allAccountCategories = AccountCategory.values(customAccountCategoryOrder);
    const ret: AccountBalance[] = [];

    for (const accountCategory of allAccountCategories) {
        const categorizedAccount = categorizedAccounts[accountCategory.type];

        if (!categorizedAccount || !categorizedAccount.accounts) {
            continue;
        }

        for (const account of categorizedAccount.accounts) {
            if (account.hidden || !accountFilter(account)) {
                continue;
            }

            const creditCardLimit = account.category === AccountCategory.CreditCard.type && account.numericCreditCardLimit && account.numericCreditCardLimit > 0 ? {
                amount: parseBigDecimal(account.creditCardLimit),
                currency: account.currency,
                shareByCount: 0
            } : undefined;

            if (account.type === AccountType.SingleAccount.type) {
                if (isDefined(creditCardLimit)) {
                    creditCardLimit.shareByCount = 1;
                }

                ret.push({
                    balance: parseBigDecimal(account.balance),
                    category: account.category,
                    creditCardLimit: creditCardLimit,
                    isAsset: !!account.isAsset,
                    isLiability: !!account.isLiability,
                    currency: account.currency
                });
            } else if (account.type === AccountType.MultiSubAccounts.type && account.subAccounts) {
                for (const subAccount of account.subAccounts) {
                    if (subAccount.hidden || !accountFilter(subAccount)) {
                        continue;
                    }

                    if (isDefined(creditCardLimit)) {
                        creditCardLimit.shareByCount++;
                    }

                    ret.push({
                        balance: parseBigDecimal(subAccount.balance),
                        category: account.category,
                        creditCardLimit: creditCardLimit,
                        isAsset: !!subAccount.isAsset,
                        isLiability: !!subAccount.isLiability,
                        currency: subAccount.currency
                    });
                }
            }
        }
    }

    return ret;
}

export function getFinalAccountIdsByFilteredAccountIds(allAccountsMap: Record<string, Account>, filteredAccountIds: Record<string, boolean>): string {
    let finalAccountIds = '';

    if (!allAccountsMap) {
        return finalAccountIds;
    }

    for (const account of values(allAccountsMap)) {
        if (filteredAccountIds && !isAccountOrSubAccountsAllChecked(account, filteredAccountIds)) {
            continue;
        }

        if (finalAccountIds.length > 0) {
            finalAccountIds += ',';
        }

        finalAccountIds += account.id;
    }

    return finalAccountIds;
}

export function getUnifiedSelectedAccountsCurrencyOrDefaultCurrency(allAccountsMap: Record<string, Account>, selectedAccountIds: Record<string, boolean>, defaultCurrency: string): string {
    if (!selectedAccountIds) {
        return defaultCurrency;
    }

    let accountCurrency = '';

    for (const accountId of keysIfValueEquals(selectedAccountIds, true)) {
        const account = allAccountsMap[accountId];

        if (!account) {
            continue;
        }

        if (account.currency === ACCOUNT_CURRENCY_NOT_SET_VALUE) {
            continue;
        }

        if (accountCurrency === '') {
            accountCurrency = account.currency;
        } else if (accountCurrency !== account.currency) {
            return defaultCurrency;
        }
    }

    if (accountCurrency) {
        return accountCurrency;
    }

    return defaultCurrency;
}

export function getIncludedAccountsDisplayContent(excludeAccountIds: Record<string, boolean>, allAccounts: Account[], allAccountsMap: Record<string, Account>): string {
    if (!allAccounts || !allAccounts.length || !allAccountsMap) {
        return '';
    }

    let hasExcludeAccount = false;

    for (const accountId of keysIfValueEquals(excludeAccountIds, true)) {
        if (allAccountsMap[accountId]) {
            hasExcludeAccount = true;
            break;
        }
    }

    if (!hasExcludeAccount) {
        return 'All';
    }

    let allAccountExcluded = true;

    for (const account of allAccounts) {
        if (!excludeAccountIds[account.id]) {
            allAccountExcluded = false;
            break;
        }
    }

    if (allAccountExcluded) {
        return 'None';
    }

    return 'Partial';
}

export function isAccountSuitableForTransaction(accountId: string, allAccountsMap: Record<string, Account>): boolean {
    const account = allAccountsMap[accountId];

    if (!account || account.hidden || account.type !== AccountType.SingleAccount.type) {
        return false;
    }

    if (account.parentId && allAccountsMap[account.parentId] && allAccountsMap[account.parentId]?.hidden) {
        return false;
    }

    return true;
}

export function selectAccountOrSubAccounts(filterAccountIds: Record<string, boolean>, account: Account, value: boolean): void {
    if (account.type === AccountType.SingleAccount.type) {
        filterAccountIds[account.id] = value;
    } else if (account.type === AccountType.MultiSubAccounts.type) {
        if (!account.subAccounts || !account.subAccounts.length) {
            return;
        }

        for (const subAccount of account.subAccounts) {
            filterAccountIds[subAccount.id] = value;
        }
    }
}

export function selectAll(excludeAccountIds: Record<string, boolean>, allAccountsMap: Record<string, Account>): void {
    for (const accountId of keys(excludeAccountIds)) {
        const account = allAccountsMap[accountId];

        if (account && account.type === AccountType.SingleAccount.type) {
            excludeAccountIds[account.id] = false;
        }
    }
}

export function selectNone(excludeAccountIds: Record<string, boolean>, allAccountsMap: Record<string, Account>): void {
    for (const accountId of keys(excludeAccountIds)) {
        const account = allAccountsMap[accountId];

        if (account && account.type === AccountType.SingleAccount.type) {
            excludeAccountIds[account.id] = true;
        }
    }
}

export function selectInvert(excludeAccountIds: Record<string, boolean>, allAccountsMap: Record<string, Account>): void {
    for (const accountId of keys(excludeAccountIds)) {
        const account = allAccountsMap[accountId];

        if (account && account.type === AccountType.SingleAccount.type) {
            excludeAccountIds[account.id] = !excludeAccountIds[account.id];
        }
    }
}

export function isAccountOrSubAccountsAllChecked(account: Account, excludeAccountIds: Record<string, boolean>): boolean {
    if (!account.subAccounts) {
        return !excludeAccountIds[account.id];
    }

    for (const subAccount of account.subAccounts) {
        if (excludeAccountIds[subAccount.id]) {
            return false;
        }
    }

    return true;
}

export function isAccountOrSubAccountsHasButNotAllChecked(account: Account, excludeAccountIds: Record<string, boolean>): boolean {
    if (!account.subAccounts) {
        return false;
    }

    let checkedCount = 0;

    for (const subAccount of account.subAccounts) {
        if (!excludeAccountIds[subAccount.id]) {
            checkedCount++;
        }
    }

    return checkedCount > 0 && checkedCount < account.subAccounts.length;
}

export function isAllAccountsChecked(allAccounts: Account[], includeAccountIds: Record<string, boolean>): boolean {
    if (!allAccounts || !allAccounts.length) {
        return true;
    }

    for (const account of allAccounts) {
        if (account.type === AccountType.SingleAccount.type) {
            if (!includeAccountIds[account.id]) {
                return false;
            }
        } else if (account.type === AccountType.MultiSubAccounts.type && account.subAccounts) {
            for (const subAccount of account.subAccounts) {
                if (!includeAccountIds[subAccount.id]) {
                    return false;
                }
            }
        }
    }

    return true;
}
