<template>
    <v-card-text class="d-flex flex-column flex-grow-0 px-4 py-0">
        <v-row>
            <v-col cols="12">
                <div class="d-flex overflow-x-auto align-center gap-2 pt-2">
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="name"
                        item-value="value"
                        density="compact"
                        :menu-props="{ contentClass: 'select-menu-large' }"
                        :disabled="loading || disabled || isInAIMode()"
                        :label="tt('Chart Type')"
                        :items="allTransactionExplorerChartTypes"
                        :model-value="currentExploration.chartType"
                        @update:model-value="updateChartType"
                    />
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="name"
                        item-value="value"
                        density="compact"
                        :menu-props="{ contentClass: 'select-menu-large' }"
                        :disabled="loading || disabled || isDefined(TransactionExplorerChartType.valueOf(currentExploration.chartType)?.fixedCategoryDimension)"
                        :label="tt('Axis / Category')"
                        :items="allTransactionExplorerDataDimensions"
                        :model-value="TransactionExplorerChartType.valueOf(currentExploration.chartType)?.fixedCategoryDimension ?? currentExploration.categoryDimension"
                        @update:model-value="updateCategoryDimensionType"
                        v-if="currentExploration.chartType !== TransactionExplorerChartType.Custom.value"
                    />
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="name"
                        item-value="value"
                        density="compact"
                        :menu-props="{ contentClass: 'select-menu-large' }"
                        :disabled="loading || disabled || !TransactionExplorerChartType.valueOf(currentExploration.chartType)?.seriesDimensionRequired"
                        :label="tt('Series')"
                        :items="allTransactionExplorerSeriesDimensions"
                        :model-value="TransactionExplorerChartType.valueOf(currentExploration.chartType)?.seriesDimensionRequired ? currentExploration.seriesDimension : TransactionExplorerDataDimension.None.value"
                        @update:model-value="currentExploration.seriesDimension = $event as TransactionExplorerDataDimensionType"
                        v-if="currentExploration.chartType !== TransactionExplorerChartType.Custom.value"
                    >
                        <template #item="{ props, internalItem }">
                            <v-list-item :disabled="internalItem.value === currentExploration.categoryDimension && internalItem.value !== TransactionExplorerDataDimension.SeriesDimensionDefault.value" v-bind="props">
                                <template #title>
                                    <div class="text-truncate">{{ internalItem.raw.name }}</div>
                                </template>
                            </v-list-item>
                        </template>
                    </v-select>
                    <v-select
                        class="flex-0-0"
                        min-width="220"
                        item-title="name"
                        item-value="value"
                        density="compact"
                        :disabled="loading || disabled"
                        :label="tt('Number of Amount Ranges')"
                        :items="allAmountRangeCounts"
                        v-model="currentExploration.amountRangeCount"
                        v-if="currentExploration.chartType !== TransactionExplorerChartType.Custom.value && isUsingAmountRange"
                    />
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="name"
                        item-value="value"
                        density="compact"
                        :menu-props="{ contentClass: 'select-menu-large' }"
                        :disabled="loading || disabled"
                        :label="tt('Value Metric')"
                        :items="allTransactionExplorerValueMetrics"
                        v-model="currentExploration.valueMetric"
                        v-if="currentExploration.chartType !== TransactionExplorerChartType.Custom.value"
                    />
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="displayName"
                        item-value="type"
                        density="compact"
                        :disabled="loading || disabled || isDefined(TransactionExplorerChartType.valueOf(currentExploration.chartType)?.fixedSortingType)"
                        :label="tt('Sort Order')"
                        :items="allTransactionExplorerChartSortingTypes"
                        v-model="currentExploration.chartSortingType"
                        v-if="currentExploration.chartType !== TransactionExplorerChartType.Custom.value"
                    />
                    <v-select
                        class="flex-0-0"
                        min-width="150"
                        item-title="displayName"
                        item-value="type"
                        density="compact"
                        :disabled="loading || disabled || isInAIMode()"
                        :label="tt('Display Layout')"
                        :items="allTransactionExplorerCustomChartDisplayLayouts"
                        v-model="currentExploration.customChartDisplayLayout"
                        v-if="currentExploration.chartType === TransactionExplorerChartType.Custom.value"
                    />
                    <v-spacer class="flex-1-1"/>
                </div>
            </v-col>
        </v-row>
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-if="currentExploration.chartType === TransactionExplorerChartType.Pie.value || currentExploration.chartType === TransactionExplorerChartType.Donut.value || currentExploration.chartType === TransactionExplorerChartType.NightingaleRose.value">
        <pie-chart
            :items="[
                { id: '1', name: '---', value: parseBigDecimal(60), color: '7c7c7f' },
                { id: '2', name: '---', value: parseBigDecimal(20), color: 'a5a5aa' },
                { id: '3', name: '---', value: parseBigDecimal(20), color: 'c5c5c9' }
            ]"
            :value-type="ChartValueType.Amount"
            :style-type="currentExploration.chartType"
            :skeleton="true"
            :use-custom-color="true"
            v-if="loading"
        />
        <pie-chart
            :items="categoryDimensionTransactionExplorerData && categoryDimensionTransactionExplorerData.length ? categoryDimensionTransactionExplorerData : []"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :style-type="currentExploration.chartType"
            :show-value="true"
            :show-percent="true"
            :enable-click-item="true"
            :default-currency="defaultCurrency"
            @click="onClickPieChartItem"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="currentExploration.chartType === TransactionExplorerChartType.Radar.value">
        <radar-chart
            :items="[
                {
                    name: '---',
                    values: Array.from({ length: 6 }, () => parseBigDecimal(10)),
                    displayOrders: [ 0, 1, 2, 3, 4, 5 ]
                }
            ]"
            :all-category-names="[ '---', '---', '---', '---', '---', '---' ]"
            :value-type="ChartValueType.Amount"
            :skeleton="true"
            :hide-legend="true"
            category-type-name=""
            v-if="loading"
        />
        <radar-chart
            ref="radarChart"
            :category-type-name="currentExploration.seriesDimension === TransactionExplorerDataDimension.None.value ? tt('Name') : currentTransactionExplorerCategoryDimensionName"
            :items="seriesDimensionTransactionExplorerData"
            :all-category-names="categoriedNamesSortedByDisplayOrder"
            :hide-legend="currentExploration.seriesDimension === TransactionExplorerDataDimension.None.value"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :show-value="true"
            :show-percent="true"
            :default-currency="defaultCurrency"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="TransactionExplorerChartType.valueOf(currentExploration.chartType)?.seriesDimensionRequired && axisChartDisplayType">
        <axis-chart
            :skeleton="true"
            :type="axisChartDisplayType"
            :sorting-type="currentExploration.chartSortingType"
            :all-category-names="[]"
            :items="[]"
            :value-type="ChartValueType.Amount"
            category-type-name=""
            v-if="loading"
        />
        <axis-chart
            ref="axisChart"
            :type="axisChartDisplayType"
            :smooth-curve="axisChartSmoothCurve"
            :stacked="axisChartStacked"
            :one-hundred-percent-stacked="axisChart100PercentStacked"
            :sorting-type="currentExploration.chartSortingType"
            :show-value="true"
            :show-total-amount-in-tooltip="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.supportSum"
            :total-name-in-tooltip="currentExploration.valueMetric === TransactionExplorerValueMetric.TransactionCount.value ? tt('Total Transactions') : tt('Total Amount')"
            :category-type-name="currentTransactionExplorerCategoryDimensionName"
            :all-category-names="categoriedNamesSortedByDisplayOrder"
            :items="seriesDimensionTransactionExplorerData"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :default-currency="defaultCurrency"
            :enable-click-item="true"
            :tooltip-extra-column-names="axisChartTooltipExtraColumnNames"
            :tooltip-extra-column-total-values="axisChartShowYearOverYear || axisChartShowPeriodOverPeriod ? getAxisChartTooltipExtraColumnTotalValues : undefined"
            :tooltip-extra-column-values="axisChartShowYearOverYear || axisChartShowPeriodOverPeriod ? getAxisChartTooltipExtraColumnValues : undefined"
            @click="onClickTrendChartItem"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="TransactionExplorerChartType.valueOf(currentExploration.chartType)?.seriesDimensionRequired && hierarchyChartDisplayType">
        <hierarchy-chart
            :skeleton="true"
            :type="hierarchyChartDisplayType"
            :all-category-names="[]"
            :items="[]"
            :value-type="ChartValueType.Amount"
            category-type-name=""
            v-if="loading"
        />
        <hierarchy-chart
            ref="hierarchyChart"
            :type="hierarchyChartDisplayType"
            :show-value="true"
            :enable-click-item="true"
            :category-type-name="currentTransactionExplorerCategoryDimensionName"
            :all-category-names="categoriedNamesSortedByDisplayOrder"
            :items="seriesDimensionTransactionExplorerData"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :default-currency="defaultCurrency"
            @click="onClickHierarchyChartItem"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="currentExploration.chartType === TransactionExplorerChartType.Heatmap.value">
        <heat-map-chart
            :skeleton="true"
            :all-category-names="[]"
            :items="[]"
            :value-type="ChartValueType.Amount"
            :value-type-name="tt(TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.name ?? 'Value')"
            category-type-name=""
            v-if="loading"
        />
        <heat-map-chart
            ref="heatmapChart"
            :show-value="true"
            :enable-click-item="true"
            :category-type-name="currentTransactionExplorerCategoryDimensionName"
            :all-category-names="categoriedNamesSortedByDisplayOrder"
            :items="seriesDimensionTransactionExplorerData"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :value-type-name="tt(TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.name ?? 'Value')"
            :default-currency="defaultCurrency"
            @click="onClickHeatmapChartItem"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="currentExploration.chartType === TransactionExplorerChartType.CalendarHeatmap.value">
        <calendar-heat-map-chart
            :skeleton="true"
            :items="[]"
            :value-type="ChartValueType.Amount"
            :value-type-name="tt(TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.name ?? 'Value')"
            v-if="loading"
        />
        <calendar-heat-map-chart
            :show-value="true"
            :enable-click-item="true"
            :items="categoryDimensionTransactionExplorerData && categoryDimensionTransactionExplorerData.length ? categoryDimensionTransactionExplorerData : []"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :value-type-name="tt(TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.name ?? 'Value')"
            :default-currency="defaultCurrency"
            @click="onClickCalendarHeatmapChartItem"
            v-else-if="!loading"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="currentExploration.chartType === TransactionExplorerChartType.MapHeatmap.value">
        <map-heat-map-chart
            :active="active"
            :loading="loading"
            :show-value="!loading"
            :enable-click-item="!loading"
            :zoom-level="explorersStore.mapZoomLevel"
            :items="!loading ? mapDimensionTransactionExplorerData : []"
            :value-type="TransactionExplorerValueMetric.valueOf(currentExploration.valueMetric)?.valueType ?? ChartValueType.Number"
            :default-currency="defaultCurrency"
            @zoom-change="explorersStore.mapZoomLevel = $event"
            @click="onClickMapHeatmapChartItem"
        />
    </v-card-text>
    <v-card-text class="d-flex flex-column flex-grow-1" :class="{ 'readonly': loading }" v-else-if="currentExploration.chartType === TransactionExplorerChartType.Custom.value">
        <custom-chart
            ref="customChart"
            :disabled="loading || disabled"
            :display-layout="currentExploration.customChartDisplayLayout"
            :transactions="explorersStore.filteredTransactionsForCustomChart"
            :queries="currentExploration.queries"
            v-model="currentExploration.customChartScript"
        />
    </v-card-text>

    <transaction-list-dialog ref="transactionListDialog" @click:transaction="onClickTransaction" />
</template>

<script setup lang="ts">
import AxisChart, { type AxisChartDisplayType } from '@/components/desktop/AxisChart.vue';
import RadarChart from '@/components/desktop/RadarChart.vue';
import HierarchyChart, { type HierarchyChartDisplayType } from '@/components/desktop/HierarchyChart.vue';
import HeatMapChart from '@/components/desktop/HeatMapChart.vue';
import MapHeatMapChart from '@/components/desktop/MapHeatMapChart.vue';
import CustomChart from '@/components/desktop/CustomChart.vue';
import TransactionListDialog from '@/views/desktop/insights/dialogs/TransactionListDialog.vue';

import { computed, useTemplateRef } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { useUserStore } from '@/stores/user.ts';
import {
    type CategoriedInfo,
    type CategoriedTransactionExplorerData,
    type CategoriedTransactionExplorerDataItem,
    type SeriesInfo,
    TransactionExplorerDimensionType,
    useExplorersStore
} from '@/stores/explorer.ts';

import {
    type NameValue,
    type NameNumeralValue,
    type TypeAndDisplayName,
    itemAndIndex,
    entries
} from '@/core/base.ts';
import { type BigDecimal, NumeralSystem } from '@/core/numeral.ts';
import { Month, WeekDay } from '@/core/datetime.ts';
import { type AxisChartSourceDataItem, type MapChartSourceDataItem, ChartValueType } from '@/core/chart.ts';
import { ChartSortingType, ExportMermaidChartType } from '@/core/statistics.ts';
import {
    TransactionExplorerDataDimensionType,
    TransactionExplorerDataDimension,
    TransactionExplorerValueMetric,
    TransactionExplorerChartTypeValue,
    TransactionExplorerChartType,
    TransactionExplorerCustomChartDisplayLayout
} from '@/core/explorer.ts';

import type { SortableTransactionStatisticDataItem, TransactionInsightDataItem } from '@/models/transaction.ts';
import type { InsightsExplorer } from '@/models/explorer.ts';

import { isDefined, isString, isNumber, findNameByValue } from '@/lib/common.ts';
import { BIG_DECIMAL_ZERO, parseBigDecimal } from '@/lib/numeral.ts';
import { getCurrentDateTime } from '@/lib/datetime.ts';
import { buildMapHeatmapRegionFromCoordinateGridKey } from '@/lib/coordinate.ts';
import { sortStatisticsItems } from '@/lib/statistics.ts';
import { getMapProvider } from '@/lib/server_settings.ts';

type AxisChartType = InstanceType<typeof AxisChart>;
type RadarChartType = InstanceType<typeof RadarChart>;
type HierarchyChartType = InstanceType<typeof HierarchyChart>;
type HeatMapChartType = InstanceType<typeof HeatMapChart>;
type CustomChartType = InstanceType<typeof CustomChart>;
type TransactionListDialogType = InstanceType<typeof TransactionListDialog>;

interface InsightsExplorerDataTableTabProps {
    active?: boolean;
    loading?: boolean;
    disabled?: boolean;
}

interface CategoryDimensionData extends SortableTransactionStatisticDataItem {
    id: string;
    dimension: TransactionExplorerDimensionType;
    name: string;
    displayOrders: number[];
    value: BigDecimal;
}

interface SortableCategoriedTransactionExplorerDataItem extends SortableTransactionStatisticDataItem {
    name: string;
    displayOrders: number[];
    value: BigDecimal;
    originalItem: CategoriedTransactionExplorerData;
}

interface SeriesDimensionData extends SortableTransactionStatisticDataItem, AxisChartSourceDataItem, Record<string, unknown> {
    id: string;
    dimension: TransactionExplorerDimensionType;
    name: string;
    displayOrders: number[];
    values: BigDecimal[];
    value: BigDecimal;
}

defineProps<InsightsExplorerDataTableTabProps>();

const emit = defineEmits<{
    (e: 'click:transaction', value: TransactionInsightDataItem): void;
}>();

const {
    tt,
    formatRange,
    getAllStatisticsSortingTypes,
    getAllTransactionExplorerDataDimensions,
    getAllTransactionExplorerValueMetrics,
    getAllTransactionExplorerChartTypes,
    getAllTransactionExplorerCustomChartDisplayLayouts,
    getMonthLongName,
    getMonthdayShortName,
    getWeekdayLongName,
    getQuarterName,
    getCurrencyName,
    parseDateTimeFromCustomFormat,
    formatDateTimeToShortDateTime,
    formatDateTimeToShortDate,
    formatDateTimeToShortTime,
    formatDateTimeToGregorianLikeShortYear,
    formatDateTimeToGregorianLikeShortYearMonth,
    formatDateTimeToGregorianLikeYearQuarter,
    formatGregorianYearToGregorianLikeFiscalYear,
    formatAmountToLocalizedNumerals,
    formatAmountToWesternArabicNumeralsWithoutDigitGrouping,
    formatBigDecimalToWesternArabicNumeralsWithoutDigitGrouping,
    formatNumberToLocalizedNumerals,
    formatNumberToLocalizedNumeralsWithoutDigitGrouping,
    formatPercentToLocalizedNumerals
} = useI18n();

const userStore = useUserStore();
const explorersStore = useExplorersStore();

const axisChart = useTemplateRef<AxisChartType>('axisChart');
const radarChart = useTemplateRef<RadarChartType>('radarChart');
const hierarchyChart = useTemplateRef<HierarchyChartType>('hierarchyChart');
const heatmapChart = useTemplateRef<HeatMapChartType>('heatmapChart');
const customChart = useTemplateRef<CustomChartType>('customChart');
const transactionListDialog = useTemplateRef<TransactionListDialogType>('transactionListDialog');

const defaultCurrency = computed<string>(() => userStore.currentUserDefaultCurrency);

const allTransactionExplorerChartTypes = computed<NameValue[]>(() => {
    if (getMapProvider() || currentExploration.value.chartType === TransactionExplorerChartType.MapHeatmap.value) {
        return getAllTransactionExplorerChartTypes();
    } else {
        return getAllTransactionExplorerChartTypes().filter(item => item.value !== TransactionExplorerChartType.MapHeatmap.value);
    }
});
const allTransactionExplorerDataDimensions = computed<NameValue[]>(() => {
    return getAllTransactionExplorerDataDimensions().filter(item => {
        if (currentExploration.value.chartType === TransactionExplorerChartType.MapHeatmap.value) {
            return item.value === TransactionExplorerDataDimension.GeoLocation.value;
        } else {
            return item.value !== TransactionExplorerDataDimension.GeoLocation.value;
        }
    })
});
const allTransactionExplorerSeriesDimensions = computed<NameValue[]>(() => {
    if (currentExploration.value.chartType === TransactionExplorerChartType.MapHeatmap.value) {
        return [{
            value: TransactionExplorerDataDimension.None.value,
            name: tt('None')
        }];
    }

    return allTransactionExplorerDataDimensions.value;
});
const allTransactionExplorerValueMetrics = computed<NameValue[]>(() => getAllTransactionExplorerValueMetrics());
const allTransactionExplorerChartSortingTypes = computed<TypeAndDisplayName[]>(() => getAllStatisticsSortingTypes(true));
const allTransactionExplorerCustomChartDisplayLayouts = computed<TypeAndDisplayName[]>(() => getAllTransactionExplorerCustomChartDisplayLayouts());
const currentTransactionExplorerCategoryDimensionName = computed<string>(() => findNameByValue(allTransactionExplorerDataDimensions.value, currentExploration.value.categoryDimension) ?? tt('Unknown'));

const currentExploration = computed<InsightsExplorer>(() => explorersStore.currentExploration);
const isUsingAmountRange = computed<boolean>(() => explorersStore.isUsingAmountRange);

const allAmountRangeCounts = computed<NameNumeralValue[]>(() => {
    const pageCounts: NameNumeralValue[] = [];

    for (let i = 3; i <= 20; i++) {
        pageCounts.push({ value: i, name: formatNumberToLocalizedNumerals(i) });
    }

    return pageCounts;
});

const categoryDimensionTransactionExplorerData = computed<CategoryDimensionData[]>(() => {
    if (currentExploration.value.chartType !== TransactionExplorerChartType.Pie.value
        && currentExploration.value.chartType !== TransactionExplorerChartType.Donut.value
        && currentExploration.value.chartType !== TransactionExplorerChartType.NightingaleRose.value
        && currentExploration.value.chartType !== TransactionExplorerChartType.CalendarHeatmap.value) {
        return [];
    }

    if (!explorersStore.categoriedTransactionExplorerData || !explorersStore.categoriedTransactionExplorerData.length) {
        return [];
    }

    const result: CategoryDimensionData[] = [];

    for (const categoriedData of explorersStore.categoriedTransactionExplorerData) {
        const data = categoriedData.data[0];

        if (!isDefined(data)) {
            continue;
        }

        const displayName = getCategoriedDataDisplayName(categoriedData);

        result.push({
            id: categoriedData.categoryId,
            dimension: categoriedData.categoryIdType,
            name: displayName,
            displayOrders: categoriedData.categoryDisplayOrders,
            value: data.value
        });
    }

    sortStatisticsItems(result, currentExploration.value.chartSortingType);

    return result;
});

const mapDimensionTransactionExplorerData = computed<MapChartSourceDataItem[]>(() => {
    if (currentExploration.value.chartType !== TransactionExplorerChartType.MapHeatmap.value) {
        return [];
    }

    const result: MapChartSourceDataItem[] = [];

    for (const item of explorersStore.categoriedTransactionExplorerData) {
        const region = buildMapHeatmapRegionFromCoordinateGridKey(item.categoryId);

        if (!region) {
            continue;
        }

        result.push({
            id: item.categoryId,
            value: item.data[0]?.value ?? BIG_DECIMAL_ZERO,
            path: region.path,
            center: region.center
        });
    }

    return result;
});

const categoriedDataSortedByDisplayOrder = computed<SortableCategoriedTransactionExplorerDataItem[]>(() => {
    if (!explorersStore.categoriedTransactionExplorerData || !explorersStore.categoriedTransactionExplorerData.length) {
        return [];
    }

    const result: SortableCategoriedTransactionExplorerDataItem[] = [];
    const customSorting = currentExploration.value.chartType === TransactionExplorerChartType.Radar.value && currentExploration.value.seriesDimension === TransactionExplorerDataDimension.None.value;

    for (const categoriedData of explorersStore.categoriedTransactionExplorerData) {
        result.push({
            name: getCategoriedDataDisplayName(categoriedData),
            displayOrders: categoriedData.categoryDisplayOrders,
            value: customSorting ? (categoriedData.data[0]?.value ?? BIG_DECIMAL_ZERO) : BIG_DECIMAL_ZERO,
            originalItem: categoriedData
        });
    }

    sortStatisticsItems(result, customSorting ? currentExploration.value.chartSortingType : ChartSortingType.DisplayOrder.type);

    return result;
});

const categoriedNamesSortedByDisplayOrder = computed<string[]>(() => {
    if (!categoriedDataSortedByDisplayOrder.value || !categoriedDataSortedByDisplayOrder.value.length) {
        return [];
    }

    const result: string[] = [];

    for (const categoriedData of categoriedDataSortedByDisplayOrder.value) {
        result.push(categoriedData.name);
    }

    return result;
});

const seriesDimensionTransactionExplorerData = computed<SeriesDimensionData[]>(() => {
    if (!TransactionExplorerChartType.valueOf(currentExploration.value.chartType)?.seriesDimensionRequired) {
        return [];
    }

    if (!explorersStore.categoriedTransactionExplorerData || !explorersStore.categoriedTransactionExplorerData.length) {
        return [];
    }

    const result: SeriesDimensionData[] = [];
    const seriesDimensionDataMap: Record<string, SeriesDimensionData> = {};

    for (const categoriedData of explorersStore.categoriedTransactionExplorerData) {
        for (const seriesData of categoriedData.data) {
            const displayName = getCategoriedDataDisplayName(seriesData);
            let seriesDimensionData: SeriesDimensionData | undefined = seriesDimensionDataMap[seriesData.seriesId];

            if (!seriesDimensionData) {
                seriesDimensionData = {
                    id: seriesData.seriesId,
                    dimension: seriesData.seriesIdType,
                    name: displayName,
                    displayOrders: seriesData.seriesDisplayOrders,
                    values: [],
                    value: BIG_DECIMAL_ZERO
                };

                seriesDimensionDataMap[seriesData.seriesId] = seriesDimensionData;
                result.push(seriesDimensionData);
            }
        }
    }

    for (const categoriedData of categoriedDataSortedByDisplayOrder.value) {
        const seriesDataMap: Record<string, CategoriedTransactionExplorerDataItem> = {};

        for (const seriesData of categoriedData.originalItem.data) {
            seriesDataMap[seriesData.seriesId] = seriesData;
        }

        for (const seriesDimensionData of result) {
            const seriesData = seriesDataMap[seriesDimensionData.id];

            if (isDefined(seriesData)) {
                seriesDimensionData.values.push(seriesData.value);
                seriesDimensionData.value = seriesDimensionData.value.add(seriesData.value);
            } else {
                seriesDimensionData.values.push(BIG_DECIMAL_ZERO);
            }
        }
    }

    sortStatisticsItems(result, currentExploration.value.chartSortingType);

    return result;
});

const seriesDimensionTransactionExplorerDataMap = computed<Record<string, SeriesDimensionData>>(() => {
    const result: Record<string, SeriesDimensionData> = {};

    for (const seriesDimensionData of seriesDimensionTransactionExplorerData.value) {
        result[seriesDimensionData.id] = seriesDimensionData;
    }

    return result;
});

const axisChartCategoryIndexYoYMap = computed<Record<number, number>>(() => {
    const result: Record<number, number> = {};

    if (!axisChartShowYearOverYear.value) {
        return result;
    }

    const dateKeyToIndex: Record<string, number> = {};
    const dateKeyToPreviousYearDateKey: Record<string, string> = {};

    for (const [item, categoryIndex] of itemAndIndex(categoriedDataSortedByDisplayOrder.value)) {
        const categoriedData = item.originalItem;
        const name = categoriedData.categoryId;
        const dimessionType = categoriedData.categoryIdType;
        const dimension = currentExploration.value.categoryDimension;

        if (dimension === TransactionExplorerDataDimension.DateTimeByYearMonthDay.value) {
            const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);

            if (dateTime) {
                dateKeyToIndex[dateTime.getGregorianCalendarYearDashMonthDashDay()] = categoryIndex;
                dateKeyToPreviousYearDateKey[dateTime.getGregorianCalendarYearDashMonthDashDay()] = dateTime.add(-1, 'years').getGregorianCalendarYearDashMonthDashDay();
            }
        } else if (dimension === TransactionExplorerDataDimension.DateTimeByYearMonth.value) {
            const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);

            if (dateTime) {
                dateKeyToIndex[dateTime.getGregorianCalendarYearDashMonth()] = categoryIndex;
                dateKeyToPreviousYearDateKey[dateTime.getGregorianCalendarYearDashMonth()] = dateTime.add(-1, 'years').getGregorianCalendarYearDashMonth();
            }
        } else if (dimension === TransactionExplorerDataDimension.DateTimeByYearQuarter.value) {
            const parts = name.split('-');
            const year = parts.length === 2 ? parseInt(parts[0] as string) : 0;
            const quarter = parts.length === 2 ? parseInt(parts[1] as string) : 0;

            dateKeyToIndex[`${year}-Q${quarter}`] = categoryIndex;
            dateKeyToPreviousYearDateKey[`${year}-Q${quarter}`] = `${year - 1}-Q${quarter}`;
        } else if (dimension === TransactionExplorerDataDimension.DateTimeByYear.value) {
            const year = parseInt(name);
            dateKeyToIndex[name] = categoryIndex;
            dateKeyToPreviousYearDateKey[name] = (year - 1).toString(10);
        } else if (dimension === TransactionExplorerDataDimension.DateTimeByFiscalYear.value) {
            const year = parseInt(name);
            dateKeyToIndex[name] = categoryIndex;
            dateKeyToPreviousYearDateKey[name] = (year - 1).toString(10);
        }
    }

    for (const [dateKey, previousYearDateKey] of entries(dateKeyToPreviousYearDateKey)) {
        const categoryIndex = dateKeyToIndex[dateKey];
        const previousYearCategoryIndex = dateKeyToIndex[previousYearDateKey];

        if (isNumber(categoryIndex) && isNumber(previousYearCategoryIndex)) {
            result[categoryIndex] = previousYearCategoryIndex;
        }
    }

    return result;
});

const axisChartDisplayType = computed<AxisChartDisplayType | undefined>(() => {
    if (currentExploration.value.chartType === TransactionExplorerChartType.ColumnStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Column100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.ColumnGrouped.value) {
        return 'column';
    } else if (currentExploration.value.chartType === TransactionExplorerChartType.LineGrouped.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothLineGrouped.value) {
        return 'line';
    } else if (currentExploration.value.chartType === TransactionExplorerChartType.AreaStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Area100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothAreaStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothArea100PercentStacked.value) {
        return 'area';
    } else if (currentExploration.value.chartType === TransactionExplorerChartType.BubbleGrouped.value) {
        return 'bubble';
    } else {
        return undefined;
    }
});

const hierarchyChartDisplayType = computed<HierarchyChartDisplayType | undefined>(() => {
    if (currentExploration.value.chartType === TransactionExplorerChartType.Treemap.value) {
        return 'treemap';
    } else if (currentExploration.value.chartType === TransactionExplorerChartType.Sunburst.value) {
        return 'sunburst';
    } else {
        return undefined;
    }
});

const axisChartSmoothCurve = computed<boolean>(() => {
    return (currentExploration.value.chartType === TransactionExplorerChartType.SmoothLineGrouped.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothAreaStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothArea100PercentStacked.value);
});

const axisChartStacked = computed<boolean>(() => {
    return (currentExploration.value.chartType === TransactionExplorerChartType.ColumnStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Column100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.AreaStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Area100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothAreaStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothArea100PercentStacked.value);
});

const axisChart100PercentStacked = computed<boolean>(() => {
    return (currentExploration.value.chartType === TransactionExplorerChartType.Column100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Area100PercentStacked.value
        || currentExploration.value.chartType === TransactionExplorerChartType.SmoothArea100PercentStacked.value);
});

const axisChartShowYearOverYear = computed<boolean>(() => {
    const dimession = currentExploration.value.categoryDimension;

    return dimession === TransactionExplorerDataDimension.DateTimeByYearMonthDay.value
        || dimession === TransactionExplorerDataDimension.DateTimeByYearMonth.value
        || dimession === TransactionExplorerDataDimension.DateTimeByYearQuarter.value
        || dimession === TransactionExplorerDataDimension.DateTimeByYear.value
        || dimession === TransactionExplorerDataDimension.DateTimeByFiscalYear.value;
});

const axisChartShowPeriodOverPeriod = computed<boolean>(() => {
    const dimession = currentExploration.value.categoryDimension;

    return dimession === TransactionExplorerDataDimension.DateTimeByYearMonthDay.value
        || dimession === TransactionExplorerDataDimension.DateTimeByYearMonth.value
        || dimession === TransactionExplorerDataDimension.DateTimeByYearQuarter.value;
});

const axisChartTooltipExtraColumnNames = computed<string[]>(() => {
    const extraColumnNames: string[] = [];
    const dimession = currentExploration.value.categoryDimension;

    if (axisChartShowYearOverYear.value) {
        extraColumnNames.push(tt('Year-over-Year'));
    }

    if (axisChartShowPeriodOverPeriod.value) {
        if (dimession === TransactionExplorerDataDimension.DateTimeByYearQuarter.value) {
            extraColumnNames.push(tt('Quarter-over-Quarter'));
        } else if (dimession === TransactionExplorerDataDimension.DateTimeByYearMonth.value) {
            extraColumnNames.push(tt('Month-over-Month'));
        } else if (dimession === TransactionExplorerDataDimension.DateTimeByYearMonthDay.value) {
            extraColumnNames.push(tt('Day-over-Day'));
        } else {
            extraColumnNames.push(tt('Period-over-Period'));
        }
    }

    return extraColumnNames;
});

function isInAIMode(): boolean {
    return customChart.value?.isInAIMode() ?? false;
}

function isAIGenerating(): boolean {
    return customChart.value?.isAIGenerating() ?? false;
}

function getFormattedI18nParameters(i18nParameters: Record<string, unknown> | undefined): Record<string, string> | undefined {
    if (!i18nParameters) {
        return undefined;
    }

    const formattedParameters: Record<string, string> = {};

    for (const [key, value] of entries(i18nParameters)) {
        if (isNumber(value)) {
            formattedParameters[key] = formatNumberToLocalizedNumeralsWithoutDigitGrouping(value);
        } else if (isString(value)) {
            formattedParameters[key] = value;
        }
    }

    return formattedParameters;
}

function getCategoriedDataDisplayName(info: CategoriedInfo | SeriesInfo): string {
    let name: string = '';
    let needI18n: boolean | undefined = false;
    let i18nParameters: Record<string, unknown> | undefined = undefined;
    let dimessionType: TransactionExplorerDimensionType = TransactionExplorerDimensionType.Other;
    let dimessionValue: TransactionExplorerDataDimensionType = TransactionExplorerDataDimension.None.value;

    if ('categoryName' in info) {
        name = info.categoryName;
        needI18n = info.categoryNameNeedI18n;
        i18nParameters = getFormattedI18nParameters(info.categoryNameI18nParameters);
        dimessionType = info.categoryIdType;
        dimessionValue = currentExploration.value.categoryDimension;
    } else if ('seriesName' in info) {
        name = info.seriesName;
        needI18n = info.seriesNameNeedI18n;
        i18nParameters = getFormattedI18nParameters(info.seriesNameI18nParameters);
        dimessionType = info.seriesIdType;
        dimessionValue = currentExploration.value.seriesDimension;
    }

    const dimession = TransactionExplorerDataDimension.valueOf(dimessionValue);
    let displayName: string = name;

    // convert the name to i18n if needed
    if (needI18n && i18nParameters) {
        displayName = tt(name, i18nParameters);
    } else if (needI18n && !i18nParameters) {
        displayName = tt(name);
    }

    // convert the name to formatted date time if needed
    if (dimession === TransactionExplorerDataDimension.DateTime) {
        const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);
        displayName = dateTime ? formatDateTimeToShortDateTime(dateTime) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByYearMonthDay) {
        const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);
        displayName = dateTime ? formatDateTimeToShortDate(dateTime) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByYearMonth) {
        const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);
        displayName = dateTime ? formatDateTimeToGregorianLikeShortYearMonth(dateTime) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByYearQuarter) {
        const parts = name.split('-');
        const year = parts.length === 2 ? parts[0] : '';
        const quarter = parts.length === 2 ? parseInt(parts[1] as string) : 0;
        const quarterLastMonth = quarter * 3;
        const dateTime = year && quarterLastMonth ? parseDateTimeFromCustomFormat(`${year}-${quarterLastMonth.toString(10).padStart(2, NumeralSystem.WesternArabicNumerals.digitZero)}`, TransactionExplorerDimensionType.YearMonth) : undefined;
        displayName = dateTime ? formatDateTimeToGregorianLikeYearQuarter(dateTime) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByYear) {
        const dateTime = parseDateTimeFromCustomFormat(name, dimessionType);
        displayName = dateTime ? formatDateTimeToGregorianLikeShortYear(dateTime) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByFiscalYear) {
        displayName = formatGregorianYearToGregorianLikeFiscalYear(parseInt(name));
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByDayOfWeek) {
        const weekDay = WeekDay.parse(name);
        displayName = weekDay ? getWeekdayLongName(weekDay) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByDayOfMonth) {
        displayName = getMonthdayShortName(parseInt(name));
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByMonthOfYear) {
        const month = Month.valueOf(parseInt(name));
        displayName = month ? getMonthLongName(month.name) : tt('Unknown');
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByQuarterOfYear) {
        displayName = getQuarterName(parseInt(name));
    } else if (dimession === TransactionExplorerDataDimension.DateTimeByHourOfDay) {
        const dateTime = getCurrentDateTime().set({
            hour: parseInt(name),
            minute: 0,
            second: 0,
            millisecond: 0
        });
        displayName = formatDateTimeToShortTime(dateTime);
    } else if (dimession === TransactionExplorerDataDimension.SourceAccountCurrency || dimession === TransactionExplorerDataDimension.DestinationAccountCurrency) {
        if (!needI18n) {
            displayName = getCurrencyName(name);
        }
    }

    if (dimession === TransactionExplorerDataDimension.SourceAmount
        || dimession === TransactionExplorerDataDimension.DestinationAmount) {
        if (name !== '' && name !== 'none' && Number.isFinite(parseInt(name))) {
            displayName = formatAmountToLocalizedNumerals(parseBigDecimal(name), defaultCurrency.value);
        }
    }

    if (dimession?.isSourceAmountRange || dimession?.isDestinationAmountRange) {
        const rangeParts = name.split('|');

        if (rangeParts && rangeParts.length === 2 && Number.isFinite(parseInt(rangeParts[0] as string)) && Number.isFinite(parseInt(rangeParts[1] as string))) {
            const from = formatAmountToLocalizedNumerals(parseBigDecimal(rangeParts[0] as string), defaultCurrency.value);
            const to = formatAmountToLocalizedNumerals(parseBigDecimal(rangeParts[1] as string), defaultCurrency.value);
            displayName = formatRange(from, to);
        }
    }

    return displayName;
}

function formatDisplayChangeRate(current: BigDecimal, reference: BigDecimal): string {
    if (reference.isZero() && current.isZero()) {
        return formatPercentToLocalizedNumerals(0, 2, '<0.01');
    }

    if (reference.isZero()) {
        return '-';
    }

    const rate = current.subtract(reference).divide(reference).multiply(100).toDoubleNumber();
    return formatPercentToLocalizedNumerals(rate, 2, '<0.01');
}

function getAxisChartTooltipExtraColumnTotalValues(categoryIndex: number, totalValue: BigDecimal, visibleSeriesIds: string[]): string[] {
    const extraColumnValues: string[] = [];

    if (!axisChartShowYearOverYear.value && !axisChartShowPeriodOverPeriod.value) {
        return extraColumnValues;
    }

    if (axisChartShowYearOverYear.value) {
        const yoyReferenceIndex = axisChartCategoryIndexYoYMap.value[categoryIndex];
        let displayChangeRate = '-';

        if (isNumber(yoyReferenceIndex)) {
            let referenceTotalValue: BigDecimal = BIG_DECIMAL_ZERO;

            for (const seriesId of visibleSeriesIds) {
                const seriesDimensionData = seriesDimensionTransactionExplorerDataMap.value[seriesId];

                if (seriesDimensionData && seriesDimensionData.values) {
                    referenceTotalValue = referenceTotalValue.add(seriesDimensionData.values[yoyReferenceIndex] ?? BIG_DECIMAL_ZERO);
                }
            }

            displayChangeRate = formatDisplayChangeRate(totalValue, referenceTotalValue);
        }

        extraColumnValues.push(displayChangeRate);
    }

    if (axisChartShowPeriodOverPeriod.value) {
        const popReferenceIndex = categoryIndex - 1;
        let displayChangeRate = '-';

        if (popReferenceIndex >= 0) {
            let referenceTotalValue: BigDecimal = BIG_DECIMAL_ZERO;

            for (const seriesId of visibleSeriesIds) {
                const seriesDimensionData = seriesDimensionTransactionExplorerDataMap.value[seriesId];

                if (seriesDimensionData && seriesDimensionData.values) {
                    referenceTotalValue = referenceTotalValue.add(seriesDimensionData.values[popReferenceIndex] ?? BIG_DECIMAL_ZERO);
                }
            }

            displayChangeRate = formatDisplayChangeRate(totalValue, referenceTotalValue);
        }

        extraColumnValues.push(displayChangeRate);
    }

    return extraColumnValues;
}

function getAxisChartTooltipExtraColumnValues(seriesId: string, categoryIndex: number, currentValue: BigDecimal): string[] {
    const extraColumnValues: string[] = [];

    if (!axisChartShowYearOverYear.value && !axisChartShowPeriodOverPeriod.value) {
        return extraColumnValues;
    }

    const seriesDimensionData = seriesDimensionTransactionExplorerDataMap.value[seriesId];

    if (!seriesDimensionData || !seriesDimensionData.values) {
        return extraColumnValues;
    }

    const values = seriesDimensionData.values;

    if (axisChartShowYearOverYear.value) {
        const yoyReferenceIndex = axisChartCategoryIndexYoYMap.value[categoryIndex];
        let displayChangeRate = '-';

        if (isNumber(yoyReferenceIndex) && yoyReferenceIndex >= 0 && yoyReferenceIndex < values.length) {
            displayChangeRate = formatDisplayChangeRate(currentValue, values[yoyReferenceIndex] ?? BIG_DECIMAL_ZERO);
        }

        extraColumnValues.push(displayChangeRate);
    }

    if (axisChartShowPeriodOverPeriod.value) {
        const popReferenceIndex = categoryIndex - 1;
        let displayChangeRate = '-';

        if (popReferenceIndex >= 0 && popReferenceIndex < values.length) {
            displayChangeRate = formatDisplayChangeRate(currentValue, values[popReferenceIndex] ?? BIG_DECIMAL_ZERO);
        }

        extraColumnValues.push(displayChangeRate);
    }

    return extraColumnValues;
}

function updateChartType(chartTypeValue: TransactionExplorerChartTypeValue): void {
    if (currentExploration.value.chartType !== chartTypeValue) {
        currentExploration.value.chartType = chartTypeValue;
    }

    const chartType = TransactionExplorerChartType.valueOf(chartTypeValue);

    if (isDefined(chartType?.fixedCategoryDimension)) {
        currentExploration.value.categoryDimension = chartType.fixedCategoryDimension;
    } else if (!isDefined(chartType?.fixedCategoryDimension) && currentExploration.value.categoryDimension === TransactionExplorerDataDimension.GeoLocation.value) {
        currentExploration.value.categoryDimension = TransactionExplorerDataDimension.CategoryDimensionDefault.value;
    }

    if (!chartType?.seriesDimensionRequired) {
        currentExploration.value.seriesDimension = TransactionExplorerDataDimension.None.value;
    }

    if (isDefined(chartType?.fixedSortingType)) {
        currentExploration.value.chartSortingType = chartType.fixedSortingType;
    }
}

function updateCategoryDimensionType(dimensionType: TransactionExplorerDataDimensionType): void {
    if (currentExploration.value.categoryDimension !== dimensionType) {
        currentExploration.value.categoryDimension = dimensionType;
    }

    if (currentExploration.value.seriesDimension === currentExploration.value.categoryDimension) {
        currentExploration.value.seriesDimension = TransactionExplorerDataDimension.None.value;
    }
}

function switchToAIChartMode(): void {
    if (currentExploration.value.chartType !== TransactionExplorerChartType.Custom.value) {
        currentExploration.value.chartType = TransactionExplorerChartType.Custom.value;
    }

    const displayLayout = TransactionExplorerCustomChartDisplayLayout.valueOf(currentExploration.value.customChartDisplayLayout) ?? TransactionExplorerCustomChartDisplayLayout.Default

    if (!displayLayout.showCode) {
        currentExploration.value.customChartDisplayLayout = TransactionExplorerCustomChartDisplayLayout.Default.type;
    }

    customChart.value?.switchToAIChartMode();
}

function showClickedTransactionList({ categoryId, seriesId, title }: { categoryId: string, seriesId?: string, title?: string }): void {
    const categoriedData = explorersStore.categoriedTransactions[categoryId];

    if (!categoriedData) {
        return;
    }

    const seriesData = seriesId ? categoriedData.trasactions[seriesId] : undefined;

    if (!title) {
        if (seriesData) {
            if (currentExploration.value.seriesDimension === TransactionExplorerDataDimension.None.value) {
                title = getCategoriedDataDisplayName(categoriedData);
            } else {
                title = getCategoriedDataDisplayName(seriesData);
            }
        } else {
            title = getCategoriedDataDisplayName(categoriedData);
        }
    }

    transactionListDialog.value?.open({
        title: title,
        categoryId: categoryId,
        seriesId: seriesId
    });
}

function onClickPieChartItem(item: Record<string, unknown>): void {
    if (!item || !('id' in item) || !('dimension' in item)) {
        return;
    }

    const data = (item as unknown) as CategoryDimensionData;
    showClickedTransactionList({
        categoryId: data.id
    });
}

function onClickTrendChartItem(itemId: string, categoryIndex: number): void {
    const categoryData = categoriedDataSortedByDisplayOrder.value[categoryIndex];

    if (categoryData) {
        showClickedTransactionList({
            categoryId: categoryData.originalItem.categoryId,
            seriesId: itemId
        });
    }
}

function onClickHierarchyChartItem(categoryIndex: number, seriesIndex: number): void {
    const categoryData = categoriedDataSortedByDisplayOrder.value[categoryIndex];
    const seriesData = seriesDimensionTransactionExplorerData.value[seriesIndex];

    if (categoryData && seriesData) {
        showClickedTransactionList({
            categoryId: categoryData.originalItem.categoryId,
            seriesId: seriesData.id,
            title: categoryData.name
        });
    }
}

function onClickHeatmapChartItem(categoryIndex: number, seriesIndex: number): void {
    const categoryData = categoriedDataSortedByDisplayOrder.value[categoryIndex];
    const seriesData = seriesDimensionTransactionExplorerData.value[seriesIndex];

    if (categoryData && seriesData) {
        showClickedTransactionList({
            categoryId: categoryData.originalItem.categoryId,
            seriesId: seriesData.id
        });
    }
}

function onClickCalendarHeatmapChartItem(date: string, displayDate: string): void {
    showClickedTransactionList({
        categoryId: date,
        title: displayDate
    });
}

function onClickMapHeatmapChartItem(categoryId: string): void {
    showClickedTransactionList({
        title: tt('Geographic Location'),
        categoryId: categoryId
    });
}

function onClickTransaction(transaction: TransactionInsightDataItem): void {
    emit('click:transaction', transaction);
}

function buildExportResults(): { headers: string[], data: string[][], supportedMermaidCharts?: ExportMermaidChartType[] } | undefined {
    if (currentExploration.value.chartType === TransactionExplorerChartType.Pie.value
        || currentExploration.value.chartType === TransactionExplorerChartType.Donut.value
        || currentExploration.value.chartType === TransactionExplorerChartType.NightingaleRose.value
        || currentExploration.value.chartType === TransactionExplorerChartType.CalendarHeatmap.value) {
        const valueMetric = TransactionExplorerValueMetric.valueOf(currentExploration.value.valueMetric);
        let supportedMermaidCharts: ExportMermaidChartType[] | undefined = undefined;

        if (currentExploration.value.chartType === TransactionExplorerChartType.Pie.value) {
            supportedMermaidCharts = [ ExportMermaidChartType.PieChart ];
        }

        return {
            headers: [
                tt('Name'),
                tt(valueMetric?.name ?? 'Unknown')
            ],
            data: categoryDimensionTransactionExplorerData.value.map(data => [
                data.name,
                valueMetric?.valueType === ChartValueType.Amount ? formatAmountToWesternArabicNumeralsWithoutDigitGrouping(data.value, defaultCurrency.value) : formatBigDecimalToWesternArabicNumeralsWithoutDigitGrouping(data.value)
            ]),
            supportedMermaidCharts: supportedMermaidCharts
        };
    } else if (currentExploration.value.chartType === TransactionExplorerChartType.Radar.value) {
        const results = radarChart.value?.exportData();

        if (!results) {
            return undefined;
        }

        return {
            headers: results.headers,
            data: results.data,
            supportedMermaidCharts: undefined
        };
    } else if (TransactionExplorerChartType.valueOf(currentExploration.value.chartType)?.seriesDimensionRequired && axisChartDisplayType.value) {
        const results = axisChart.value?.exportData();

        if (!results) {
            return undefined;
        }

        let supportedMermaidCharts: ExportMermaidChartType[] | undefined = undefined;

        if (results.headers.length === 2 &&
            (
                currentExploration.value.chartType === TransactionExplorerChartType.ColumnStacked.value ||
                currentExploration.value.chartType === TransactionExplorerChartType.Column100PercentStacked.value ||
                currentExploration.value.chartType === TransactionExplorerChartType.ColumnGrouped.value
            )
        ) {
            supportedMermaidCharts = [ ExportMermaidChartType.XYChartBar ];
        } else if (results.headers.length === 2 &&
            (
                currentExploration.value.chartType === TransactionExplorerChartType.AreaStacked.value ||
                currentExploration.value.chartType === TransactionExplorerChartType.Area100PercentStacked.value ||
                currentExploration.value.chartType === TransactionExplorerChartType.SmoothAreaStacked.value ||
                currentExploration.value.chartType === TransactionExplorerChartType.SmoothArea100PercentStacked.value
            )
        ) {
            supportedMermaidCharts = [ ExportMermaidChartType.XYChartLine ];
        } else if (currentExploration.value.chartType === TransactionExplorerChartType.LineGrouped.value
            || currentExploration.value.chartType === TransactionExplorerChartType.SmoothLineGrouped.value) {
            supportedMermaidCharts = [ ExportMermaidChartType.XYChartLine ];
        }

        return {
            headers: results.headers,
            data: results.data,
            supportedMermaidCharts: supportedMermaidCharts
        };
    } else if (TransactionExplorerChartType.valueOf(currentExploration.value.chartType)?.seriesDimensionRequired && hierarchyChartDisplayType.value) {
        const results = hierarchyChart.value?.exportData();

        if (!results) {
            return undefined;
        }

        return {
            headers: results.headers,
            data: results.data,
            supportedMermaidCharts: undefined
        };
    } else if (TransactionExplorerChartType.valueOf(currentExploration.value.chartType)?.seriesDimensionRequired && currentExploration.value.chartType === TransactionExplorerChartType.Heatmap.value) {
        const results = heatmapChart.value?.exportData();

        if (!results) {
            return undefined;
        }

        return {
            headers: results.headers,
            data: results.data,
            supportedMermaidCharts: undefined
        };
    } else {
        return undefined;
    }
}

defineExpose({
    isInAIMode,
    isAIGenerating,
    switchToAIChartMode,
    buildExportResults
});
</script>
