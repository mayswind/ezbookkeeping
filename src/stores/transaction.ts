import { ref, computed } from 'vue';
import { defineStore } from 'pinia';

import { useSettingsStore } from './setting.ts';
import { useUserStore } from './user.ts';
import { useAccountsStore } from './account.ts';
import { useTransactionCategoriesStore } from './transactionCategory.ts';
import { useOverviewStore } from './overview.ts';
import { useStatisticsStore } from './statistics.ts';
import { useExplorersStore } from '@/stores/explorer.ts';
import { useExchangeRatesStore } from './exchangeRates.ts';

import { type BeforeResolveFunction, itemAndIndex, entries, keys } from '@/core/base.ts';
import { type BigDecimal } from '@/core/numeral.ts';
import { type TextualYearMonth, DateRange } from '@/core/datetime.ts';
import { KeywordMatchMode } from '@/core/text.ts';
import { CategoryType } from '@/core/category.ts';
import { TransactionType, TransactionTagFilterType } from '@/core/transaction.ts';
import type { ImportFileTypeSupportedAdditionalOptions } from '@/core/import_transaction.ts';

import { TRANSACTION_MIN_AMOUNT, TRANSACTION_MAX_AMOUNT } from '@/consts/transaction.ts';
import { KnownErrorCode } from '@/consts/api.ts';

import {
    type TransactionDraft,
    type TransactionCreateRequest,
    type TransactionImportResponse,
    type TransactionInfoResponse,
    type TransactionPageWrapper,
    type TransactionReconciliationStatementResponse,
    Transaction,
    TransactionTagFilter,
    EMPTY_TRANSACTION_RESULT
} from '@/models/transaction.ts';
import type {
    TransactionPictureInfoBasicResponse
} from '@/models/transaction_picture_info.ts';
import {
    type ImportTransactionResponsePageWrapper,
    ImportTransaction
} from '@/models/imported_transaction.ts';
import {
    type ExportTransactionDataRequest
} from '@/models/data_management.ts';
import type {
    RecognizedTransactionResponse
} from '@/models/large_language_model.ts';

import {
    getUserTransactionDraft,
    updateUserTransactionDraft,
    clearUserTransactionDraft
} from '@/lib/userstate.ts';
import {
    isDefined,
    isNumber,
    isString,
    isArray1SubsetOfArray2,
    getObjectOwnFieldCount,
    splitItemsToMap,
    countSplitItems
} from '@/lib/common.ts';
import { parseDateTimeFromUnixTimeWithTimezoneOffset } from '@/lib/datetime.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal, getAmountWithDecimalNumberCount } from '@/lib/numeral.ts';
import { getCurrencyFraction } from '@/lib/currency.ts';
import { getFirstVisibleCategoryId } from '@/lib/category.ts';
import { clearTransactionPictureCache, deleteTransactionPictureCacheEntries } from '@/lib/cache.ts';
import { isTransactionsEquals } from '@/lib/transaction.ts';
import services, { type ApiResponsePromise } from '@/lib/services.ts';
import logger from '@/lib/logger.ts';

export interface TransactionListPartialFilter {
    dateType?: number;
    maxTime?: number;
    minTime?: number;
    type?: number;
    categoryIds?: string;
    accountIds?: string;
    tagFilter?: string;
    amountFilter?: string;
    keyword?: string;
    matchMode?: number;
}

export interface TransactionListFilter extends TransactionListPartialFilter {
    dateType: number;
    maxTime: number;
    minTime: number;
    type: number;
    categoryIds: string;
    accountIds: string;
    tagFilter: string;
    amountFilter: string;
    keyword: string;
    matchMode: number;
}

export interface TransactionTotalAmount {
    transactionCount: number;
    expense: BigDecimal;
    incompleteExpense: boolean;
    income: BigDecimal;
    incompleteIncome: boolean;
}

export interface TransactionDailyTotalAmounts {
    inflowOutflowDailyTotalAmounts: Record<string, TransactionTotalAmount>;
    incomeExpenseDailyTotalAmounts: Record<string, TransactionTotalAmount>;
}

export interface TransactionMonthList {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly yearDashMonth: TextualYearMonth;
    opened: boolean;
    readonly items: Transaction[];
    readonly inflowOutflowTotalAmount: TransactionTotalAmount;
    readonly inflowOutflowDailyTotalAmounts: Record<string, TransactionTotalAmount>;
    readonly incomeExpenseTotalAmount: TransactionTotalAmount;
    readonly incomeExpenseDailyTotalAmounts: Record<string, TransactionTotalAmount>;
}

export interface TransactionListResult {
    readonly isUpToDate: boolean;
    readonly result: TransactionPageWrapper;
}

export const useTransactionsStore = defineStore('transactions', () => {
    const settingsStore = useSettingsStore();
    const userStore = useUserStore();
    const accountsStore = useAccountsStore();
    const transactionCategoriesStore = useTransactionCategoriesStore();
    const overviewStore = useOverviewStore();
    const statisticsStore = useStatisticsStore();
    const explorersStore = useExplorersStore();
    const exchangeRatesStore = useExchangeRatesStore();

    const transactionDraft = ref<TransactionDraft | null>(getUserTransactionDraft());

    const transactionsFilter = ref<TransactionListFilter>({
        dateType: DateRange.All.type,
        maxTime: 0,
        minTime: 0,
        type: 0,
        categoryIds: '',
        accountIds: '',
        tagFilter: '',
        amountFilter: '',
        keyword: '',
        matchMode: KeywordMatchMode.Default.type
    });

    const transactions = ref<TransactionMonthList[]>([]);
    const transactionsNextTimeId = ref<number>(0);
    const transactionListStateInvalid = ref<boolean>(true);
    const transactionReconciliationStatementStateInvalid = ref<boolean>(true);

    const allFilterCategoryIds = computed<Record<string, boolean>>(() => splitItemsToMap(transactionsFilter.value.categoryIds, ','));
    const allFilterAccountIds = computed<Record<string, boolean>>(() => splitItemsToMap(transactionsFilter.value.accountIds, ','));
    const allFilterTagIds = computed<Record<string, boolean>>(() => {
        const tagFilters: TransactionTagFilter[] = TransactionTagFilter.parse(transactionsFilter.value.tagFilter);
        const allTagIdsMap: Record<string, boolean> = {};

        for (const tagFilter of tagFilters) {
            let state: boolean = true;

            if (tagFilter.type === TransactionTagFilterType.HasAny || tagFilter.type === TransactionTagFilterType.HasAll) {
                state = true;
            } else if (tagFilter.type === TransactionTagFilterType.NotHasAny || tagFilter.type === TransactionTagFilterType.NotHasAll) {
                state = false;
            } else {
                continue;
            }

            for (const tagId of tagFilter.tagIds) {
                allTagIdsMap[tagId] = state;
            }
        }

        return allTagIdsMap;
    });

    const allFilterCategoryIdsCount = computed<number>(() => countSplitItems(transactionsFilter.value.categoryIds, ','));
    const allFilterAccountIdsCount = computed<number>(() => countSplitItems(transactionsFilter.value.accountIds, ','));
    const allFilterTagIdsCount = computed<number>(() => getObjectOwnFieldCount(allFilterTagIds.value));

    const noTransaction = computed<boolean>(() => {
        for (const transactionMonthList of transactions.value) {
            for (const transaction of transactionMonthList.items) {
                if (transaction) {
                    return false;
                }
            }
        }

        return true;
    });

    const hasMoreTransaction = computed<boolean>(() => {
        return transactionsNextTimeId.value > 0;
    });

    function getTransactionListForComparison(): Transaction[] {
        return transactions.value.flatMap(transactionMonth => transactionMonth.items).sort((transaction1, transaction2) => {
            if (transaction1.time !== transaction2.time) {
                return transaction2.time - transaction1.time;
            }

            if (transaction1.id.length !== transaction2.id.length) {
                return transaction2.id.length - transaction1.id.length;
            }

            return transaction1.id === transaction2.id ? 0 : transaction1.id < transaction2.id ? 1 : -1;
        });
    }

    function loadTransactionList({ transactionPageWrapper, reload, autoExpand, defaultCurrency, nextTimeSequenceId }: { transactionPageWrapper: TransactionPageWrapper, reload: boolean, autoExpand: boolean, defaultCurrency: string, nextTimeSequenceId?: number }): void {
        if (reload) {
            transactions.value = [];
        }

        if (transactionPageWrapper.items && transactionPageWrapper.items.length) {
            let currentMonthListIndex = -1;
            let currentMonthList: TransactionMonthList | null = null;

            for (const [item, index] of itemAndIndex(transactionPageWrapper.items)) {
                fillTransactionObject(item);

                const transactionTime = parseDateTimeFromUnixTimeWithTimezoneOffset(item.time, item.utcOffset);
                const transactionYear = transactionTime.getGregorianCalendarYear();
                const transactionMonth = transactionTime.getGregorianCalendarMonth();
                const transactionYearDashMonth = transactionTime.getGregorianCalendarYearDashMonth();

                if (index === 0 && transactions.value.length > 0) {
                    const lastMonthList = transactions.value[transactions.value.length - 1] as TransactionMonthList;

                    if (lastMonthList.inflowOutflowTotalAmount.incompleteExpense || lastMonthList.inflowOutflowTotalAmount.incompleteIncome
                        || lastMonthList.incomeExpenseTotalAmount.incompleteExpense || lastMonthList.incomeExpenseTotalAmount.incompleteIncome) {
                        // calculate the total amount of last month which has incomplete total amount before starting to process a new request
                        calculateMonthTotalAmount(lastMonthList, defaultCurrency, transactionsFilter.value.accountIds, false);
                    }
                }

                if (currentMonthList && currentMonthList.year === transactionYear && currentMonthList.month === transactionMonth) {
                    currentMonthList.items.push(Object.freeze(item));

                    if (index === transactionPageWrapper.items.length - 1) {
                        // calculate the total amount of current month when processing the last transaction item of this request
                        calculateMonthTotalAmount(currentMonthList, defaultCurrency, transactionsFilter.value.accountIds, true);
                    }
                    continue;
                }

                for (let j = currentMonthListIndex + 1; j < transactions.value.length; j++) {
                    if (transactions.value[j]!.year === transactionYear && transactions.value[j]!.month === transactionMonth) {
                        currentMonthListIndex = j;
                        currentMonthList = transactions.value[j] as TransactionMonthList;
                        break;
                    }
                }

                if (!currentMonthList || currentMonthList.year !== transactionYear || currentMonthList.month !== transactionMonth) {
                    // calculate the total amount of current month when processing the first transaction item of the next month
                    calculateMonthTotalAmount(currentMonthList, defaultCurrency, transactionsFilter.value.accountIds, false);

                    const monthList: TransactionMonthList = {
                        year: transactionYear,
                        month: transactionMonth,
                        yearDashMonth: transactionYearDashMonth,
                        opened: autoExpand,
                        items: [],
                        inflowOutflowTotalAmount: {
                            transactionCount: 0,
                            expense: BIG_DECIMAL_ZERO,
                            incompleteExpense: true,
                            income: BIG_DECIMAL_ZERO,
                            incompleteIncome: true
                        },
                        inflowOutflowDailyTotalAmounts: {},
                        incomeExpenseTotalAmount: {
                            transactionCount: 0,
                            expense: BIG_DECIMAL_ZERO,
                            incompleteExpense: true,
                            income: BIG_DECIMAL_ZERO,
                            incompleteIncome: true
                        },
                        incomeExpenseDailyTotalAmounts: {}
                    };

                    transactions.value.push(monthList);

                    currentMonthListIndex = transactions.value.length - 1;
                    currentMonthList = transactions.value[transactions.value.length - 1] as TransactionMonthList;
                }

                currentMonthList.items.push(Object.freeze(item));
                // init the total amount struct of current month when processing the first transaction item of current month
                calculateMonthTotalAmount(currentMonthList, defaultCurrency, transactionsFilter.value.accountIds, true);
            }
        }

        if (nextTimeSequenceId) {
            transactionsNextTimeId.value = nextTimeSequenceId;
        } else {
            calculateMonthTotalAmount(transactions.value[transactions.value.length - 1] as TransactionMonthList, defaultCurrency, transactionsFilter.value.accountIds, false);
            transactionsNextTimeId.value = -1;
        }
    }

    function updateTransactionInTransactionList({ currentTransaction, defaultCurrency }: { currentTransaction: Transaction, defaultCurrency: string }): void {
        const transactionTime = parseDateTimeFromUnixTimeWithTimezoneOffset(currentTransaction.time, currentTransaction.utcOffset);
        const transactionYear = transactionTime.getGregorianCalendarYear();
        const transactionMonth = transactionTime.getGregorianCalendarMonth();

        for (const [transactionMonthList, monthIndex] of itemAndIndex(transactions.value)) {
            if (!transactionMonthList.items) {
                continue;
            }

            for (const [transaction, transactionIndex] of itemAndIndex(transactionMonthList.items)) {
                if (transaction.id === currentTransaction.id) {
                    fillTransactionObject(currentTransaction);

                    if (transactionYear !== transactionMonthList.year ||
                        transactionMonth !== transactionMonthList.month ||
                        currentTransaction.gregorianCalendarDayOfMonth !== transaction.gregorianCalendarDayOfMonth) {
                        transactionListStateInvalid.value = true;
                        return;
                    }

                    if ((transactionsFilter.value.categoryIds && !allFilterCategoryIds.value[currentTransaction.categoryId]) ||
                        (transactionsFilter.value.accountIds && !allFilterAccountIds.value[currentTransaction.sourceAccountId] && !allFilterAccountIds.value[currentTransaction.destinationAccountId] &&
                            (!currentTransaction.sourceAccount || !allFilterAccountIds.value[currentTransaction.sourceAccount.parentId]) &&
                            (!currentTransaction.destinationAccount || !allFilterAccountIds.value[currentTransaction.destinationAccount.parentId])
                        )
                    ) {
                        transactionMonthList.items.splice(transactionIndex, 1);
                    } else {
                        transactionMonthList.items.splice(transactionIndex, 1, currentTransaction);
                    }

                    if (transactionMonthList.items.length < 1) {
                        transactions.value.splice(monthIndex, 1);
                    } else {
                        calculateMonthTotalAmount(transactionMonthList, defaultCurrency, transactionsFilter.value.accountIds, monthIndex >= transactions.value.length - 1 && transactionsNextTimeId.value > 0);
                    }

                    return;
                }
            }
        }
    }

    function removeTransactionFromTransactionList({ currentTransaction, defaultCurrency }: { currentTransaction: TransactionInfoResponse, defaultCurrency: string }): void {
        for (const [transactionMonthList, monthIndex] of itemAndIndex(transactions.value)) {
            if (!transactionMonthList.items ||
                transactionMonthList.items[0]!.time < currentTransaction.time ||
                transactionMonthList.items[transactionMonthList.items.length - 1]!.time > currentTransaction.time) {
                continue;
            }

            for (const [transaction, transactionIndex] of itemAndIndex(transactionMonthList.items)) {
                if (transaction.id === currentTransaction.id) {
                    transactionMonthList.items.splice(transactionIndex, 1);
                }
            }

            if (transactionMonthList.items.length < 1) {
                transactions.value.splice(monthIndex, 1);
            } else {
                calculateMonthTotalAmount(transactionMonthList, defaultCurrency, transactionsFilter.value.accountIds, monthIndex >= transactions.value.length - 1 && transactionsNextTimeId.value > 0);
            }
        }
    }

    function calculateMonthTotalAmount(transactionMonthList: TransactionMonthList | null, defaultCurrency: string, accountIds: string, incomplete: boolean): void {
        if (!transactionMonthList) {
            return;
        }

        const inflowOutflowDailyTotalAmounts: Record<string, TransactionTotalAmount> = {};
        const incomeExpenseDailyTotalAmounts: Record<string, TransactionTotalAmount> = {};
        let totalOutflow: BigDecimal = BIG_DECIMAL_ZERO;
        let totalInflow: BigDecimal = BIG_DECIMAL_ZERO;
        let totalExpense: BigDecimal = BIG_DECIMAL_ZERO;
        let totalIncome: BigDecimal = BIG_DECIMAL_ZERO;
        let hasUnCalculatedTotalOutflow = false;
        let hasUnCalculatedTotalInflow = false;
        let hasUnCalculatedTotalExpense = false;
        let hasUnCalculatedTotalIncome = false;

        const allAccountIdsMap: Record<string, boolean> = {};
        let totalAccountIdsCount = 0;

        if (accountIds && accountIds !== '0') {
            const allAccountIdsArray = accountIds.split(',');

            for (const accountId of allAccountIdsArray) {
                if (accountId) {
                    allAccountIdsMap[accountId] = true;
                    totalAccountIdsCount++;
                }
            }
        }

        for (const transaction of transactionMonthList.items) {
            const transactionDay = isNumber(transaction.gregorianCalendarDayOfMonth) ? transaction.gregorianCalendarDayOfMonth.toString() : '0';
            let inflowOutflowDailyTotalAmount = inflowOutflowDailyTotalAmounts[transactionDay];
            let incomeExpenseDailyTotalAmount = incomeExpenseDailyTotalAmounts[transactionDay];

            if (!inflowOutflowDailyTotalAmount) {
                inflowOutflowDailyTotalAmount = {
                    transactionCount: 0,
                    expense: BIG_DECIMAL_ZERO,
                    incompleteExpense: false,
                    income: BIG_DECIMAL_ZERO,
                    incompleteIncome: false
                };
                inflowOutflowDailyTotalAmounts[transactionDay] = inflowOutflowDailyTotalAmount;
            }

            if (!incomeExpenseDailyTotalAmount) {
                incomeExpenseDailyTotalAmount = {
                    transactionCount: 0,
                    expense: BIG_DECIMAL_ZERO,
                    incompleteExpense: false,
                    income: BIG_DECIMAL_ZERO,
                    incompleteIncome: false
                };
                incomeExpenseDailyTotalAmounts[transactionDay] = incomeExpenseDailyTotalAmount;
            }

            let amount: BigDecimal = parseBigDecimal(transaction.sourceAmount);
            let account = transaction.sourceAccount;

            if (totalAccountIdsCount > 0 && transaction.destinationAccount
                && (!allAccountIdsMap[transaction.sourceAccount?.id || ''] && !allAccountIdsMap[transaction.sourceAccount?.parentId || ''])
                && (allAccountIdsMap[transaction.destinationAccount.id] || allAccountIdsMap[transaction.destinationAccount.parentId])) {
                amount = parseBigDecimal(transaction.destinationAmount);
                account = transaction.destinationAccount;
            }

            if (!account) {
                continue;
            }

            inflowOutflowDailyTotalAmount.transactionCount++;
            incomeExpenseDailyTotalAmount.transactionCount++;

            if (account.currency !== defaultCurrency) {
                const balance = exchangeRatesStore.getExchangedAmount(amount, account.currency, defaultCurrency);

                if (!balance) {
                    if (transaction.type === TransactionType.Expense) {
                        hasUnCalculatedTotalOutflow = true;
                        hasUnCalculatedTotalExpense = true;
                        inflowOutflowDailyTotalAmount.incompleteExpense = true;
                        incomeExpenseDailyTotalAmount.incompleteExpense = true;
                    } else if (transaction.type === TransactionType.Income) {
                        hasUnCalculatedTotalInflow = true;
                        hasUnCalculatedTotalIncome = true;
                        inflowOutflowDailyTotalAmount.incompleteIncome = true;
                        incomeExpenseDailyTotalAmount.incompleteIncome = true;
                    } else if (transaction.type === TransactionType.Transfer) {
                        if (allAccountIdsMap[transaction.sourceAccountId] && allAccountIdsMap[transaction.destinationAccountId]) {
                            // Do Nothing
                        } else if (transaction.sourceAccount && transaction.destinationAccount && allAccountIdsMap[transaction.sourceAccount.parentId] && allAccountIdsMap[transaction.destinationAccount.parentId]) {
                            // Do Nothing
                        } else if (transaction.sourceAccount && allAccountIdsMap[transaction.sourceAccount.parentId] && allAccountIdsMap[transaction.destinationAccountId]) {
                            // Do Nothing
                        } else if (transaction.destinationAccount && allAccountIdsMap[transaction.sourceAccountId] && allAccountIdsMap[transaction.destinationAccount.parentId]) {
                            // Do Nothing
                        } else if (allAccountIdsMap[transaction.sourceAccountId] || (transaction.sourceAccount && allAccountIdsMap[transaction.sourceAccount.parentId])) {
                            hasUnCalculatedTotalOutflow = true;
                            inflowOutflowDailyTotalAmount.incompleteExpense = true;
                        } else if (allAccountIdsMap[transaction.destinationAccountId] || (transaction.destinationAccount && allAccountIdsMap[transaction.destinationAccount.parentId])) {
                            hasUnCalculatedTotalInflow = true;
                            inflowOutflowDailyTotalAmount.incompleteIncome = true;
                        }
                    }

                    continue;
                }

                amount = balance;
            }

            if (transaction.type === TransactionType.Expense) {
                totalOutflow = totalOutflow.add(amount);
                totalExpense = totalExpense.add(amount);
                inflowOutflowDailyTotalAmount.expense = inflowOutflowDailyTotalAmount.expense.add(amount);
                incomeExpenseDailyTotalAmount.expense = incomeExpenseDailyTotalAmount.expense.add(amount);
            } else if (transaction.type === TransactionType.Income) {
                totalInflow = totalInflow.add(amount);
                totalIncome = totalIncome.add(amount);
                inflowOutflowDailyTotalAmount.income = inflowOutflowDailyTotalAmount.income.add(amount);
                incomeExpenseDailyTotalAmount.income = incomeExpenseDailyTotalAmount.income.add(amount);
            } else if (transaction.type === TransactionType.Transfer && totalAccountIdsCount > 0) {
                if (allAccountIdsMap[transaction.sourceAccountId] && allAccountIdsMap[transaction.destinationAccountId]) {
                    // Do Nothing
                } else if (transaction.sourceAccount && transaction.destinationAccount && allAccountIdsMap[transaction.sourceAccount.parentId] && allAccountIdsMap[transaction.destinationAccount.parentId]) {
                    // Do Nothing
                } else if (transaction.sourceAccount && allAccountIdsMap[transaction.sourceAccount.parentId] && allAccountIdsMap[transaction.destinationAccountId]) {
                    // Do Nothing
                } else if (transaction.destinationAccount && allAccountIdsMap[transaction.sourceAccountId] && allAccountIdsMap[transaction.destinationAccount.parentId]) {
                    // Do Nothing
                } else if (allAccountIdsMap[transaction.sourceAccountId] || (transaction.sourceAccount && allAccountIdsMap[transaction.sourceAccount.parentId])) {
                    totalOutflow = totalOutflow.add(amount);
                    inflowOutflowDailyTotalAmount.expense = inflowOutflowDailyTotalAmount.expense.add(amount);
                } else if (allAccountIdsMap[transaction.destinationAccountId] || (transaction.destinationAccount && allAccountIdsMap[transaction.destinationAccount.parentId])) {
                    totalInflow = totalInflow.add(amount);
                    inflowOutflowDailyTotalAmount.income = inflowOutflowDailyTotalAmount.income.add(amount);
                }
            }
        }

        transactionMonthList.inflowOutflowTotalAmount.transactionCount = transactionMonthList.items.length;
        transactionMonthList.inflowOutflowTotalAmount.expense = totalOutflow.truncate();
        transactionMonthList.inflowOutflowTotalAmount.incompleteExpense = incomplete || hasUnCalculatedTotalOutflow;
        transactionMonthList.inflowOutflowTotalAmount.income = totalInflow.truncate();
        transactionMonthList.inflowOutflowTotalAmount.incompleteIncome = incomplete || hasUnCalculatedTotalInflow;

        transactionMonthList.incomeExpenseTotalAmount.transactionCount = transactionMonthList.items.length;
        transactionMonthList.incomeExpenseTotalAmount.expense = totalExpense.truncate();
        transactionMonthList.incomeExpenseTotalAmount.incompleteExpense = incomplete || hasUnCalculatedTotalExpense;
        transactionMonthList.incomeExpenseTotalAmount.income = totalIncome.truncate();
        transactionMonthList.incomeExpenseTotalAmount.incompleteIncome = incomplete || hasUnCalculatedTotalIncome;

        for (const day of keys(transactionMonthList.inflowOutflowDailyTotalAmounts)) {
            delete transactionMonthList.inflowOutflowDailyTotalAmounts[day];
        }
        for (const day of keys(transactionMonthList.incomeExpenseDailyTotalAmounts)) {
            delete transactionMonthList.incomeExpenseDailyTotalAmounts[day];
        }

        for (const [day, inflowOutflowDailyTotalAmount] of entries(inflowOutflowDailyTotalAmounts)) {
            transactionMonthList.inflowOutflowDailyTotalAmounts[day] = {
                transactionCount: inflowOutflowDailyTotalAmount.transactionCount,
                expense: inflowOutflowDailyTotalAmount.expense.truncate(),
                incompleteExpense: incomplete || inflowOutflowDailyTotalAmount.incompleteExpense,
                income: inflowOutflowDailyTotalAmount.income.truncate(),
                incompleteIncome: incomplete || inflowOutflowDailyTotalAmount.incompleteIncome
            };
        }
        for (const [day, incomeExpenseDailyTotalAmount] of entries(incomeExpenseDailyTotalAmounts)) {
            transactionMonthList.incomeExpenseDailyTotalAmounts[day] = {
                transactionCount: incomeExpenseDailyTotalAmount.transactionCount,
                expense: incomeExpenseDailyTotalAmount.expense.truncate(),
                incompleteExpense: incomplete || incomeExpenseDailyTotalAmount.incompleteExpense,
                income: incomeExpenseDailyTotalAmount.income.truncate(),
                incompleteIncome: incomplete || incomeExpenseDailyTotalAmount.incompleteIncome
            };
        }
    }

    function fillTransactionObject(transaction: Transaction): Transaction {
        if (!transaction) {
            return transaction;
        }

        const transactionTime = parseDateTimeFromUnixTimeWithTimezoneOffset(transaction.time, transaction.utcOffset);
        transaction.setDisplayDate(transactionTime.getGregorianCalendarYearDashMonthDashDay(), transactionTime.getGregorianCalendarDay(), transactionTime.getWeekDay());

        if (transaction.sourceAccountId) {
            transaction.setSourceAccount(accountsStore.allAccountsMap[transaction.sourceAccountId]);
        }

        if (transaction.destinationAccountId) {
            transaction.setDestinationAccount(accountsStore.allAccountsMap[transaction.destinationAccountId]);
        }

        if (transaction.categoryId) {
            transaction.setCategory(transactionCategoriesStore.allTransactionCategoriesMap[transaction.categoryId]);
        }

        return transaction;
    }

    function initTransactionDraft(): void {
        if (settingsStore.appSettings.autoSaveTransactionDraft === 'enabled' || settingsStore.appSettings.autoSaveTransactionDraft === 'confirmation') {
            transactionDraft.value = getUserTransactionDraft();
        } else {
            transactionDraft.value = null;
        }
    }

    function isTransactionDraftModified(transaction?: Transaction, initAmount?: number, initCategoryId?: string, initAccountId?: string, initTagIds?: string): boolean {
        if (!transaction) {
            return false;
        }

        if (transaction.sourceAmount !== 0 && transaction.sourceAmount !== initAmount) {
            return true;
        }

        if (transaction.type === TransactionType.Transfer && transaction.destinationAmount !== 0) {
            return true;
        }

        if (transaction.sourceAccountId && transaction.sourceAccountId !== '0' &&
            ((userStore.currentUserDefaultAccountId && userStore.currentUserDefaultAccountId !== '0' && transaction.sourceAccountId !== userStore.currentUserDefaultAccountId) ||
                (!(userStore.currentUserDefaultAccountId && userStore.currentUserDefaultAccountId !== '0') && transaction.sourceAccountId !== accountsStore.fallbackDefaultAccountId)) &&
            transaction.sourceAccountId !== initAccountId) {
            return true;
        }

        if (transaction.type === TransactionType.Transfer && transaction.destinationAccountId && transaction.destinationAccountId !== '0' &&
            ((userStore.currentUserDefaultAccountId && userStore.currentUserDefaultAccountId !== '0' && transaction.destinationAccountId !== userStore.currentUserDefaultAccountId) ||
                (!(userStore.currentUserDefaultAccountId && userStore.currentUserDefaultAccountId !== '0') && transaction.destinationAccountId !== accountsStore.fallbackDefaultAccountId)) &&
            transaction.destinationAccountId !== initAccountId) {
            return true;
        }

        const allCategories = transactionCategoriesStore.allTransactionCategories;

        if (allCategories) {
            if (transaction.type === TransactionType.Expense) {
                const defaultCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Expense]);

                if (transaction.expenseCategoryId && transaction.expenseCategoryId !== '0' && transaction.expenseCategoryId !== defaultCategoryId && transaction.expenseCategoryId !== initCategoryId) {
                    return true;
                }
            } else if (transaction.type === TransactionType.Income) {
                const defaultCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Income]);

                if (transaction.incomeCategoryId && transaction.incomeCategoryId !== '0' && transaction.incomeCategoryId !== defaultCategoryId && transaction.incomeCategoryId !== initCategoryId) {
                    return true;
                }
            } else if (transaction.type === TransactionType.Transfer) {
                const defaultCategoryId = getFirstVisibleCategoryId(allCategories[CategoryType.Transfer]);

                if (transaction.transferCategoryId && transaction.transferCategoryId !== '0' && transaction.transferCategoryId !== defaultCategoryId && transaction.transferCategoryId !== initCategoryId) {
                    return true;
                }
            }
        }

        if (transaction.hideAmount) {
            return true;
        }

        if (transaction.tagIds && transaction.tagIds.length > 0) {
            return !initTagIds || !isArray1SubsetOfArray2(transaction.tagIds, initTagIds.split(','));
        }

        if (transaction.pictures && transaction.pictures.length > 0) {
            return true;
        }

        if (transaction.comment && transaction.comment.trim()) {
            return true;
        }

        if (transaction.notes && transaction.notes.trim()) {
            return true;
        }

        return false;
    }

    function saveTransactionDraft(transaction?: Transaction, initAmount?: number, initCategoryId?: string, initAccountId?: string, initTagIds?: string): void {
        if (settingsStore.appSettings.autoSaveTransactionDraft !== 'enabled' && settingsStore.appSettings.autoSaveTransactionDraft !== 'confirmation') {
            clearTransactionDraft();
            return;
        }

        if (transaction) {
            if (!isTransactionDraftModified(transaction, initAmount, initCategoryId, initAccountId, initTagIds)) {
                clearTransactionDraft();
                return;
            }

            transactionDraft.value = transaction.toTransactionDraft();
        }

        updateUserTransactionDraft(transactionDraft.value);
    }

    function clearTransactionDraft(): void {
        transactionDraft.value = null;
        clearUserTransactionDraft();
    }

    function getCurrentMonthTransactionDailyTotalAmounts(transactions: TransactionInfoResponse[], accountIds: string): TransactionDailyTotalAmounts {
        const monthList: TransactionMonthList = {
            year: 0,
            month: 0,
            yearDashMonth: '0-0',
            opened: true,
            items: transactions.map(transaction => fillTransactionObject(Transaction.of(transaction))),
            inflowOutflowTotalAmount: {
                transactionCount: 0,
                expense: BIG_DECIMAL_ZERO,
                incompleteExpense: true,
                income: BIG_DECIMAL_ZERO,
                incompleteIncome: true
            },
            inflowOutflowDailyTotalAmounts: {},
            incomeExpenseTotalAmount: {
                transactionCount: 0,
                expense: BIG_DECIMAL_ZERO,
                incompleteExpense: true,
                income: BIG_DECIMAL_ZERO,
                incompleteIncome: true
            },
            incomeExpenseDailyTotalAmounts: {}
        };

        calculateMonthTotalAmount(monthList, userStore.currentUserDefaultCurrency, accountIds, false);

        return {
            inflowOutflowDailyTotalAmounts: monthList.inflowOutflowDailyTotalAmounts,
            incomeExpenseDailyTotalAmounts: monthList.incomeExpenseDailyTotalAmounts
        };
    }

    function setTransactionSuitableDestinationAmount(transaction: Transaction, oldSourceAmount: number, newSourceAmount: number, oldSourceAccountId?: string, oldDestinationAccountId?: string): void {
        if (transaction.type === TransactionType.Expense || transaction.type === TransactionType.Income) {
            transaction.destinationAmount = newSourceAmount;
        } else if (transaction.type === TransactionType.Transfer) {
            const sourceAccount = accountsStore.allAccountsMap[transaction.sourceAccountId];
            const destinationAccount = accountsStore.allAccountsMap[transaction.destinationAccountId];

            if (!sourceAccount || !destinationAccount) {
                return;
            }

            const oldSourceAccount = oldSourceAccountId ? accountsStore.allAccountsMap[oldSourceAccountId] : sourceAccount;
            const oldDestinationAccount = oldDestinationAccountId ? accountsStore.allAccountsMap[oldDestinationAccountId] : destinationAccount;

            let oldValueToCompare: BigDecimal = parseBigDecimal(oldSourceAmount);
            let newValueToSet: BigDecimal = parseBigDecimal(newSourceAmount);

            if (oldSourceAccount && oldDestinationAccount && oldSourceAccount.currency !== oldDestinationAccount.currency) {
                const decimalNumberCount = getCurrencyFraction(oldDestinationAccount.currency);
                const exchangedOldValue = exchangeRatesStore.getExchangedAmount(parseBigDecimal(oldSourceAmount), oldSourceAccount.currency, oldDestinationAccount.currency);

                if (isNumber(decimalNumberCount) && exchangedOldValue) {
                    oldValueToCompare = exchangedOldValue.truncate();
                    oldValueToCompare = getAmountWithDecimalNumberCount(oldValueToCompare, decimalNumberCount);
                }
            }

            if (sourceAccount.currency !== destinationAccount.currency) {
                const decimalNumberCount = getCurrencyFraction(destinationAccount.currency);
                const exchangedNewValue = exchangeRatesStore.getExchangedAmount(parseBigDecimal(newSourceAmount), sourceAccount.currency, destinationAccount.currency);

                if (isNumber(decimalNumberCount) && exchangedNewValue) {
                    newValueToSet = exchangedNewValue.truncate();
                    newValueToSet = getAmountWithDecimalNumberCount(newValueToSet, decimalNumberCount);
                } else {
                    return;
                }
            }

            if ((oldValueToCompare.equals(transaction.destinationAmount) || transaction.destinationAmount === 0) &&
                newValueToSet.between(TRANSACTION_MIN_AMOUNT, TRANSACTION_MAX_AMOUNT)) {
                transaction.destinationAmount = newValueToSet.toSafeIntegerNumber();
            }
        }
    }

    function updateTransactionListInvalidState(invalidState: boolean): void {
        transactionListStateInvalid.value = invalidState;
    }

    function updateTransactionReconciliationStatementInvalidState(invalidState: boolean): void {
        transactionReconciliationStatementStateInvalid.value = invalidState;
    }

    function updateStoreInvalidState(options: { transactionList?: boolean, reconciliationStatement?: boolean, accountList?: boolean, overview?: boolean, statistics?: boolean, explorer?: boolean }): void {
        if (options.transactionList && !transactionListStateInvalid.value) {
            updateTransactionListInvalidState(true);
        }

        if (options.reconciliationStatement && !transactionReconciliationStatementStateInvalid.value) {
            updateTransactionReconciliationStatementInvalidState(true);
        }

        if (options.accountList && !accountsStore.accountListStateInvalid) {
            accountsStore.updateAccountListInvalidState(true);
        }

        if (options.overview && !overviewStore.transactionOverviewStateInvalid) {
            overviewStore.updateTransactionOverviewInvalidState(true);
        }

        if (options.statistics && !statisticsStore.transactionStatisticsStateInvalid) {
            statisticsStore.updateTransactionStatisticsInvalidState(true);
        }

        if (options.explorer && !explorersStore.transactionExplorerStateInvalid) {
            explorersStore.updateTransactionExplorerInvalidState(true);
        }
    }

    function resetTransactions(): void {
        transactionsFilter.value.dateType = DateRange.All.type;
        transactionsFilter.value.maxTime = 0;
        transactionsFilter.value.minTime = 0;
        transactionsFilter.value.type = 0;
        transactionsFilter.value.categoryIds = '';
        transactionsFilter.value.accountIds = '';
        transactionsFilter.value.tagFilter = '';
        transactionsFilter.value.amountFilter = '';
        transactionsFilter.value.keyword = '';
        transactionsFilter.value.matchMode = KeywordMatchMode.Default.type;
        transactions.value = [];
        transactionsNextTimeId.value = 0;
        transactionListStateInvalid.value = true;
        transactionReconciliationStatementStateInvalid.value = true;
    }

    function clearTransactions(): void {
        transactions.value = [];
        transactionsNextTimeId.value = 0;
        transactionListStateInvalid.value = true;
    }

    function initTransactionListFilter(filter: TransactionListPartialFilter): void {
        if (filter && isNumber(filter.dateType)) {
            transactionsFilter.value.dateType = filter.dateType;
        } else {
            transactionsFilter.value.dateType = DateRange.All.type;
        }

        if (filter && isNumber(filter.maxTime)) {
            transactionsFilter.value.maxTime = filter.maxTime;
        } else {
            transactionsFilter.value.maxTime = 0;
        }

        if (filter && isNumber(filter.minTime)) {
            transactionsFilter.value.minTime = filter.minTime;
        } else {
            transactionsFilter.value.minTime = 0;
        }

        if (filter && isNumber(filter.type)) {
            transactionsFilter.value.type = filter.type;
        } else {
            transactionsFilter.value.type = 0;
        }

        if (filter && isString(filter.categoryIds)) {
            transactionsFilter.value.categoryIds = filter.categoryIds;
        } else {
            transactionsFilter.value.categoryIds = '';
        }

        if (filter && isString(filter.accountIds)) {
            transactionsFilter.value.accountIds = filter.accountIds;
        } else {
            transactionsFilter.value.accountIds = '';
        }

        if (filter && isString(filter.tagFilter)) {
            transactionsFilter.value.tagFilter = filter.tagFilter;
        } else {
            transactionsFilter.value.tagFilter = '';
        }

        if (filter && isString(filter.amountFilter)) {
            transactionsFilter.value.amountFilter = filter.amountFilter;
        } else {
            transactionsFilter.value.amountFilter = '';
        }

        if (filter && isString(filter.keyword)) {
            transactionsFilter.value.keyword = filter.keyword;
        } else {
            transactionsFilter.value.keyword = '';
        }

        if (filter && isNumber(filter.matchMode)) {
            transactionsFilter.value.matchMode = filter.matchMode;
        } else {
            transactionsFilter.value.matchMode = settingsStore.appSettings.defaultKeywordMatchModeInTransactionListPage;
        }
    }

    function updateTransactionListFilter(filter: TransactionListPartialFilter): boolean {
        let changed = false;

        if (filter && isNumber(filter.dateType) && transactionsFilter.value.dateType !== filter.dateType) {
            transactionsFilter.value.dateType = filter.dateType;
            changed = true;
        }

        if (filter && isNumber(filter.maxTime) && transactionsFilter.value.maxTime !== filter.maxTime) {
            transactionsFilter.value.maxTime = filter.maxTime;
            changed = true;
        }

        if (filter && isNumber(filter.minTime) && transactionsFilter.value.minTime !== filter.minTime) {
            transactionsFilter.value.minTime = filter.minTime;
            changed = true;
        }

        if (filter && isNumber(filter.type) && transactionsFilter.value.type !== filter.type) {
            transactionsFilter.value.type = filter.type;
            changed = true;
        }

        if (filter && isString(filter.categoryIds) && transactionsFilter.value.categoryIds !== filter.categoryIds) {
            transactionsFilter.value.categoryIds = filter.categoryIds;
            changed = true;
        }

        if (filter && isString(filter.accountIds) && transactionsFilter.value.accountIds !== filter.accountIds) {
            if (DateRange.isBillingCycle(transactionsFilter.value.dateType) &&
                (!accountsStore.getAccountStatementDate(filter.accountIds) || accountsStore.getAccountStatementDate(filter.accountIds) !== accountsStore.getAccountStatementDate(transactionsFilter.value.accountIds))) {
                transactionsFilter.value.dateType = DateRange.Custom.type;
            } else if (DateRange.isLastReconciledTimeRange(transactionsFilter.value.dateType) &&
                (!accountsStore.allAccountsMap[filter.accountIds] || accountsStore.allAccountsMap[filter.accountIds]?.lastReconciledTime !== accountsStore.allAccountsMap[transactionsFilter.value.accountIds]?.lastReconciledTime)) {
                transactionsFilter.value.dateType = DateRange.Custom.type;
            }

            transactionsFilter.value.accountIds = filter.accountIds;
            changed = true;
        }

        if (filter && isString(filter.tagFilter) && transactionsFilter.value.tagFilter !== filter.tagFilter) {
            transactionsFilter.value.tagFilter = filter.tagFilter;
            changed = true;
        }

        if (filter && isString(filter.amountFilter) && transactionsFilter.value.amountFilter !== filter.amountFilter) {
            transactionsFilter.value.amountFilter = filter.amountFilter;
            changed = true;
        }

        if (filter && isString(filter.keyword) && transactionsFilter.value.keyword !== filter.keyword) {
            transactionsFilter.value.keyword = filter.keyword;
            changed = true;
        }

        if (filter && isNumber(filter.matchMode) && transactionsFilter.value.matchMode !== filter.matchMode) {
            transactionsFilter.value.matchMode = filter.matchMode;
            changed = true;
        }

        return changed;
    }

    function getTransactionListPageParams(pageType: number): string {
        const querys: string[] = [];

        querys.push('pageType=' + pageType);

        if (transactionsFilter.value.type) {
            querys.push('type=' + transactionsFilter.value.type);
        }

        if (transactionsFilter.value.accountIds) {
            querys.push('accountIds=' + transactionsFilter.value.accountIds);
        }

        if (transactionsFilter.value.categoryIds) {
            querys.push('categoryIds=' + transactionsFilter.value.categoryIds);
        }

        if (transactionsFilter.value.tagFilter) {
            querys.push('tagFilter=' + transactionsFilter.value.tagFilter);
        }

        querys.push('dateType=' + transactionsFilter.value.dateType);

        if (DateRange.isBillingCycle(transactionsFilter.value.dateType)
            || DateRange.isLastReconciledTimeRange(transactionsFilter.value.dateType)
            || transactionsFilter.value.dateType === DateRange.Custom.type) {
            querys.push('maxTime=' + transactionsFilter.value.maxTime);
            querys.push('minTime=' + transactionsFilter.value.minTime);
        }

        if (transactionsFilter.value.amountFilter) {
            querys.push('amountFilter=' + encodeURIComponent(transactionsFilter.value.amountFilter));
        }

        if (transactionsFilter.value.keyword) {
            querys.push('keyword=' + encodeURIComponent(transactionsFilter.value.keyword));
            querys.push('matchMode=' + transactionsFilter.value.matchMode);
        }

        return querys.join('&');
    }

    function getExportTransactionDataRequestByTransactionFilter(): ExportTransactionDataRequest {
        return {
            maxTime: transactionsFilter.value.maxTime,
            minTime: transactionsFilter.value.minTime,
            type: transactionsFilter.value.type,
            categoryIds: transactionsFilter.value.categoryIds,
            accountIds: transactionsFilter.value.accountIds,
            tagFilter: transactionsFilter.value.tagFilter,
            amountFilter: transactionsFilter.value.amountFilter,
            keyword: transactionsFilter.value.keyword,
            matchMode: transactionsFilter.value.matchMode
        };
    }

    function loadTransactions({ reload, force, count, page, mustHavePictures, withCount, withPictures, autoExpand, defaultCurrency }: { reload?: boolean, force?: boolean, count?: number, page?: number, mustHavePictures?: boolean, withCount?: boolean, withPictures?: boolean, autoExpand: boolean, defaultCurrency: string }): Promise<TransactionListResult> {
        let actualMaxTime = transactionsNextTimeId.value;

        if (reload && transactionsFilter.value.maxTime > 0) {
            actualMaxTime = transactionsFilter.value.maxTime * 1000 + 999;
        } else if (reload && transactionsFilter.value.maxTime <= 0) {
            actualMaxTime = 0;
        }

        return new Promise((resolve, reject) => {
            services.getTransactions({
                maxTime: actualMaxTime,
                minTime: transactionsFilter.value.minTime * 1000,
                count: count || 50,
                page: page || 1,
                withCount: !!withCount,
                withPictures: !!withPictures,
                mustHavePictures: !!mustHavePictures,
                type: transactionsFilter.value.type,
                categoryIds: transactionsFilter.value.categoryIds,
                accountIds: transactionsFilter.value.accountIds,
                tagFilter: transactionsFilter.value.tagFilter,
                amountFilter: transactionsFilter.value.amountFilter,
                keyword: transactionsFilter.value.keyword,
                matchMode: transactionsFilter.value.matchMode
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    if (reload) {
                        loadTransactionList({
                            transactionPageWrapper: EMPTY_TRANSACTION_RESULT,
                            reload: reload,
                            autoExpand: autoExpand,
                            defaultCurrency: defaultCurrency
                        });

                        if (!transactionListStateInvalid.value) {
                            updateTransactionListInvalidState(true);
                        }
                    }

                    reject({ message: 'Unable to retrieve transaction list' });
                    return;
                }

                const transactionPageWrapper: TransactionPageWrapper = {
                    items: Transaction.ofMulti(data.result.items),
                    totalCount: data.result.totalCount
                };

                const previousTransactions = force ? getTransactionListForComparison() : [];

                loadTransactionList({
                    transactionPageWrapper: transactionPageWrapper,
                    reload: !!reload,
                    autoExpand: autoExpand,
                    defaultCurrency: defaultCurrency,
                    nextTimeSequenceId: data.result.nextTimeSequenceId
                });

                const isUpToDate = !!force && isTransactionsEquals(previousTransactions, getTransactionListForComparison());

                if (reload) {
                    if (transactionListStateInvalid.value) {
                        updateTransactionListInvalidState(false);
                    }
                }

                resolve({
                    isUpToDate: isUpToDate,
                    result: transactionPageWrapper
                });
            }).catch(error => {
                logger.error('failed to load transaction list', error);

                if (reload) {
                    loadTransactionList({
                        transactionPageWrapper: EMPTY_TRANSACTION_RESULT,
                        reload: reload,
                        autoExpand: autoExpand,
                        defaultCurrency: defaultCurrency
                    });

                    if (!transactionListStateInvalid.value) {
                        updateTransactionListInvalidState(true);
                    }
                }

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction list' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function loadMonthlyAllTransactions({ year, month, force, mustHavePictures, withPictures, autoExpand, defaultCurrency }: { year: number, month: number, force?: boolean, mustHavePictures?: boolean, withPictures?: boolean, autoExpand: boolean, defaultCurrency: string }): Promise<TransactionListResult> {
        return new Promise((resolve, reject) => {
            services.getAllTransactionsByMonth({
                year: year,
                month: month,
                type: transactionsFilter.value.type,
                categoryIds: transactionsFilter.value.categoryIds,
                accountIds: transactionsFilter.value.accountIds,
                tagFilter: transactionsFilter.value.tagFilter,
                amountFilter: transactionsFilter.value.amountFilter,
                keyword: transactionsFilter.value.keyword,
                matchMode: transactionsFilter.value.matchMode,
                mustHavePictures: !!mustHavePictures,
                withPictures: !!withPictures
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    loadTransactionList({
                        transactionPageWrapper: EMPTY_TRANSACTION_RESULT,
                        reload: true,
                        autoExpand: autoExpand,
                        defaultCurrency: defaultCurrency
                    });

                    if (!transactionListStateInvalid.value) {
                        updateTransactionListInvalidState(true);
                    }

                    reject({ message: 'Unable to retrieve transaction list' });
                    return;
                }

                const transactionPageWrapper: TransactionPageWrapper = {
                    items: Transaction.ofMulti(data.result.items),
                    totalCount: data.result.totalCount
                };

                const previousTransactions = force ? getTransactionListForComparison() : [];

                loadTransactionList({
                    transactionPageWrapper: transactionPageWrapper,
                    reload: true,
                    autoExpand: autoExpand,
                    defaultCurrency: defaultCurrency
                });

                const isUpToDate = !!force && isTransactionsEquals(previousTransactions, getTransactionListForComparison());

                if (transactionListStateInvalid.value) {
                    updateTransactionListInvalidState(false);
                }

                resolve({
                    isUpToDate: isUpToDate,
                    result: transactionPageWrapper
                });
            }).catch(error => {
                logger.error('failed to load monthly all transaction list', error);

                loadTransactionList({
                    transactionPageWrapper: EMPTY_TRANSACTION_RESULT,
                    reload: true,
                    autoExpand: autoExpand,
                    defaultCurrency: defaultCurrency
                });

                if (!transactionListStateInvalid.value) {
                    updateTransactionListInvalidState(true);
                }

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction list' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function getReconciliationStatements({ accountId, startTime, endTime }: { accountId: string, startTime: number, endTime: number }): Promise<TransactionReconciliationStatementResponse> {
        return new Promise((resolve, reject) => {
            services.getReconciliationStatements({
                accountId: accountId,
                startTime: startTime,
                endTime: endTime
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    if (!transactionReconciliationStatementStateInvalid.value) {
                        updateTransactionReconciliationStatementInvalidState(true);
                    }

                    reject({ message: 'Unable to retrieve reconciliation statements' });
                    return;
                }

                if (transactionReconciliationStatementStateInvalid.value) {
                    updateTransactionReconciliationStatementInvalidState(false);
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to load reconciliation statements', error);

                if (!transactionReconciliationStatementStateInvalid.value) {
                    updateTransactionReconciliationStatementInvalidState(true);
                }

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve reconciliation statements' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function getTransaction({ transactionId, withPictures }: { transactionId: string, withPictures?: boolean }): Promise<Transaction> {
        return new Promise((resolve, reject) => {
            if (!isDefined(withPictures)) {
                withPictures = true;
            }

            services.getTransaction({
                id: transactionId,
                withPictures: withPictures,
                withNotes: true
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to retrieve transaction' });
                    return;
                }

                const transaction = Transaction.of(data.result);

                resolve(transaction);
            }).catch(error => {
                logger.error('failed to load transaction info', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to retrieve transaction' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function saveTransaction({ transaction, defaultCurrency, isEdit, clientSessionId }: { transaction: Transaction, defaultCurrency: string, isEdit: boolean, clientSessionId: string }): Promise<Transaction> {
        return new Promise((resolve, reject) => {
            let promise: ApiResponsePromise<TransactionInfoResponse>;

            if (transaction.type !== TransactionType.Expense &&
                transaction.type !== TransactionType.Income &&
                transaction.type !== TransactionType.Transfer &&
                transaction.type !== TransactionType.ModifyBalance) {
                reject({ message: 'An error occurred' });
                return;
            } else if (!isEdit && transaction.type === TransactionType.ModifyBalance) {
                reject({ message: 'An error occurred' });
                return;
            }

            if (!isEdit) {
                promise = services.addTransaction(transaction.toCreateRequest(clientSessionId));
            } else {
                promise = services.modifyTransaction(transaction.toModifyRequest());
            }

            promise.then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    if (!isEdit) {
                        reject({ message: 'Unable to add transaction' });
                    } else {
                        reject({ message: 'Unable to save transaction' });
                    }

                    return;
                }

                const transaction = Transaction.of(data.result);

                if (!isEdit) {
                    settingsStore.setLastUsedAccountId(transaction.sourceAccountId);

                    if (!transactionListStateInvalid.value) {
                        updateTransactionListInvalidState(true);
                    }
                } else {
                    updateTransactionInTransactionList({
                        currentTransaction: transaction,
                        defaultCurrency: defaultCurrency
                    });
                }

                updateStoreInvalidState({
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                resolve(transaction);
            }).catch(error => {
                logger.error('failed to save transaction', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    if (!isEdit) {
                        reject({ message: 'Unable to add transaction' });
                    } else {
                        reject({ message: 'Unable to save transaction' });
                    }
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchCreateTransactions({ transactions }: { transactions: Transaction[] }): Promise<Transaction[]> {
        return new Promise((resolve, reject) => {
            services.addTransactionBatch({
                transactions: transactions.map(transaction => transaction.toCreateRequest(''))
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to add transactions' });
                    return;
                }

                if (data.result.length && data.result[data.result.length - 1]) {
                    settingsStore.setLastUsedAccountId(data.result[data.result.length - 1]!.sourceAccountId);
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                resolve(data.result.map(transaction => Transaction.of(transaction)));
            }).catch(error => {
                logger.error('Unable to add transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to add transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchUpdateTransactionCategories({ transactionIds, categoryId }: { transactionIds: string[], categoryId: string }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchUpdateTransactionCategories({ transactionIds, categoryId }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to update categories for transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to update categories for transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to update categories for transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchUpdateTransactionAccounts({ transactionIds, accountId, isDestinationAccount }: { transactionIds: string[], accountId: string, isDestinationAccount: boolean }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchUpdateTransactionAccounts({ transactionIds, accountId, isDestinationAccount }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to update accounts for transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to update accounts for transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to update accounts for transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchAddTagsToTransaction({ transactionIds, tagIds }: { transactionIds: string[], tagIds: string[] }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchAddTagsToTransaction({ transactionIds, tagIds }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to update tags for transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to update tags for transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to update tags for transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchRemoveTagsFromTransaction({ transactionIds, tagIds }: { transactionIds: string[], tagIds: string[] }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchRemoveTagsFromTransaction({ transactionIds, tagIds }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to update tags for transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to update tags for transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to update tags for transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchClearAllTagsFromTransaction({ transactionIds }: { transactionIds: string[] }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchClearAllTagsFromTransaction({ transactionIds }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to update tags for transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to update tags for transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to update tags for transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function moveAllTransactionsBetweenAccounts({ fromAccountId, toAccountId }: { fromAccountId: string, toAccountId: string }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.moveAllTransactionsBetweenAccounts({ fromAccountId, toAccountId }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to move transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to move transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to move transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function deleteTransaction({ transaction, defaultCurrency, beforeResolve }: { transaction: TransactionInfoResponse, defaultCurrency: string, beforeResolve?: BeforeResolveFunction }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.deleteTransaction({
                id: transaction.id
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to delete this transaction' });
                    return;
                }

                if (beforeResolve) {
                    beforeResolve(() => {
                        removeTransactionFromTransactionList({
                            currentTransaction: transaction,
                            defaultCurrency: defaultCurrency
                        });
                    });
                } else {
                    removeTransactionFromTransactionList({
                        currentTransaction: transaction,
                        defaultCurrency: defaultCurrency
                    });
                }

                updateStoreInvalidState({
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                if (transaction.pictures && transaction.pictures.length > 0) {
                    deleteTransactionPictureCacheEntries(...transaction.pictures.map(p => p.originalUrl)).catch(error => {
                        logger.warn('failed to delete transaction picture cache entries', error);
                    });
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to delete transaction', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to delete this transaction' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function batchDeleteTransactions({ transactionIds, password }: { transactionIds: string[], password: string }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.batchDeleteTransaction({
                ids: transactionIds,
                password: password
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to delete these transactions' });
                    return;
                }

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                clearTransactionPictureCache().catch(error => {
                    logger.warn('failed to clear transaction picture cache', error);
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to delete transactions', error);

                updateStoreInvalidState({
                    transactionList: true,
                    reconciliationStatement: true,
                    accountList: true,
                    overview: true,
                    statistics: true,
                    explorer: true
                });

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to delete these transactions' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function recognizeTransactionText({ text }: { text: string }): Promise<RecognizedTransactionResponse> {
        return new Promise((resolve, reject) => {
            services.recognizeTransactionText({ text }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to recognize text' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to recognize text', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to recognize text' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function recognizeReceiptImage({ imageFile, cancelableUuid }: { imageFile: File, cancelableUuid?: string }): Promise<RecognizedTransactionResponse> {
        return new Promise((resolve, reject) => {
            services.recognizeReceiptImage({ imageFile, cancelableUuid }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to recognize image' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                if (error.canceled) {
                    reject(error);
                }

                logger.error('failed to recognize image', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to recognize image' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function cancelRecognizeReceiptImage(cancelableUuid: string): void {
        services.cancelRequest(cancelableUuid);
    }

    function parseImportCustomFile({ fileType, fileEncoding, importFile }: { fileType: string, fileEncoding?: string, importFile: File }): Promise<string[][]> {
        return new Promise((resolve, reject) => {
            services.parseImportCustomFile({ fileType, fileEncoding, importFile }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to parse import file' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('Unable to parse import file', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to parse import file' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function parseImportTransaction({ fileType, additionalOptions, aiAdditionalPrompt, fileEncoding, importFile, columnMapping, transactionTypeMapping, hasHeaderLine, timeFormat, timezoneFormat, amountDecimalSeparator, amountDigitGroupingSymbol, geoSeparator, geoOrder, tagSeparator, cancelableUuid }: { fileType: string, additionalOptions?: ImportFileTypeSupportedAdditionalOptions, aiAdditionalPrompt?: string, fileEncoding?: string, importFile: File, columnMapping?: Record<number, number>, transactionTypeMapping?: Record<string, TransactionType>, hasHeaderLine?: boolean, timeFormat?: string, timezoneFormat?: string, amountDecimalSeparator?: string, amountDigitGroupingSymbol?: string, geoSeparator?: string, geoOrder?: string, tagSeparator?: string, cancelableUuid?: string }): Promise<ImportTransactionResponsePageWrapper> {
        return new Promise((resolve, reject) => {
            services.parseImportTransaction({ fileType, additionalOptions, aiAdditionalPrompt, fileEncoding, importFile, columnMapping, transactionTypeMapping, hasHeaderLine, timeFormat, timezoneFormat, amountDecimalSeparator, amountDigitGroupingSymbol, geoSeparator, geoOrder, tagSeparator, cancelableUuid }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to parse import file' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('Unable to parse import file', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to parse import file' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function importTransactions({ transactions, clientSessionId }: { transactions: ImportTransaction[], clientSessionId: string }): Promise<TransactionImportResponse> {
        const submitTransactions: TransactionCreateRequest[] = [];

        if (transactions) {
            for (const transaction of transactions) {
                const submitTransaction = transaction.toCreateRequest();
                submitTransactions.push(submitTransaction);
            }
        }

        return new Promise((resolve, reject) => {
            services.importTransactions({
                transactions: submitTransactions,
                clientSessionId: clientSessionId
            }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to import transactions', resultUnknown: true });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('Unable to import transactions', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data, resultUnknown: error.response.data.success !== false || !isNumber(error.response.data.errorCode) || error.response.data.errorCode === KnownErrorCode.RepeatedRequest });
                } else if (!error.processed) {
                    reject({ message: 'Unable to import transactions', resultUnknown: true });
                } else {
                    reject(error);
                }
            });
        });
    }

    function getImportTransactionsProcess({ clientSessionId, force }: { clientSessionId: string, force?: boolean }): Promise<TransactionImportResponse | null> {
        return new Promise((resolve, reject) => {
            services.getImportTransactionsProcess(clientSessionId).then(response => {
                const data = response.data;

                if (!data || !data.success || (force && !data.result)) {
                    reject({ message: 'Unable to get transactions import process' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('Unable to get transactions import process', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to get transactions import process' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function uploadTransactionPicture({ pictureFile, clientSessionId }: { pictureFile: File, clientSessionId?: string }): Promise<TransactionPictureInfoBasicResponse> {
        return new Promise((resolve, reject) => {
            services.uploadTransactionPicture({ pictureFile, clientSessionId }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to upload transaction picture' });
                    return;
                }

                resolve(data.result);
            }).catch(error => {
                logger.error('Unable to upload transaction picture', error);

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to upload transaction picture' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function removeUnusedTransactionPicture({ pictureInfo }: { pictureInfo: TransactionPictureInfoBasicResponse }): Promise<boolean> {
        return new Promise((resolve, reject) => {
            services.removeUnusedTransactionPicture({ id: pictureInfo.pictureId }).then(response => {
                const data = response.data;

                if (!data || !data.success || !data.result) {
                    reject({ message: 'Unable to remove transaction picture' });
                    return;
                }

                deleteTransactionPictureCacheEntries(pictureInfo.originalUrl).catch(error => {
                    logger.warn('failed to delete transaction picture cache entry', error);
                });

                resolve(data.result);
            }).catch(error => {
                logger.error('failed to remove transaction picture', error);

                deleteTransactionPictureCacheEntries(pictureInfo.originalUrl).catch(error => {
                    logger.warn('failed to delete transaction picture cache entry', error);
                });

                if (error.response && error.response.data && error.response.data.errorMessage) {
                    reject({ error: error.response.data });
                } else if (!error.processed) {
                    reject({ message: 'Unable to remove transaction picture' });
                } else {
                    reject(error);
                }
            });
        });
    }

    function getTransactionPictureUrl(pictureInfo?: TransactionPictureInfoBasicResponse | null): string | undefined {
        if (!pictureInfo || !pictureInfo.originalUrl) {
            return undefined;
        }

        return pictureInfo.originalUrl;
    }

    function collapseMonthInTransactionList({ monthList, collapse }: { monthList: TransactionMonthList, collapse: boolean }): void {
        if (monthList) {
            monthList.opened = !collapse;
        }
    }

    return {
        // states
        transactionDraft,
        transactionsFilter,
        transactions,
        transactionsNextTimeId,
        transactionListStateInvalid,
        transactionReconciliationStatementStateInvalid,
        // computed states
        allFilterCategoryIds,
        allFilterAccountIds,
        allFilterTagIds,
        allFilterCategoryIdsCount,
        allFilterAccountIdsCount,
        allFilterTagIdsCount,
        noTransaction,
        hasMoreTransaction,
        // functions
        initTransactionDraft,
        isTransactionDraftModified,
        saveTransactionDraft,
        clearTransactionDraft,
        getCurrentMonthTransactionDailyTotalAmounts,
        setTransactionSuitableDestinationAmount,
        updateTransactionListInvalidState,
        updateTransactionReconciliationStatementInvalidState,
        resetTransactions,
        clearTransactions,
        initTransactionListFilter,
        updateTransactionListFilter,
        getTransactionListPageParams,
        getExportTransactionDataRequestByTransactionFilter,
        loadTransactions,
        loadMonthlyAllTransactions,
        getReconciliationStatements,
        getTransaction,
        saveTransaction,
        batchCreateTransactions,
        batchUpdateTransactionCategories,
        batchUpdateTransactionAccounts,
        batchAddTagsToTransaction,
        batchRemoveTagsFromTransaction,
        batchClearAllTagsFromTransaction,
        moveAllTransactionsBetweenAccounts,
        deleteTransaction,
        batchDeleteTransactions,
        recognizeTransactionText,
        recognizeReceiptImage,
        cancelRecognizeReceiptImage,
        parseImportCustomFile,
        parseImportTransaction,
        importTransactions,
        getImportTransactionsProcess,
        uploadTransactionPicture,
        removeUnusedTransactionPicture,
        getTransactionPictureUrl,
        collapseMonthInTransactionList
    };
});
