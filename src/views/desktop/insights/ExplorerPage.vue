<template>
    <main-page-layout>
        <template #nav-items>
            <div class="mb-2">
                <btn-vertical-group :disabled="loading || updating || isCustomChartAIGenerating || isCurrentDataTableEditable" :buttons="allTabs" v-model="activeTab" />
            </div>
            <v-divider class="my-2" />
            <div class="insights-explorer-list">
                <li class="nav-link" key="new">
                    <a class="d-flex align-center cursor-pointer"
                       :class="{ 'router-link-active router-link-exact-active': !currentExploration.id, 'disabled': loading || updating || isCustomChartAIGenerating || isCurrentDataTableEditable }"
                       @click="createNewExploration">
                        <span class="nav-item-title text-truncate">{{ tt('New Exploration') }}</span>
                    </a>
                </li>
                <li class="nav-link" :key="exploration.id" v-for="exploration in allVisibleExplorations">
                    <a class="d-flex align-center cursor-pointer"
                       :class="{ 'router-link-active router-link-exact-active': currentExploration.id === exploration.id, 'disabled': loading || updating || isCustomChartAIGenerating || isCurrentDataTableEditable }"
                       @click="loadExploration(exploration.id)">
                        <span class="nav-item-title text-truncate">{{ exploration.name || tt('Untitled Exploration') }}</span>
                    </a>
                </li>
                <template v-if="loading && (!allVisibleExplorations || allVisibleExplorations.length < 1)">
                    <v-skeleton-loader class="skeleton-no-margin mx-3 mt-h1 py-3" type="text"
                                       :key="itemIdx" :loading="true" v-for="itemIdx in [ 1, 2, 3, 4, 5 ]"></v-skeleton-loader>
                </template>
            </div>
        </template>

        <template #content>
            <v-card min-height="800" :class="{ 'd-flex flex-column': activeTab === 'chart' }">
                <template #title>
                    <div class="title-and-toolbar d-flex align-center">
                        <span>{{ tt('Insights Explorer') }}</span>
                        <v-btn-group class="ms-4" color="default" density="comfortable" variant="outlined" divided>
                            <v-btn class="button-icon-with-direction" :icon="mdiArrowLeft"
                                   :aria-label="tt('Previous Period')" :disabled="loading || updating || isCustomChartAIGenerating || !canShiftDateRange || isCurrentDataTableEditable"
                                   @click="shiftDateRange(-1)"/>
                            <v-menu location="bottom" max-height="500">
                                <template #activator="{ props }">
                                    <v-btn :disabled="loading || updating || isCustomChartAIGenerating || isCurrentDataTableEditable"
                                           v-bind="props">{{ displayQueryDateRangeName }}</v-btn>
                                </template>
                                <v-list :selected="[currentFilter.dateRangeType]">
                                    <v-list-item :key="dateRange.type" :value="dateRange.type"
                                                 :append-icon="(currentFilter.dateRangeType === dateRange.type ? mdiCheck : undefined)"
                                                 v-for="dateRange in allDateRanges">
                                        <v-list-item-title class="cursor-pointer"
                                                           @click="setDateFilter(dateRange.type)">
                                            <div class="d-flex align-center">
                                                <span>{{ dateRange.displayName }}</span>
                                            </div>
                                            <div class="statistics-custom-datetime-range smaller" v-if="dateRange.isUserCustomRange && currentFilter.dateRangeType === dateRange.type && !!currentFilter.startTime && !!currentFilter.endTime">
                                                <span>{{ displayQueryStartTime }}</span>
                                                <span>&nbsp;-&nbsp;</span>
                                                <br/>
                                                <span>{{ displayQueryEndTime }}</span>
                                            </div>
                                        </v-list-item-title>
                                    </v-list-item>
                                </v-list>
                            </v-menu>
                            <v-btn class="button-icon-with-direction" :icon="mdiArrowRight"
                                   :aria-label="tt('Next Period')" :disabled="loading || updating || isCustomChartAIGenerating || !canShiftDateRange || isCurrentDataTableEditable"
                                   @click="shiftDateRange(1)"/>
                        </v-btn-group>

                        <v-btn density="compact" color="default" variant="text" class="ms-2"
                               :aria-label="tt('Refresh')" :icon="true" :loading="loading" :disabled="updating || isCustomChartAIGenerating" @click="reload(true)">
                            <template #loader>
                                <v-progress-circular indeterminate size="20"/>
                            </template>
                            <v-icon :icon="mdiRefresh" size="24" />
                            <v-tooltip activator="parent">{{ tt('Refresh') }}</v-tooltip>
                        </v-btn>
                        <v-btn density="compact" color="default" variant="text" class="ms-2"
                               :aria-label="tt('AI Generate Chart Code')" :icon="true" :disabled="loading || updating || isCustomChartInAIMode"
                               v-if="activeTab === 'chart' && currentExploration.chartType === TransactionExplorerChartTypeValue.Custom && isInsightsExplorerCodingAssistantEnabled()"
                               @click="explorerChartTab?.switchToAIChartMode()">
                            <v-icon :icon="mdiMagicStaff" size="20" />
                            <v-tooltip activator="parent">{{ tt('AI Generate Chart Code') }}</v-tooltip>
                        </v-btn>
                        <v-spacer/>
                        <v-btn class="ms-3"
                               :color="isCurrentExplorationModified ? 'primary' : 'default'"
                               :variant="isCurrentExplorationModified ? 'flat' : 'outlined'"
                               :disabled="loading || updating || isCustomChartAIGenerating || isCurrentDataTableEditable" @click="saveExploration(false)">
                            {{ tt('Save Exploration') }}
                            <v-progress-circular indeterminate size="22" class="ms-2" v-if="updating"></v-progress-circular>
                            <v-menu activator="parent" :open-on-hover="true">
                                <v-list>
                                    <v-list-item @click="saveExploration(true)">
                                        <v-list-item-title>{{ tt('Save As New Exploration') }}</v-list-item-title>
                                    </v-list-item>
                                    <v-list-item @click="restoreExploration()" v-if="currentExploration.id">
                                        <v-list-item-title>{{ tt('Restore to Last Saved') }}</v-list-item-title>
                                    </v-list-item>
                                </v-list>
                            </v-menu>
                        </v-btn>
                        <v-btn density="comfortable" color="default" variant="text" class="ms-2"
                               :aria-label="tt('More')" :disabled="loading || updating || isCustomChartAIGenerating" :icon="true">
                            <v-icon :icon="mdiDotsVertical" />
                            <v-menu activator="parent">
                                <v-list>
                                    <template v-if="activeTab === 'query'">
                                        <v-list-subheader class="text-body-small"
                                                          :title="tt('Save Date Range with Exploration')"/>
                                        <v-list-item :prepend-icon="mdiCalendarCheckOutline"
                                                     :append-icon="(currentExploration.dateRangeType !== undefined ? mdiCheck : undefined)"
                                                     :title="tt('Enabled')"
                                                     @click="setSaveDateRange(true)"></v-list-item>
                                        <v-list-item :prepend-icon="mdiCalendarRemoveOutline"
                                                     :append-icon="(currentExploration.dateRangeType === undefined ? mdiCheck : undefined)"
                                                     :title="tt('Disabled')"
                                                     @click="setSaveDateRange(false)"></v-list-item>
                                        <v-divider class="my-2"/>
                                        <v-list-subheader class="text-body-small"
                                                          :title="tt('Timezone Used for Date Range')"/>
                                        <v-list-item :key="timezoneType.type" :value="timezoneType.type"
                                                     :prepend-icon="timezoneTypeIconMap[timezoneType.type]"
                                                     :append-icon="(currentExploration.timezoneUsedForDateRange === timezoneType.type ? mdiCheck : undefined)"
                                                     :title="timezoneType.displayName"
                                                     v-for="timezoneType in allTimezoneTypesUsedForDateRange"
                                                     @click="currentExploration.timezoneUsedForDateRange = timezoneType.type"></v-list-item>
                                        <v-divider class="my-2"/>
                                        <v-list-item :prepend-icon="mdiApplicationImport"
                                                     :title="tt('Import Queries')"
                                                     :disabled="loading || updating"
                                                     @click="importQueries"></v-list-item>
                                        <v-list-item :prepend-icon="mdiApplicationExport"
                                                     :title="tt('Export Queries')"
                                                     :disabled="loading || updating"
                                                     @click="exportQueries"></v-list-item>
                                        <v-divider class="my-2"/>
                                    </template>

                                    <template v-if="activeTab === 'table'">
                                        <v-list-item :prepend-icon="mdiTableEdit"
                                                     :title="tt('Enter Edit Mode')"
                                                     :disabled="loading || updating || filteredTransactionsInDataTable.length < 1"
                                                     @click="isCurrentDataTableEditable = true"
                                                     v-if="!isCurrentDataTableEditable"></v-list-item>
                                        <v-list-item :prepend-icon="mdiTableCheck"
                                                     :title="tt('Exit Edit Mode')"
                                                     :disabled="loading || updating"
                                                     @click="isCurrentDataTableEditable = false"
                                                     v-if="isCurrentDataTableEditable"></v-list-item>
                                        <v-divider class="my-2" v-if="!isCurrentDataTableEditable"/>
                                    </template>

                                    <template v-if="(activeTab === 'table' && !isCurrentDataTableEditable) || (activeTab === 'chart' && currentExploration.chartType !== TransactionExplorerChartTypeValue.MapHeatmap && currentExploration.chartType !== TransactionExplorerChartTypeValue.Custom)">
                                        <v-list-item :prepend-icon="mdiExport"
                                                     :title="tt('Export Results')"
                                                     :disabled="loading || updating || (activeTab === 'table' && (!filteredTransactionsInDataTable || filteredTransactionsInDataTable.length < 1))"
                                                     @click="exportResults"></v-list-item>
                                        <v-divider class="my-2" />
                                    </template>

                                    <template v-if="currentExploration.id && !isCurrentDataTableEditable">
                                        <v-list-item :prepend-icon="mdiPencilOutline" @click="setExplorationName">
                                            <v-list-item-title>{{ tt('Rename Exploration') }}</v-list-item-title>
                                        </v-list-item>
                                        <v-list-item :prepend-icon="mdiEyeOffOutline" @click="hideExploration(true)" v-if="!currentExploration.hidden">
                                            <v-list-item-title>{{ tt('Hide Exploration') }}</v-list-item-title>
                                        </v-list-item>
                                        <v-list-item :prepend-icon="mdiEyeOutline" @click="hideExploration(false)" v-if="currentExploration.hidden">
                                            <v-list-item-title>{{ tt('Unhide Exploration') }}</v-list-item-title>
                                        </v-list-item>
                                        <v-list-item :prepend-icon="mdiDeleteOutline" @click="removeExploration">
                                            <v-list-item-title>{{ tt('Delete Exploration') }}</v-list-item-title>
                                        </v-list-item>
                                        <v-divider class="my-2"/>
                                    </template>

                                    <v-list-item :prepend-icon="mdiSort"
                                                 :disabled="!allExplorations || allExplorations.length < 2"
                                                 :title="tt('Change Exploration Display Order')"
                                                 @click="showChangeExplorerDisplayOrderDialog"
                                                 v-if="!isCurrentDataTableEditable"></v-list-item>
                                </v-list>
                            </v-menu>
                        </v-btn>
                    </div>
                </template>

                <v-window class="d-flex flex-grow-1 disable-tab-transition w-100-window-container" v-model="activeTab">
                    <v-window-item value="query">
                        <explorer-query-tab :loading="loading" :disabled="loading || updating || isCustomChartAIGenerating" />
                    </v-window-item>
                    <v-window-item value="table">
                        <explorer-data-table-tab ref="explorerDataTableTab"
                                                 :loading="loading" :disabled="loading || updating || isCustomChartAIGenerating"
                                                 @click:transaction="onShowTransaction"
                                                 v-if="!isCurrentDataTableEditable" />
                        <explorer-editable-data-table-tab ref="explorerEditableDataTableTab"
                                                          :loading="loading" :disabled="loading || updating || isCustomChartAIGenerating"
                                                          @click:transaction="onShowTransaction"
                                                          @update:transactions="onUpdateTransactions"
                                                          v-if="isCurrentDataTableEditable" />
                    </v-window-item>
                    <v-window-item value="chart" :class="{ 'd-flex flex-column flex-grow-1': activeTab === 'chart' }">
                        <explorer-chart-tab ref="explorerChartTab"
                                            :active="activeTab === 'chart'"
                                            :loading="loading" :disabled="loading || updating"
                                            @click:transaction="onShowTransaction" />
                    </v-window-item>
                </v-window>
            </v-card>
        </template>
    </main-page-layout>

    <date-range-selection-dialog :title="tt('Custom Date Range')"
                                 :min-time="currentFilter.startTime"
                                 :max-time="currentFilter.endTime"
                                 v-model:show="showCustomDateRangeDialog"
                                 @dateRange:change="setCustomDateFilter"
                                 @error="onShowDateRangeError" />

    <explorer-change-display-order-dialog ref="explorerChangeDisplayOrderDialog" />
    <edit-dialog ref="editDialog" :type="TransactionEditPageType.Transaction" />
    <json-import-dialog ref="queryImportDialog" :title="tt('Import Queries')" :sample-json="sampleQueryJson" :on-import="onImportQueries" />
    <json-export-dialog ref="queryExportDialog" :title="tt('Export Queries')" :file-name="queryExportFileName" />
    <data-export-dialog ref="dataExportDialog" />

    <rename-dialog ref="renameDialog"
                   :default-title="tt('Rename Exploration')"
                   :label="tt('Exploration Name')" :placeholder="tt('Exploration Name')" />
    <confirm-dialog ref="confirmDialog"/>
</template>

<script setup lang="ts">
import RenameDialog from '@/components/desktop/RenameDialog.vue';
import ConfirmDialog from '@/components/desktop/ConfirmDialog.vue';
import DataExportDialog from '@/components/desktop/DataExportDialog.vue';
import JsonImportDialog from '@/components/desktop/JsonImportDialog.vue';
import JsonExportDialog from '@/components/desktop/JsonExportDialog.vue';
import ExplorerQueryTab from '@/views/desktop/insights/tabs/ExplorerQueryTab.vue';
import ExplorerDataTableTab from '@/views/desktop/insights/tabs/ExplorerDataTableTab.vue';
import ExplorerEditableDataTableTab from '@/views/desktop/insights/tabs/ExplorerEditableDataTableTab.vue';
import ExplorerChartTab from '@/views/desktop/insights/tabs/ExplorerChartTab.vue';
import ExplorerChangeDisplayOrderDialog from '@/views/desktop/insights/dialogs/ExplorerChangeDisplayOrderDialog.vue';
import EditDialog from '@/views/desktop/transactions/list/dialogs/EditDialog.vue';

import { ref, computed, useTemplateRef, watch } from 'vue';
import { useRouter, onBeforeRouteUpdate } from 'vue-router';

import { useI18n } from '@/locales/helpers.ts';
import { TransactionEditPageType } from '@/views/base/transactions/TransactionEditPageBase.ts';

import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useTransactionCategoriesStore } from '@/stores/transactionCategory.ts';
import { useTransactionTagsStore } from '@/stores/transactionTag.ts';
import { type TransactionExplorerPartialFilter, type TransactionExplorerFilter, useExplorersStore } from '@/stores/explorer.ts';
import { useDesktopPageStore } from '@/stores/desktopPage.ts';

import type { TypeAndDisplayName } from '@/core/base.ts';
import { type WeekDayValue, type LocalizedDateRange, DateRangeScene, DateRange } from '@/core/datetime.ts';
import { TimezoneTypeForStatistics } from '@/core/timezone.ts';
import { TransactionExplorerChartTypeValue } from '@/core/explorer.ts';
import { KnownErrorCode } from '@/consts/api.ts';

import { type TransactionInsightDataItem, Transaction } from '@/models/transaction.ts';
import { InsightsExplorerBasicInfo, InsightsExplorer, TransactionExplorerQuery } from '@/models/explorer.ts';

import {
    parseDateTimeFromUnixTime,
    getShiftedDateRangeAndDateType,
    getDateTypeByDateRange,
    getDateRangeByDateType
} from '@/lib/datetime.ts';

import { isDefined, isObject, isArray, isEquals, isTextualUUID } from '@/lib/common.ts';
import { generateRandomUUID } from '@/lib/misc.ts';
import { isInsightsExplorerCodingAssistantEnabled } from '@/lib/server_settings.ts';
import logger from '@/lib/logger.ts';

import {
    mdiArrowLeft,
    mdiArrowRight,
    mdiCheck,
    mdiRefresh,
    mdiMagicStaff,
    mdiDotsVertical,
    mdiCalendarCheckOutline,
    mdiCalendarRemoveOutline,
    mdiPencilOutline,
    mdiEyeOutline,
    mdiEyeOffOutline,
    mdiDeleteOutline,
    mdiSort,
    mdiHomeClockOutline,
    mdiInvoiceTextClockOutline,
    mdiApplicationImport,
    mdiApplicationExport,
    mdiExport,
    mdiTableEdit,
    mdiTableCheck
} from '@mdi/js';

interface InsightsExplorerProps {
    initId?: string;
    initActiveTab?: string,
    initDateRangeType?: string,
    initStartTime?: string,
    initEndTime?: string,
}

const props = defineProps<InsightsExplorerProps>();

type ExplorerPageTabType = 'query' | 'table' | 'chart';

type RenameDialogType = InstanceType<typeof RenameDialog>;
type ConfirmDialogType = InstanceType<typeof ConfirmDialog>;
type DataExportDialogType = InstanceType<typeof DataExportDialog>;
type JsonImportDialogType = InstanceType<typeof JsonImportDialog>;
type JsonExportDialogType = InstanceType<typeof JsonExportDialog>;
type ExplorerDataTableTabType = InstanceType<typeof ExplorerDataTableTab>;
type ExplorerChartTabType = InstanceType<typeof ExplorerChartTab>;
type ExplorerChangeDisplayOrderDialogType = InstanceType<typeof ExplorerChangeDisplayOrderDialog>;
type EditDialogType = InstanceType<typeof EditDialog>;

const router = useRouter();
const {
    tt,
    getAllDateRanges,
    getAllTimezoneTypesUsedForStatistics,
    formatDateTimeToLongDateTime,
    formatDateRange
} = useI18n();

const userStore = useUserStore();
const accountsStore = useAccountsStore();
const transactionCategoriesStore = useTransactionCategoriesStore();
const transactionTagsStore = useTransactionTagsStore();
const explorersStore = useExplorersStore();
const desktopPageStore = useDesktopPageStore();

const timezoneTypeIconMap = {
    [TimezoneTypeForStatistics.ApplicationTimezone.type]: mdiHomeClockOutline,
    [TimezoneTypeForStatistics.TransactionTimezone.type]: mdiInvoiceTextClockOutline
};

const renameDialog = useTemplateRef<RenameDialogType>('renameDialog');
const confirmDialog = useTemplateRef<ConfirmDialogType>('confirmDialog');
const dataExportDialog = useTemplateRef<DataExportDialogType>('dataExportDialog');
const queryImportDialog = useTemplateRef<JsonImportDialogType>('queryImportDialog');
const queryExportDialog = useTemplateRef<JsonExportDialogType>('queryExportDialog');
const explorerDataTableTab = useTemplateRef<ExplorerDataTableTabType>('explorerDataTableTab');
const explorerChartTab = useTemplateRef<ExplorerChartTabType>('explorerChartTab');
const explorerChangeDisplayOrderDialog = useTemplateRef<ExplorerChangeDisplayOrderDialogType>('explorerChangeDisplayOrderDialog');
const editDialog = useTemplateRef<EditDialogType>('editDialog');

const loading = ref<boolean>(true);
const initing = ref<boolean>(true);
const updating = ref<boolean>(false);
const clientSessionId = ref<string>('');
const initExploration = ref<InsightsExplorer | null>(null);
const isCurrentDataTableEditable = ref<boolean>(false);
const activeTab = ref<ExplorerPageTabType>('query');
const showCustomDateRangeDialog = ref<boolean>(false);

const firstDayOfWeek = computed<WeekDayValue>(() => userStore.currentUserFirstDayOfWeek);
const fiscalYearStart = computed<number>(() => userStore.currentUserFiscalYearStart);

const isCustomChartInAIMode = computed<boolean>(() => explorerChartTab.value?.isInAIMode() ?? false);
const isCustomChartAIGenerating = computed<boolean>(() => explorerChartTab.value?.isAIGenerating() ?? false);

const queryExportFileName = computed<string>(() => {
    const nickname = userStore.currentUserNickname;

    if (nickname) {
        return tt('dataExport.insightsExplorerQueryFileName', {
            nickname: nickname
        });
    }

    return tt('dataExport.defaultInsightsExplorerQueryFileName');
});

const sampleQueryJson = computed<string>(() => `[
    {
        "id": "", // ${tt('sample.importInsightsExplorerQueries.queryIdDescription')}
        "name": "", // ${tt('sample.importInsightsExplorerQueries.queryNameDescription')}
        "conditions": [
            {
                "condition": { // ${tt('sample.importInsightsExplorerQueries.conditionDescription')}
                    "field": "", // ${tt('sample.importInsightsExplorerQueries.conditionFieldDescription')}
                    "operator": "", // ${tt('sample.importInsightsExplorerQueries.conditionOperatorDescription')}
                    "value": "" // ${tt('sample.importInsightsExplorerQueries.conditionValueDescription')}
                },
                "relation": "" // ${tt('sample.importInsightsExplorerQueries.conditionRelationDescription')}
            }
            // ${tt('sample.importInsightsExplorerQueries.additionalQueryDescription')}
        ]
    }
]`);

const allExplorations = computed<InsightsExplorerBasicInfo[]>(() => explorersStore.allExplorationBasicInfos);
const allVisibleExplorations = computed<InsightsExplorerBasicInfo[]>(() => {
    const ret: InsightsExplorerBasicInfo[] = [];
    let hasCurrentExploration = false;

    for (const exploration of explorersStore.allExplorationBasicInfos) {
        if (!exploration.hidden || (exploration.id && exploration.id === currentExploration.value.id)) {
            ret.push(exploration);

            if (exploration.id && exploration.id === currentExploration.value.id) {
                hasCurrentExploration = true;
            }
        }
    }

    if (!hasCurrentExploration && currentExploration.value && currentExploration.value.id) {
        ret.push(InsightsExplorerBasicInfo.of(currentExploration.value));
    }

    return ret;
});
const currentFilter = computed<TransactionExplorerFilter>(() => explorersStore.transactionExplorerFilter);
const currentExploration = computed<InsightsExplorer>(() => explorersStore.currentExploration);
const filteredTransactionsInDataTable = computed<TransactionInsightDataItem[]>(() => explorersStore.filteredTransactionsInDataTable);

const allDateRanges = computed<LocalizedDateRange[]>(() => getAllDateRanges(DateRangeScene.InsightsExplorer, { includeCustom: true }));
const allTimezoneTypesUsedForDateRange = computed<TypeAndDisplayName[]>(() => getAllTimezoneTypesUsedForStatistics());
const canShiftDateRange = computed<boolean>(() => currentFilter.value.dateRangeType !== DateRange.All.type);
const displayQueryDateRangeName = computed<string>(() => formatDateRange(currentFilter.value.dateRangeType, currentFilter.value.startTime, currentFilter.value.endTime));
const displayQueryStartTime = computed<string>(() => formatDateTimeToLongDateTime(parseDateTimeFromUnixTime(currentFilter.value.startTime)));
const displayQueryEndTime = computed<string>(() => formatDateTimeToLongDateTime(parseDateTimeFromUnixTime(currentFilter.value.endTime)));

const isCurrentExplorationModified = computed<boolean>(() => {
    if (!currentExploration.value.id) { // Add
        return !!initExploration.value && !isEquals(currentExploration.value.toCreateRequest(clientSessionId.value), initExploration.value.toCreateRequest(clientSessionId.value));
    } else { // Edit
        return !!initExploration.value && !isEquals(currentExploration.value.toModifyRequest(), initExploration.value.toModifyRequest());
    }
});

const allTabs = computed<{ name: string, value: ExplorerPageTabType }[]>(() => {
    return [
        {
            name: tt('Query'),
            value: 'query'
        },
        {
            name: tt('Data Table'),
            value: 'table'
        },
        {
            name: tt('Chart'),
            value: 'chart'
        }
    ];
});

function getFilterLinkUrl(forceFilterDateRange: boolean): string {
    return `/insights/explorer?${explorersStore.getTransactionExplorerPageParams(currentExploration.value.id, activeTab.value, forceFilterDateRange)}`;
}

function init(initProps: InsightsExplorerProps): void {
    clientSessionId.value = generateRandomUUID();

    let filter: TransactionExplorerPartialFilter | null = null;

    if (!initProps.initDateRangeType && initProps.initId === currentExploration.value.id && isDefined(currentExploration.value.dateRangeType)) {
        filter = {
            dateRangeType: currentExploration.value.dateRangeType,
            startTime: currentExploration.value.startTime,
            endTime: currentExploration.value.endTime
        };
    }

    if (!filter || (isDefined(initProps.initDateRangeType) && (
        parseInt(initProps.initDateRangeType) !== currentExploration.value.dateRangeType) ||
        (isDefined(initProps.initStartTime) && parseInt(initProps.initStartTime) !== currentExploration.value.startTime) ||
        (isDefined(initProps.initEndTime) && parseInt(initProps.initEndTime) !== currentExploration.value.endTime))
    ) {
        filter = {
            dateRangeType: isDefined(initProps.initDateRangeType) ? parseInt(initProps.initDateRangeType) : undefined,
            startTime: isDefined(initProps.initStartTime) ? parseInt(initProps.initStartTime) : undefined,
            endTime: isDefined(initProps.initEndTime) ? parseInt(initProps.initEndTime) : undefined
        };
    }

    let needReload = false;

    if (filter.dateRangeType !== currentFilter.value.dateRangeType) {
        needReload = true;
    } else if (filter.dateRangeType === DateRange.Custom.type) {
        if (filter.startTime !== currentFilter.value.startTime
            || filter.endTime !== currentFilter.value.endTime) {
            needReload = true;
        }
    }

    if (initProps.initActiveTab === 'query' || initProps.initActiveTab === 'table' || initProps.initActiveTab === 'chart') {
        if (initProps.initActiveTab !== activeTab.value) {
            activeTab.value = initProps.initActiveTab;
        }
    } else {
        activeTab.value = 'query';
    }

    explorersStore.initTransactionExplorerFilter(filter);

    if (initProps.initId) {
        if (explorersStore.currentExploration.id !== initProps.initId) {
            needReload = true;
        }
    } else if (!initProps.initId && !initProps.initActiveTab && !initProps.initDateRangeType && !initProps.initStartTime && !initProps.initEndTime) { // first time open the page
        explorersStore.updateCurrentExploration(InsightsExplorer.createNewExplorer(generateRandomUUID()));
        initExploration.value = InsightsExplorer.of(explorersStore.currentExploration);
    }

    if (!needReload && !explorersStore.transactionExplorerStateInvalid && !explorersStore.insightsExplorerListStateInvalid) {
        loading.value = false;
        initing.value = false;
        return;
    }

    Promise.all([
        accountsStore.loadAllAccounts({ force: false }),
        transactionCategoriesStore.loadAllCategories({ force: false }),
        transactionTagsStore.loadAllTags({ force: false }),
        explorersStore.loadAllExplorationBasicInfos({ force: false })
    ]).then(() => {
        if (initProps.initId && explorersStore.currentExploration.id !== initProps.initId) {
            const loadExplorerPromise = loadExploration(initProps.initId, false, true);

            if (loadExplorerPromise) {
                return loadExplorerPromise;
            }
        }

        return explorersStore.loadAllTransactions({ force: false });
    }).then(() => {
        loading.value = false;
        initing.value = false;
    }).catch(error => {
        loading.value = false;
        initing.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function reload(force: boolean): Promise<unknown> | null {
    loading.value = true;

    return explorersStore.loadAllTransactions({
        force: force
    }).then(() => {
        loading.value = false;

        if (force) {
            desktopPageStore.addToast('Data has been updated');
        }
    }).catch(error => {
        loading.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function createNewExploration(): void {
    if (!currentExploration.value.id) {
        return;
    }

    explorersStore.updateCurrentExploration(InsightsExplorer.createNewExplorer(generateRandomUUID()));
    initExploration.value = InsightsExplorer.of(explorersStore.currentExploration);
    router.push(getFilterLinkUrl(true));
}

function loadExploration(explorationId: string, force?: boolean, init?: boolean): Promise<unknown> | null {
    if (!force && currentExploration.value && currentExploration.value.id === explorationId) {
        return null;
    }

    if (!init) {
        loading.value = true;
    }

    const hasInitDateRange = isDefined(props.initDateRangeType) || isDefined(props.initStartTime) || isDefined(props.initEndTime);

    return explorersStore.getExploration({
        explorationId: explorationId
    }).then(exploration => {
        explorersStore.updateCurrentExploration(exploration);
        initExploration.value = InsightsExplorer.of(exploration);

        if (isDefined(exploration.dateRangeType) && DateRange.isAvailableForScene(exploration.dateRangeType, DateRangeScene.InsightsExplorer) && (!init || !hasInitDateRange)) {
            let changed: boolean = false;

            if (exploration.dateRangeType !== DateRange.Custom.type) {
                const dateRange = getDateRangeByDateType(exploration.dateRangeType, firstDayOfWeek.value, fiscalYearStart.value);

                if (dateRange) {
                    changed = explorersStore.updateTransactionExplorerFilter({
                        dateRangeType: dateRange.dateType,
                        startTime: dateRange.minTime,
                        endTime: dateRange.maxTime
                    });
                }
            } else {
                changed = explorersStore.updateTransactionExplorerFilter({
                    dateRangeType: exploration.dateRangeType,
                    startTime: exploration.startTime,
                    endTime: exploration.endTime
                });
            }

            if (changed) {
                explorersStore.updateTransactionExplorerInvalidState(true);
            }
        }

        return explorersStore.loadAllTransactions({ force: false });
    }).then(() => {
        if (!init) {
            loading.value = false;
        }

        router.push(getFilterLinkUrl(hasInitDateRange));
    }).catch(error => {
        if (!init) {
            loading.value = false;
        }

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function showChangeExplorerDisplayOrderDialog(): void {
    explorerChangeDisplayOrderDialog.value?.open().then(() => {
        for (const exploration of explorersStore.allExplorationBasicInfos) {
            if (exploration.id === currentExploration.value.id) {
                if (initExploration.value) {
                    initExploration.value.hidden = exploration.hidden;
                }

                currentExploration.value.hidden = exploration.hidden;
            }
        }

        if (explorersStore.insightsExplorerListStateInvalid) {
            loading.value = true;

            explorersStore.loadAllExplorationBasicInfos({
                force: false
            }).then(() => {
                loading.value = false;
            }).catch(() => {
                loading.value = false;
            });
        }
    });
}

function saveExploration(saveAs?: boolean): void {
    if (saveAs || !currentExploration.value.name) {
        renameDialog.value?.open(currentExploration.value.name || '', tt('Set Exploration Name')).then((newName: string) => {
            currentExploration.value.name = newName;
            doSaveExploration(saveAs);
        })
    } else {
        doSaveExploration(saveAs);
    }
}

function doSaveExploration(saveAs?: boolean): Promise<unknown> {
    const oldExplorationId = currentExploration.value.id;

    updateSavedDateRange();
    updating.value = true;

    return explorersStore.saveExploration({
        exploration: currentExploration.value,
        saveAs: saveAs,
        clientSessionId: clientSessionId.value
    }).then(newExploration => {
        updating.value = false;
        clientSessionId.value = generateRandomUUID();
        explorersStore.updateCurrentExploration(newExploration);
        initExploration.value = InsightsExplorer.of(newExploration);

        if (oldExplorationId !== newExploration.id) {
            router.push(getFilterLinkUrl(true));
        }
    }).catch(error => {
        updating.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);

            if (error.error && error.error.errorCode === KnownErrorCode.NothingWillBeUpdated) {
                initExploration.value = InsightsExplorer.of(currentExploration.value);
            }
        }
    });
}

function restoreExploration(): void {
    if (!currentExploration.value.id) {
        return;
    }

    confirmDialog.value?.open('Are you sure you want to restore to last saved state? All unsaved changes will be lost.').then(() => {
        loadExploration(currentExploration.value.id, true);
    });
}

function setExplorationName(): void {
    renameDialog.value?.open(currentExploration.value.name || '').then((newName: string) => {
        currentExploration.value.name = newName;
    });
}

function hideExploration(hidden: boolean): void {
    updating.value = true;

    explorersStore.hideExploration({
        exploration: currentExploration.value,
        hidden: hidden
    }).then(() => {
        updating.value = false;

        if (initExploration.value) {
            initExploration.value.hidden = hidden;
        }

        currentExploration.value.hidden = hidden;
    }).catch(error => {
        updating.value = false;

        if (!error.processed) {
            desktopPageStore.addErrorToast(error);
        }
    });
}

function removeExploration(): void {
    if (!currentExploration.value.id) {
        return;
    }

    confirmDialog.value?.open('Are you sure you want to delete this exploration?').then(() => {
        updating.value = true;

        explorersStore.deleteExploration({
            exploration: currentExploration.value
        }).then(() => {
            updating.value = false;
            createNewExploration();
        }).catch(error => {
            updating.value = false;

            if (!error.processed) {
                desktopPageStore.addErrorToast(error);
            }
        });
    });
}

function importQueries(): void {
    if (activeTab.value === 'query') {
        queryImportDialog.value?.open();
    }
}

function exportQueries(): void {
    if (activeTab.value === 'query') {
        queryExportDialog.value?.open({
            json: explorersStore.currentExploration.getQueryiesPrettyJson()
        });
    }
}

function exportResults(): void {
    if (activeTab.value === 'table' && filteredTransactionsInDataTable.value) {
        const results = explorerDataTableTab.value?.buildExportResults();

        if (results) {
            dataExportDialog.value?.open(results);
        }
    } else if (activeTab.value === 'chart') {
        const results = explorerChartTab.value?.buildExportResults();

        if (results) {
            dataExportDialog.value?.open(results);
        }
    }
}

function setDateFilter(dateType: number): void {
    if (dateType === DateRange.Custom.type) { // Custom
        showCustomDateRangeDialog.value = true;
        return;
    } else if (currentFilter.value.dateRangeType === dateType) {
        return;
    }

    const dateRange = getDateRangeByDateType(dateType, firstDayOfWeek.value, fiscalYearStart.value);

    if (!dateRange) {
        return;
    }

    const changed = explorersStore.updateTransactionExplorerFilter({
        dateRangeType: dateRange.dateType,
        startTime: dateRange.minTime,
        endTime: dateRange.maxTime
    });

    if (changed) {
        updateSavedDateRange();
        loading.value = true;
        explorersStore.updateTransactionExplorerInvalidState(true);
        router.push(getFilterLinkUrl(true));
    }
}

function setCustomDateFilter(startTime: number, endTime: number): void {
    if (!startTime || !endTime) {
        return;
    }

    const chartDateType = getDateTypeByDateRange(startTime, endTime, firstDayOfWeek.value, fiscalYearStart.value, DateRangeScene.InsightsExplorer);

    const changed = explorersStore.updateTransactionExplorerFilter({
        dateRangeType: chartDateType,
        startTime: startTime,
        endTime: endTime
    });

    showCustomDateRangeDialog.value = false;

    if (changed) {
        updateSavedDateRange();
        loading.value = true;
        explorersStore.updateTransactionExplorerInvalidState(true);
        router.push(getFilterLinkUrl(true));
    }
}

function shiftDateRange(scale: number): void {
    if (currentFilter.value.dateRangeType === DateRange.All.type) {
        return;
    }

    const newDateRange = getShiftedDateRangeAndDateType(currentFilter.value.startTime, currentFilter.value.endTime, scale, firstDayOfWeek.value, fiscalYearStart.value, DateRangeScene.Normal);

    const changed = explorersStore.updateTransactionExplorerFilter({
        dateRangeType: newDateRange.dateType,
        startTime: newDateRange.minTime,
        endTime: newDateRange.maxTime
    });

    if (changed) {
        updateSavedDateRange();
        loading.value = true;
        explorersStore.updateTransactionExplorerInvalidState(true);
        router.push(getFilterLinkUrl(true));
    }
}

function setSaveDateRange(enabled: boolean): void {
    if (enabled === (currentExploration.value.dateRangeType !== undefined)) {
        return;
    }

    if (!enabled) {
        currentExploration.value.dateRangeType = undefined;
        currentExploration.value.startTime = undefined;
        currentExploration.value.endTime = undefined;
    } else {
        currentExploration.value.dateRangeType = currentFilter.value.dateRangeType;
        updateSavedDateRange();
    }
}

function updateSavedDateRange(): void {
    if (currentExploration.value.dateRangeType === undefined) {
        return;
    }

    currentExploration.value.dateRangeType = currentFilter.value.dateRangeType;
    currentExploration.value.startTime = currentFilter.value.dateRangeType === DateRange.Custom.type ? currentFilter.value.startTime : undefined;
    currentExploration.value.endTime = currentFilter.value.dateRangeType === DateRange.Custom.type ? currentFilter.value.endTime : undefined;
}

function onImportQueries(data: string): boolean {
    try {
        const queryItems = JSON.parse(data);

        if (!isArray(queryItems)) {
            desktopPageStore.addErrorToast('Queries import failed. Please make sure the queries are valid and try again.');
            return false;
        }

        if (!queryItems || queryItems.length < 1) {
            desktopPageStore.addErrorToast('No valid queries found in the input. Please make sure the queries are valid and try again.');
            return false;
        }

        const queries: TransactionExplorerQuery[] = [];
        const queryIds: Record<string, boolean> = {};

        for (const queryItem of queryItems) {
            if (!isObject(queryItem)) {
                desktopPageStore.addErrorToast('Queries import failed. Please make sure the queries are valid and try again.');
                return false;
            }

            let originalId: string = '';

            if (!('id' in queryItem) || !queryItem['id']) {
                (queryItem as Record<string, unknown>)['id'] = generateRandomUUID();
            } else {
                const queryId = queryItem['id'];

                if (!isTextualUUID(queryId)) {
                    desktopPageStore.addToast('format.misc.queryIdInvalidTip', { id: queryId });
                    return false;
                }

                originalId = queryId;
            }

            const query = TransactionExplorerQuery.parse(queryItem);

            if (!query) {
                desktopPageStore.addToast('format.misc.queryInvalidTip', { id: originalId });
                return false;
            }

            if (queryIds[query.id]) {
                desktopPageStore.addToast('format.misc.queryIdDuplicatedTip', { id: query.id });
                return false;
            }

            queries.push(query);
            queryIds[query.id] = true;
        }

        if (!queries || queries.length < 1) {
            desktopPageStore.addErrorToast('No valid queries found in the input. Please make sure the queries are valid and try again.');
            return false;
        }

        explorersStore.currentExploration.queries.length = 0;
        explorersStore.currentExploration.queries.push(...queries);
        initExploration.value = InsightsExplorer.of(currentExploration.value);
        return true;
    } catch (error) {
        logger.error('Failed to import queries', error);
        desktopPageStore.addErrorToast('Queries import failed. Please make sure the queries are valid and try again.');
        return false;
    }
}

function onShowTransaction(transaction: TransactionInsightDataItem): void {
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

function onUpdateTransactions(): void {
    reload(false);
}

function onShowDateRangeError(message: string): void {
    desktopPageStore.addErrorToast(message);
}

onBeforeRouteUpdate((to) => {
    if (to.query) {
        init({
            initId: (to.query['id'] as string | null) || undefined,
            initActiveTab: (to.query['activeTab'] as string | null) || undefined,
            initDateRangeType: (to.query['dateRangeType'] as string | null) || undefined,
            initStartTime: (to.query['startTime'] as string | null) || undefined,
            initEndTime: (to.query['endTime'] as string | null) || undefined,
        });
    } else {
        init({});
    }
});

watch(activeTab, () => {
    if (initing.value || loading.value) {
        return;
    }

    router.push(getFilterLinkUrl(true));
});

init(props);
</script>
