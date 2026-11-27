<template>
    <v-dialog :persistent="loading || updatingLastReconciledTime" v-model="showState">
        <one-column-dialog-layout ref="dialogLayout" class="reconciliation-statement-dialog-layout d-flex flex-column"
                                  content-class="reconciliation-statement-dialog-content pa-0 d-flex flex-column" footer-class="py-1"
                                  :style="{ '--reconciliation-statement-dialog-height': preserveDialogHeight ? transactionListDialogHeight + 'px' : undefined }"
                                  :disabled="loading || updatingLastReconciledTime"
                                  :title="tt('Reconciliation Statement')" :cancel-button-title="tt('Close')"
                                  @cancel="close">
            <template #after-title>
                <v-btn density="compact" color="default" variant="text" class="ms-2"
                       :aria-label="tt('Refresh')" :icon="true" :disabled="updatingLastReconciledTime"
                       :loading="loading" @click="reload(true)">
                    <template #loader>
                        <v-progress-circular indeterminate size="20"/>
                    </template>
                    <v-icon :icon="mdiRefresh" size="22" />
                    <v-tooltip activator="parent">{{ tt('Refresh') }}</v-tooltip>
                </v-btn>

                <v-btn density="compact" color="primary" variant="outlined" class="ms-2"
                       :disabled="loading || updatingLastReconciledTime" @click="updateLastReconciledTime"
                       v-if="newLastReconciledTime">
                    {{ tt('Mark as Reconciled') }}
                    <v-progress-circular indeterminate size="22" class="ms-2" v-if="updatingLastReconciledTime"></v-progress-circular>
                </v-btn>
            </template>

            <template #toolbar>
                <toggle-button class="ms-2" :disabled="loading || updatingLastReconciledTime || !reconciliationStatements?.transactions?.length"
                               :false-name="tt('Transaction List')" :true-name="tt('Account Balance Trends')"
                               v-model="showAccountBalanceTrendsCharts"/>

                <v-btn density="compact" color="default" variant="text" class="ms-2" :aria-label="tt('Settings')"
                       :icon="true" :disabled="loading || updatingLastReconciledTime || !showAccountBalanceTrendsCharts">
                    <v-icon :icon="mdiTuneVertical" size="22" />
                    <v-menu activator="parent">
                        <v-list>
                            <v-list-subheader class="text-body-small" :title="tt('Chart Type')"/>
                            <v-list-item :key="type.type"
                                         :prepend-icon="chartTypeIconMap[type.type]"
                                         :append-icon="chartType === type.type ? mdiCheck : undefined"
                                         :title="type.displayName"
                                         @click="chartType = type.type"
                                         v-for="type in allChartTypes"></v-list-item>
                            <v-divider class="my-2"/>
                            <v-list-subheader class="text-body-small" :title="tt('Time Granularity')"/>
                            <v-list-item :key="dateAggregationType.type"
                                         :prepend-icon="chartDataDateAggregationTypeIconMap[dateAggregationType.type]"
                                         :append-icon="chartDataDateAggregationType === dateAggregationType.type ? mdiCheck : undefined"
                                         :title="dateAggregationType.displayName"
                                         @click="chartDataDateAggregationType = dateAggregationType.type"
                                         v-for="dateAggregationType in allDateAggregationTypes"></v-list-item>
                            <v-divider class="my-2"/>
                            <v-list-subheader class="text-body-small" :title="tt('Timezone Used for Date Range')"/>
                            <v-list-item :key="timezoneType.type" :value="timezoneType.type"
                                         :prepend-icon="timezoneTypeIconMap[timezoneType.type]"
                                         :append-icon="timezoneUsedForDateRange === timezoneType.type ? mdiCheck : undefined"
                                         :title="timezoneType.displayName"
                                         v-for="timezoneType in allTimezoneTypesUsedForDateRange"
                                         @click="timezoneUsedForDateRange = timezoneType.type"></v-list-item>
                        </v-list>
                    </v-menu>
                </v-btn>
                <v-btn density="compact" color="default" variant="text" class="ms-2" :aria-label="tt('More')"
                       :icon="true" :disabled="loading || updatingLastReconciledTime">
                    <v-icon :icon="mdiDotsVertical" size="22" />
                    <v-menu activator="parent">
                        <v-list>
                            <v-list-item :prepend-icon="mdiInvoiceTextPlusOutline"
                                         :title="tt('Add Transaction')"
                                         @click="addTransaction()"></v-list-item>
                            <v-list-item :prepend-icon="mdiInvoiceTextEditOutline"
                                         :title="tt('Update Closing Balance')"
                                         @click="updateClosingBalance()"
                                         v-if="canUpdateAccountCloseBalance"></v-list-item>
                            <v-divider class="my-2"/>
                            <v-list-item :prepend-icon="mdiComma"
                                         :disabled="!reconciliationStatements || !reconciliationStatements.transactions || reconciliationStatements.transactions.length < 1 || useCommaDecimalSeparator"
                                         @click="exportReconciliationStatements(KnownFileType.CSV)">
                                <v-list-item-title>{{ tt('Save as CSV (Comma-separated values) File') }}</v-list-item-title>
                            </v-list-item>
                            <v-list-item :prepend-icon="mdiKeyboardTab"
                                         :disabled="!reconciliationStatements || !reconciliationStatements.transactions || reconciliationStatements.transactions.length < 1"
                                         @click="exportReconciliationStatements(KnownFileType.TSV)">
                                <v-list-item-title>{{ tt('Save as TSV (Tab-separated values) File') }}</v-list-item-title>
                            </v-list-item>
                            <v-list-item :prepend-icon="extendMdiSemicolon"
                                         :disabled="!reconciliationStatements || !reconciliationStatements.transactions || reconciliationStatements.transactions.length < 1"
                                         @click="exportReconciliationStatements(KnownFileType.SSV)">
                                <v-list-item-title>{{ tt('Save as SSV (Semicolon-separated values) File') }}</v-list-item-title>
                            </v-list-item>
                        </v-list>
                    </v-menu>
                </v-btn>
            </template>

            <template #subtitle>
                <v-divider class="mt-2"/>
                <div class="mt-2 mx-4">
                    <div class="text-body-large text-wrap" v-if="!startTime && !endTime">
                        <span>{{ tt('All') }}</span>
                    </div>
                    <div class="text-body-large text-wrap" v-if="startTime || endTime">
                        <span>{{ formatRange(displayStartDateTime, displayEndDateTime) }}</span>
                    </div>

                    <div class="d-flex align-center mt-1 overflow-x-auto">
                        <div class="d-flex align-center text-body-large">
                            <span>{{ tt('Opening Balance') }}</span>
                            <span class="text-primary" v-if="loading">
                            <v-skeleton-loader class="skeleton-no-margin ms-2" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                        </span>
                            <span class="text-primary ms-2" v-else-if="!loading">
                            {{ displayOpeningBalance }}
                            <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                                <span>{{ displayOpeningBalanceInDefaultCurrency }}</span>
                            </v-tooltip>
                        </span>
                            <span class="ms-3">{{ tt('Closing Balance') }}</span>
                            <span class="text-primary" v-if="loading">
                            <v-skeleton-loader class="skeleton-no-margin ms-2" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                        </span>
                            <span class="text-primary ms-2" v-else-if="!loading">
                            {{ displayClosingBalance }}
                            <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                                <span>{{ displayClosingBalanceInDefaultCurrency }}</span>
                            </v-tooltip>
                        </span>
                        </div>
                        <v-spacer/>
                        <div class="d-flex align-center text-body-large">
                            <span class="ms-2">{{ tt('Total Inflows') }}</span>
                            <span class="text-income" v-if="loading">
                            <v-skeleton-loader class="skeleton-no-margin ms-2" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                        </span>
                            <span class="text-income ms-2" v-else-if="!loading">
                            {{ displayTotalInflows }}
                            <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                                <span>{{ displayTotalInflowsInDefaultCurrency }}</span>
                            </v-tooltip>
                        </span>
                            <span class="ms-3">{{ tt('Total Outflows') }}</span>
                            <span class="text-expense" v-if="loading">
                            <v-skeleton-loader class="skeleton-no-margin ms-2" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                        </span>
                            <span class="text-expense ms-2" v-else-if="!loading">
                            {{ displayTotalOutflows }}
                            <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                                <span>{{ displayTotalOutflowsInDefaultCurrency }}</span>
                            </v-tooltip>
                        </span>
                            <span class="ms-3">{{ tt('Net Cash Flow') }}</span>
                            <span class="text-primary" v-if="loading">
                            <v-skeleton-loader class="skeleton-no-margin ms-2" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                        </span>
                            <span class="text-primary ms-2" v-else-if="!loading">
                            {{ displayTotalBalance }}
                            <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                                <span>{{ displayTotalBalanceInDefaultCurrency }}</span>
                            </v-tooltip>
                        </span>
                        </div>
                    </div>
                </div>
            </template>

            <template #content>
                <v-data-table
                    fixed-header
                    fixed-footer
                    height="100%"
                    multi-sort
                    density="compact"
                    item-value="index"
                    :class="{ 'reconciliation-statement-table': true, 'disabled': loading }"
                    :headers="dataTableHeaders"
                    :items="reconciliationStatements?.transactions ?? []"
                    :hover="true"
                    :no-data-text="loading ? '' : tt('No transaction data')"
                    v-model:items-per-page="countPerPage"
                    v-model:page="currentPage"
                    @click="focusTableScrollContainer"
                    v-if="!showAccountBalanceTrendsCharts"
                >
                    <template #item.time="{ item }">
                        <div class="d-flex align-center">
                            <span>{{ getDisplayDateTime(item) }}</span>
                            <v-chip class="ms-1" variant="flat" color="grey" size="x-small"
                                    v-if="!isSameAsDefaultTimezoneOffsetMinutes(item)">{{ getDisplayTimezone(item) }}</v-chip>
                            <v-tooltip activator="parent" v-if="!isSameAsDefaultTimezoneOffsetMinutes(item)">{{ getDisplayTimeInDefaultTimezone(item) }}</v-tooltip>
                        </div>
                    </template>
                    <template #item.type="{ item }">
                        <v-chip label variant="outlined" size="x-small"
                                :class="{ 'text-income' : item.type === TransactionType.Income, 'text-expense': item.type === TransactionType.Expense }"
                                :color="getTransactionTypeColor(item)">{{ getDisplayTransactionType(item) }}</v-chip>
                    </template>
                    <template #item.categoryName="{ item }">
                        <div class="d-flex align-center">
                            <ItemIcon size="24px" :icon-type="getCategoryIconType(item.category?.iconType)"
                                      :icon-id="item.category?.icon ?? ''"
                                      :color="item.category?.color ?? ''"
                                      v-if="item.category && item.category?.color"></ItemIcon>
                            <v-icon size="24" :icon="mdiPencilBoxOutline" v-else-if="!item.category || !item.category?.color" />
                            <span class="ms-1" v-if="item.type === TransactionType.ModifyBalance">
                                {{ tt('Modify Balance') }}
                            </span>
                            <span class="ms-1" v-else-if="item.type !== TransactionType.ModifyBalance && item.category">
                                {{ item.category?.name }}
                            </span>
                        </div>
                    </template>
                    <template #item.sourceAmount="{ item }">
                        <span :class="{ 'text-expense': item.type === TransactionType.Expense, 'text-income': item.type === TransactionType.Income }">{{ getDisplaySourceAmount(item) }}</span>
                        <v-icon class="icon-with-direction mx-1" size="13" :icon="mdiArrowRight" v-if="item.type === TransactionType.Transfer && item.sourceAccountId !== item.destinationAccountId && getDisplaySourceAmount(item) !== getDisplayDestinationAmount(item)"></v-icon>
                        <span v-if="item.type === TransactionType.Transfer && item.sourceAccountId !== item.destinationAccountId && getDisplaySourceAmount(item) !== getDisplayDestinationAmount(item)">{{ getDisplayDestinationAmount(item) }}</span>
                        <v-tooltip activator="parent" v-if="!item.hideAmount && ((item.type !== TransactionType.Transfer && item.sourceAccount?.currency !== defaultCurrency) || (item.type === TransactionType.Transfer && item.sourceAccount?.currency !== defaultCurrency && item.destinationAccount?.currency !== defaultCurrency))">
                            <span>{{ getDisplaySourceAmount(item, true) }}</span>
                            <v-icon class="icon-with-direction mx-1" size="13" :icon="mdiArrowRight" v-if="item.type === TransactionType.Transfer && item.sourceAccount?.id !== item.destinationAccount?.id && item.sourceAccount?.currency !== item.destinationAccount?.currency && item.sourceAmount !== item.destinationAmount"></v-icon>
                            <span v-if="item.type === TransactionType.Transfer && item.sourceAccount?.id !== item.destinationAccount?.id && item.sourceAccount?.currency !== item.destinationAccount?.currency && item.sourceAmount !== item.destinationAmount">{{ getDisplayDestinationAmount(item, true) }}</span>
                        </v-tooltip>
                    </template>
                    <template #item.sourceAccountName="{ item }">
                        <div class="d-flex align-center">
                            <span v-if="item.sourceAccount">{{ item.sourceAccount?.name }}</span>
                            <v-icon class="icon-with-direction mx-1" size="13" :icon="mdiArrowRight" v-if="item.type === TransactionType.Transfer"></v-icon>
                            <span v-if="item.type === TransactionType.Transfer && item.destinationAccount">{{ item.destinationAccount?.name }}</span>
                        </div>
                    </template>
                    <template #item.accountBalance="{ item }">
                        <span>{{ getDisplayAccountBalance(item) }}</span>
                        <v-tooltip activator="parent" v-if="currentAccountCurrency !== defaultCurrency">
                            <span>{{ getDisplayAccountBalance(item, true) }}</span>
                        </v-tooltip>
                    </template>
                    <template #item.operation="{ item }">
                        <v-btn density="compact" variant="text" color="default" :disabled="loading || updatingLastReconciledTime || item.type === TransactionType.ModifyBalance"
                               @click="showTransaction(item)">
                            {{ tt('View') }}
                        </v-btn>
                    </template>
                    <template #no-data>
                        <div class="d-flex flex-column gap-1 mt-2 mb-4" v-if="loading && (!reconciliationStatements || !reconciliationStatements.transactions || !reconciliationStatements.transactions.length)">
                            <v-skeleton-loader class="skeleton-no-margin mt-3 mb-2" type="text" :loading="true"
                                               :key="idx" v-for="idx in [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]"></v-skeleton-loader>
                        </div>
                        <div class="my-5" v-else>
                            {{ tt('No transaction data') }}
                        </div>
                    </template>
                    <template #bottom></template>
                </v-data-table>

                <div class="reconciliation-statement-chart-container d-flex flex-grow-1 pa-4" v-if="showAccountBalanceTrendsCharts">
                    <account-balance-trends-chart
                        :type="chartType"
                        :date-aggregation-type="chartDataDateAggregationType"
                        :timezone-used-for-date-range="timezoneUsedForDateRange"
                        :fiscal-year-start="fiscalYearStart"
                        :items="[]"
                        :legend-name="isCurrentLiabilityAccount ? tt('Account Outstanding Balance') : tt('Account Balance')"
                        :account="currentAccount"
                        :statement-date="currentAccountStatementDate"
                        :skeleton="true"
                        v-if="showAccountBalanceTrendsCharts && loading"
                    />

                    <account-balance-trends-chart
                        :type="chartType"
                        :date-aggregation-type="chartDataDateAggregationType"
                        :timezone-used-for-date-range="timezoneUsedForDateRange"
                        :fiscal-year-start="fiscalYearStart"
                        :items="reconciliationStatements?.transactions"
                        :legend-name="isCurrentLiabilityAccount ? tt('Account Outstanding Balance') : tt('Account Balance')"
                        :account="currentAccount"
                        :statement-date="currentAccountStatementDate"
                        v-if="showAccountBalanceTrendsCharts && !loading"
                    />
                </div>
            </template>

            <template #footer v-if="!showAccountBalanceTrendsCharts && (loading || (reconciliationStatements && reconciliationStatements.transactions && reconciliationStatements.transactions.length))">
                <div class="title-and-toolbar d-flex w-100 text-body-large align-center text-no-wrap">
                    <span>{{ tt('Total Transactions') }}</span>
                    <span v-if="loading">
                        <v-skeleton-loader class="skeleton-no-margin ms-3" type="text" style="width: 80px" :loading="true"></v-skeleton-loader>
                    </span>
                    <span class="ms-2" v-else-if="!loading">
                        {{ formatNumberToLocalizedNumerals(reconciliationStatements?.transactions.length ?? 0) }}
                    </span>
                    <v-spacer/>
                    <span v-if="reconciliationStatements && reconciliationStatements.transactions && reconciliationStatements.transactions.length > 10">
                        {{ tt('Transactions Per Page') }}
                    </span>
                    <v-select class="ms-2" density="compact" max-width="100"
                              item-title="name"
                              item-value="value"
                              :disabled="loading"
                              :items="reconciliationStatementsTablePageOptions"
                              v-model="countPerPage"
                              v-if="reconciliationStatements && reconciliationStatements.transactions && reconciliationStatements.transactions.length > 10"
                    />
                    <pagination-buttons density="comfortable"
                                        :disabled="loading"
                                        :totalPageCount="totalPageCount"
                                        v-model="currentPage"
                                        v-if="reconciliationStatements && reconciliationStatements.transactions && reconciliationStatements.transactions.length > 10">
                    </pagination-buttons>
                </div>
            </template>
        </one-column-dialog-layout>
    </v-dialog>

    <amount-input-dialog ref="amountInputDialog" />
    <edit-dialog ref="editDialog" :type="TransactionEditPageType.Transaction" />
</template>

<script setup lang="ts">
import OneColumnDialogLayout from '@/components/desktop/OneColumnDialogLayout.vue';
import PaginationButtons from '@/components/desktop/PaginationButtons.vue';
import AmountInputDialog from '@/components/desktop/AmountInputDialog.vue';
import EditDialog from '@/views/desktop/transactions/list/dialogs/EditDialog.vue';
import { TransactionEditPageType } from '@/views/base/transactions/TransactionEditPageBase.ts';

import { ref, computed, useTemplateRef, watch } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { useReconciliationStatementPageBase } from '@/views/base/accounts/ReconciliationStatementPageBase.ts';

import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionsStore } from '@/stores/transaction.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import type { NameNumeralValue } from '@/core/base.ts';
import { type BigDecimal, DecimalSeparator } from '@/core/numeral.ts';
import { TimezoneTypeForStatistics } from '@/core/timezone.ts';
import { TransactionType } from '@/core/transaction.ts';
import { AccountBalanceTrendChartType, ChartDateAggregationType } from '@/core/statistics.ts';
import { KnownFileType } from '@/core/file.ts';

import { DEFAULT_PAGE_COUNTS } from '@/consts/page.ts';
import { TRANSACTION_MIN_AMOUNT, TRANSACTION_MAX_AMOUNT } from '@/consts/transaction.ts'

import { Transaction, type TransactionReconciliationStatementResponseItem } from '@/models/transaction.ts';

import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import { getCurrentUnixTime } from '@/lib/datetime.ts';
import { getCategoryIconType } from '@/lib/icon.ts';
import { startDownloadFile } from '@/lib/ui/common.ts';
import { focusTableScrollContainer } from '@/lib/ui/desktop.ts';

import {
    extendMdiSemicolon
} from '@/exticons/desktop/extend_mdi_icons.ts';
import {
    mdiRefresh,
    mdiArrowRight,
    mdiTuneVertical,
    mdiDotsVertical,
    mdiCheck,
    mdiChartBar,
    mdiChartAreasplineVariant,
    mdiChartWaterfall,
    mdiCalendarTodayOutline,
    mdiCalendarMonthOutline,
    mdiCalendarTextOutline,
    mdiHomeClockOutline,
    mdiInvoiceTextClockOutline,
    mdiLayersTripleOutline,
    mdiInvoiceTextPlusOutline,
    mdiInvoiceTextEditOutline,
    mdiComma,
    mdiKeyboardTab,
    mdiPencilBoxOutline
} from '@mdi/js';

type OneColumnDialogLayoutType = InstanceType<typeof OneColumnDialogLayout>;
type AmountInputDialogType = InstanceType<typeof AmountInputDialog>;
type EditDialogType = InstanceType<typeof EditDialog>;

const emit = defineEmits<{
    (e: 'update:last-reconciled-time', newLastReconciledTime: number): void;
    (e: 'error', message: string): void;
}>();

const {
    tt,
    formatRange,
    getCurrentDecimalSeparator,
    formatNumberToLocalizedNumerals,
    getTablePageOptions
} = useI18n();

const {
    accountId,
    startTime,
    endTime,
    reconciliationStatements,
    chartDataDateAggregationType,
    timezoneUsedForDateRange,
    fiscalYearStart,
    defaultCurrency,
    allChartTypes,
    allDateAggregationTypes,
    allTimezoneTypesUsedForDateRange,
    currentAccount,
    currentAccountCurrency,
    currentAccountStatementDate,
    isCurrentLiabilityAccount,
    canUpdateAccountCloseBalance,
    newLastReconciledTime,
    exportFileName,
    displayStartDateTime,
    displayEndDateTime,
    displayTotalInflows,
    displayTotalInflowsInDefaultCurrency,
    displayTotalOutflows,
    displayTotalOutflowsInDefaultCurrency,
    displayTotalBalance,
    displayTotalBalanceInDefaultCurrency,
    displayOpeningBalance,
    displayOpeningBalanceInDefaultCurrency,
    displayClosingBalance,
    displayClosingBalanceInDefaultCurrency,
    updatePageOpenTime,
    isReconciliationStatementsResponseEquals,
    setReconciliationStatements,
    getDisplayTransactionType,
    getDisplayDateTime,
    isSameAsDefaultTimezoneOffsetMinutes,
    getDisplayTimezone,
    getDisplayTimeInDefaultTimezone,
    getDisplaySourceAmount,
    getDisplayDestinationAmount,
    getDisplayAccountBalance,
    getExportedData
} = useReconciliationStatementPageBase();

const accountsStore = useAccountsStore();
const transactionCategoriesStore = useTransactionCategoriesStore();
const transactionsStore = useTransactionsStore();
const desktopPageStore = useDesktopPageStore();

const chartTypeIconMap = {
    [AccountBalanceTrendChartType.Column.type]: mdiChartBar,
    [AccountBalanceTrendChartType.Area.type]: mdiChartAreasplineVariant,
    [AccountBalanceTrendChartType.SmoothArea.type]: mdiChartAreasplineVariant,
    [AccountBalanceTrendChartType.Boxplot.type]: mdiChartWaterfall,
    [AccountBalanceTrendChartType.Candlestick.type]: mdiChartWaterfall,
};

const chartDataDateAggregationTypeIconMap = {
    [ChartDateAggregationType.Day.type]: mdiCalendarTodayOutline,
    [ChartDateAggregationType.Month.type]: mdiCalendarMonthOutline,
    [ChartDateAggregationType.Quarter.type]: mdiLayersTripleOutline,
    [ChartDateAggregationType.Year.type]: mdiLayersTripleOutline,
    [ChartDateAggregationType.FiscalYear.type]: mdiLayersTripleOutline,
    [ChartDateAggregationType.BillingCycle.type]: mdiCalendarTextOutline,
};

const timezoneTypeIconMap = {
    [TimezoneTypeForStatistics.ApplicationTimezone.type]: mdiHomeClockOutline,
    [TimezoneTypeForStatistics.TransactionTimezone.type]: mdiInvoiceTextClockOutline
};

let rejectFunc: ((reason?: unknown) => void) | null = null;

const dialogLayout = useTemplateRef<OneColumnDialogLayoutType>('dialogLayout');
const amountInputDialog = useTemplateRef<AmountInputDialogType>('amountInputDialog');
const editDialog = useTemplateRef<EditDialogType>('editDialog');

const showState = ref<boolean>(false);
const loading = ref<boolean>(false);
const updatingLastReconciledTime = ref<boolean>(false);
const currentPage = ref<number>(1);
const countPerPage = ref<number>(10);
const showAccountBalanceTrendsCharts = ref<boolean>(false);
const chartType = ref<number>(AccountBalanceTrendChartType.Default.type);
const transactionListDialogHeight = ref<number>(0);

const useCommaDecimalSeparator = computed<boolean>(() => getCurrentDecimalSeparator() === DecimalSeparator.Comma.symbol);
const reconciliationStatementsTablePageOptions = computed<NameNumeralValue[]>(() => getTablePageOptions(DEFAULT_PAGE_COUNTS, reconciliationStatements.value?.transactions.length, true, false));
const preserveDialogHeight = computed<boolean>(() => showAccountBalanceTrendsCharts.value && transactionListDialogHeight.value > 0);

const totalPageCount = computed<number>(() => {
    if (!reconciliationStatements.value || !reconciliationStatements.value.transactions || reconciliationStatements.value.transactions.length < 1) {
        return 1;
    }

    const count = reconciliationStatements.value.transactions.length;
    return Math.ceil(count / countPerPage.value);
});

const dataTableHeaders = computed<object[]>(() => {
    const headers: object[] = [];
    const accountBalanceName = isCurrentLiabilityAccount.value ? 'Account Outstanding Balance' : 'Account Balance';

    headers.push({ key: 'time', value: 'time', title: tt('Transaction Time'), sortable: true, nowrap: true });
    headers.push({ key: 'type', value: 'type', title: tt('Type'), sortable: true, nowrap: true });
    headers.push({ key: 'categoryName', value: 'categoryName', title: tt('Category'), sortable: true, nowrap: true });
    headers.push({ key: 'sourceAmount', value: 'sourceAmount', title: tt('Amount'), sortable: true, nowrap: true });
    headers.push({ key: 'sourceAccountName', value: 'sourceAccountName', title: tt('Account'), sortable: true, nowrap: true });
    headers.push({ key: 'accountBalance', value: 'accountBalance', title: tt(accountBalanceName), sortable: true, nowrap: true });
    headers.push({ key: 'name', value: 'name', title: tt('Transaction Name'), sortable: true, nowrap: true });
    headers.push({ key: 'comment', value: 'comment', title: tt('Description'), sortable: true, nowrap: true });
    headers.push({ key: 'operation', title: tt('Operation'), sortable: false, nowrap: true, align: 'center' });
    return headers;
});

function getTransactionTypeColor(transaction: TransactionReconciliationStatementResponseItem): string | undefined {
    if (transaction.type === TransactionType.ModifyBalance) {
        return 'secondary';
    } else if (transaction.type === TransactionType.Income) {
        return undefined;
    } else if (transaction.type === TransactionType.Expense) {
        return undefined;
    } else if (transaction.type === TransactionType.Transfer) {
        return 'primary';
    } else {
        return 'default';
    }
}

function open(options: { accountId: string, startTime: number, endTime: number }): Promise<void> {
    updatePageOpenTime();
    accountId.value = options.accountId;
    startTime.value = options.startTime;
    endTime.value = options.endTime;
    reconciliationStatements.value = undefined;
    currentPage.value = 1;
    countPerPage.value = 10;
    showAccountBalanceTrendsCharts.value = false;
    chartType.value = AccountBalanceTrendChartType.Default.type;
    chartDataDateAggregationType.value = ChartDateAggregationType.Day.type;
    timezoneUsedForDateRange.value = TimezoneTypeForStatistics.ApplicationTimezone.type;
    showState.value = true;
    loading.value = true;

    Promise.all([
        accountsStore.loadAllAccounts({ force: false }),
        transactionCategoriesStore.loadAllCategories({ force: false })
    ]).then(() => {
        return transactionsStore.getReconciliationStatements({
            accountId: options.accountId,
            startTime: options.startTime,
            endTime: options.endTime
        });
    }).then(result => {
        setReconciliationStatements(result);
        loading.value = false;
    }).catch(error => {
        loading.value = false;

        if (!error.processed) {
            emit('error', error);
            showState.value = false;
        }
    });

    return new Promise<void>((resolve, reject) => {
        rejectFunc = reject;
    });
}

function reload(force: boolean): void {
    loading.value = true;

    transactionsStore.getReconciliationStatements({
        accountId: accountId.value,
        startTime: startTime.value,
        endTime: endTime.value
    }).then(result => {
        if (force) {
            if (isReconciliationStatementsResponseEquals(result)) {
                desktopPageStore.addToast('Data is up to date');
            } else {
                desktopPageStore.addToast('Data has been updated');
            }
        }

        setReconciliationStatements(result);
        loading.value = false;
    }).catch(error => {
        loading.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    })
}

function addTransaction(): void {
    editDialog.value?.open({
        accountId: accountId.value
    }).then(result => {
        if (result && result.message) {
            desktopPageStore.addToast(result.message);
        }

        reload(false);
    }).catch(error => {
        if (error) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function updateClosingBalance(): void {
    let currentClosingBalance: BigDecimal = reconciliationStatements.value?.closingBalance ?? BIG_DECIMAL_ZERO;

    if (isCurrentLiabilityAccount.value) {
        currentClosingBalance = currentClosingBalance.negate();
    }

    if (!currentClosingBalance.between(TRANSACTION_MIN_AMOUNT, TRANSACTION_MAX_AMOUNT)) {
        desktopPageStore.addErrorToast('Numeric Overflow');
        return;
    }

    amountInputDialog.value?.open({
        title: 'Update Closing Balance',
        text: 'Please enter the new closing balance for this account',
        inputLabel: 'Closing Balance',
        inputPlaceholder: 'Closing Balance',
        currency: currentAccountCurrency.value,
        initAmount: currentClosingBalance.toSafeIntegerNumber()
    }).then(newClosingBalance => {
        if (!newClosingBalance) {
            return;
        }

        const currentUnixTime = getCurrentUnixTime();
        let newTransactionTime: number | undefined = undefined;

        if (endTime.value > 0 && endTime.value < currentUnixTime) {
            newTransactionTime = endTime.value;
        } else if (currentUnixTime < startTime.value) {
            newTransactionTime = startTime.value;
        }

        let newTransactionType: TransactionType = isCurrentLiabilityAccount.value ? TransactionType.Expense : TransactionType.Income;
        let newTransactionAmount: BigDecimal = parseBigDecimal(newClosingBalance).subtract(currentClosingBalance);

        if (newTransactionAmount.isNegative()) {
            newTransactionType = isCurrentLiabilityAccount.value ? TransactionType.Income : TransactionType.Expense;
            newTransactionAmount = newTransactionAmount.negate();
        }

        if (!newTransactionAmount.between(TRANSACTION_MIN_AMOUNT, TRANSACTION_MAX_AMOUNT)) {
            desktopPageStore.addErrorToast('Numeric Overflow');
            return;
        }

        editDialog.value?.open({
            time: newTransactionTime,
            type: newTransactionType,
            amount: newTransactionAmount.toSafeIntegerNumber(),
            accountId: accountId.value,
            noTransactionDraft: true
        }).then(result => {
            if (result && result.message) {
                desktopPageStore.addToast(result.message);
            }

            reload(false);
        }).catch(error => {
            if (error) {
                desktopPageStore.addErrorToast(error);
            }
        });
    });
}

function exportReconciliationStatements(fileType: KnownFileType): void {
    if (!reconciliationStatements.value || !reconciliationStatements.value.transactions || reconciliationStatements.value.transactions.length < 1) {
        return;
    }

    const exportedData = getExportedData(fileType);
    startDownloadFile(fileType.formatFileName(exportFileName.value), fileType.createBlob(exportedData));
}

function showTransaction(transaction: TransactionReconciliationStatementResponseItem): void {
    if (transaction.type === TransactionType.ModifyBalance) {
        return;
    }

    editDialog.value?.open({
        id: transaction.id,
        currentTransaction: Transaction.of(transaction)
    }).then(result => {
        if (result && result.message) {
            desktopPageStore.addToast(result.message);
        }

        reload(false);
    }).catch(error => {
        if (error) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function updateLastReconciledTime(): void {
    if (!newLastReconciledTime.value) {
        return;
    }

    const reconciledTime: number = newLastReconciledTime.value;
    updatingLastReconciledTime.value = true;

    accountsStore.updateAccountLastReconciledTime(accountId.value, reconciledTime).then(() => {
        updatingLastReconciledTime.value = false;
        desktopPageStore.addToast('Last reconciled time have been updated');
        emit('update:last-reconciled-time', reconciledTime);
    }).catch(error => {
        updatingLastReconciledTime.value = false;

        if (error) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function close(): void {
    rejectFunc?.();
    showState.value = false;
}

watch(showAccountBalanceTrendsCharts, (showCharts) => {
    if (!showCharts) {
        return;
    }

    const dialogCard = dialogLayout.value?.$el;

    if (dialogCard instanceof HTMLElement) {
        transactionListDialogHeight.value = dialogCard.getBoundingClientRect().height;
    }
}, { flush: 'sync' });

defineExpose({
    open
});
</script>

<style>
.reconciliation-statement-dialog-layout {
    min-height: min(max(var(--reconciliation-statement-dialog-height), 581px), calc(100dvh - 48px));

    .reconciliation-statement-dialog-content {
        min-height: 0;
        overflow-y: hidden !important;

        .v-table.reconciliation-statement-table {
            min-height: 0;
            flex: 1 1 auto;

            > .v-table__wrapper > table {
                th:not(:nth-last-child(2)),
                td:not(:nth-last-child(2)) {
                    width: auto !important;
                    white-space: nowrap;
                }

                th:nth-last-child(2),
                td:nth-last-child(2) {
                    width: 100% !important;
                }
            }
        }

        .reconciliation-statement-chart-container > .account-balance-trends-chart-container {
            flex: 1 1 auto;
            height: auto !important;
            min-height: 422px;
        }
    }
}
</style>
