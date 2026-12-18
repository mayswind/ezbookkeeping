<template>
    <v-chart autoresize :class="finalClass"
             :option="chartOptions" :update-options="{ notMerge: true }"
             @click="clickItem" />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTheme } from 'vuetify';

import type { ECElementEvent } from 'echarts/core';
import type {
    CallbackDataParams,
    CustomSeriesRenderItemAPI,
    CustomSeriesRenderItemParams,
    CustomSeriesRenderItemReturn
} from 'echarts/types/dist/shared';

import { useI18n } from '@/locales/helpers.ts';

import { useUserStore } from '@/stores/user.ts';

import { reversedItemAndIndex } from '@/core/base.ts';
import { TextDirection } from '@/core/text.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { type CalendarGridData, type WeekDayValue } from '@/core/datetime.ts';
import { ThemeType } from '@/core/theme.ts';
import {
    type CalendarChartSourceDataItem,
    ChartValueType,
    TransactionCalendarHeatmapOutlierColorMode
} from '@/core/chart.ts';
import { DISPLAY_HIDDEN_AMOUNT } from '@/consts/numeral.ts';

import { isNumber, isInteger } from '@/lib/common.ts';

import {
    BIG_DECIMAL_ZERO,
    BIG_DECIMAL_POSITIVE_INFINITY,
    parseBigDecimal,
    isBigDecimal
} from '@/lib/numeral.ts';

import {
    generateCalendarGridData
} from '@/lib/datetime.ts';

import {
    getChartBackgroundColor,
    getChartBorderColor,
    getChartLabelTextColor,
    getChartTooltipTextColor
} from '@/lib/color.ts';

interface HeatMapData {
    allOriginalDataMap: Record<string, BigDecimal>;
    data: [string, number][]; // second value only used for echarts rendering, the actual value is in allOriginalDataMap
    minValue: BigDecimal;
    maxValue: BigDecimal;
    outlierThreshold?: BigDecimal;
}

const props = defineProps<{
    class?: string;
    skeleton?: boolean;
    showValue?: boolean;
    enableClickItem?: boolean;
    startTime: number;
    endTime: number;
    items: CalendarChartSourceDataItem[];
    valueType: ChartValueType;
    valueTypeName: string;
    translateName?: boolean;
    defaultCurrency?: string;
    outlierColorMode?: TransactionCalendarHeatmapOutlierColorMode;
    outlierTopCount?: number;
    outlierAmountThreshold?: number;
}>();

const emit = defineEmits<{
    (e: 'click', date: string, displayDate: string, value: BigDecimal): void;
}>();

const theme = useTheme();

const {
    tt,
    getCurrentLanguageTextDirection,
    getAllMinWeekdayNames,
    parseDateTimeFromDefaultDate,
    formatDateTimeToLongDate,
    formatAmountToLocalizedNumeralsWithCurrency,
    formatChartValueToLocalizedNumerals
} = useI18n();

const userStore = useUserStore();

const textDirection = computed<TextDirection>(() => getCurrentLanguageTextDirection());
const firstDayOfWeek = computed<WeekDayValue>(() => userStore.currentUserFirstDayOfWeek);
const dayNames = computed<string[]>(() => getAllMinWeekdayNames());

const isDarkMode = computed<boolean>(() => theme.global.name.value === ThemeType.Dark);
const finalClass = computed<string>(() => {
    let finalClass = '';

    if (props.skeleton) {
        finalClass += 'transition-in';
    }

    if (props.class) {
        finalClass += ` ${props.class}`;
    } else {
        finalClass += ' date-range-calendar-heatmap-chart-container';
    }

    return finalClass;
});

const calendarGridData = computed<CalendarGridData>(() => generateCalendarGridData(props.startTime, props.endTime, firstDayOfWeek.value));

const heatMapData = computed<HeatMapData>(() => {
    const allOriginalDataMap: Record<string, BigDecimal> = {};
    const data: [string, number][] = [];
    const topAmounts: BigDecimal[] = [];
    const topAmountCounts: Record<string, number> = {};
    const topCount = props.outlierColorMode === TransactionCalendarHeatmapOutlierColorMode.TopCount && isInteger(props.outlierTopCount) ? props.outlierTopCount : 0;
    let minValue: BigDecimal = BIG_DECIMAL_POSITIVE_INFINITY;
    let maxValue: BigDecimal = BIG_DECIMAL_ZERO;

    for (const item of props.items) {
        const id = getItemName(item.id);
        const dateTime = parseDateTimeFromDefaultDate(id);

        if (!dateTime || dateTime.getUnixTime() < props.startTime || dateTime.getUnixTime() > props.endTime || !isBigDecimal(item.value) || item.hidden) {
            continue;
        }

        if (item.value.greaterThan(maxValue)) {
            maxValue = item.value;
        }

        if (item.value.lessThan(minValue)) {
            minValue = item.value;
        }

        const date = dateTime.getGregorianCalendarYearDashMonthDashDay();
        allOriginalDataMap[date] = item.value;
        data.push([date, item.value.toDoubleNumber()]);

        if (topCount > 0) {
            const amountKey = item.value.toString();

            if (isNumber(topAmountCounts[amountKey])) {
                topAmountCounts[amountKey]++;
            } else if (topAmounts.length < topCount + 1) {
                topAmounts.push(item.value);
                topAmounts.sort((a, b) => a.compareTo(b));
                topAmountCounts[amountKey] = 1;
            } else if (item.value.greaterThan(topAmounts[0]!)) {
                const removedAmount = topAmounts[0]!;
                topAmounts[0] = item.value;
                topAmounts.sort((a, b) => a.compareTo(b));
                topAmountCounts[amountKey] = 1;
                delete topAmountCounts[removedAmount.toString()];
            }
        }
    }

    let outlierThreshold: BigDecimal | undefined;

    if (topAmounts.length > 0) {
        const targetCount: number = Math.min(topCount, data.length);
        let countedDays: number = 0;

        for (const [amount, index] of reversedItemAndIndex(topAmounts)) {
            countedDays += topAmountCounts[amount.toString()] ?? 0;

            if (countedDays >= targetCount) {
                outlierThreshold = index > 0 ? (topAmounts[index - 1] ?? amount.subtract(1)) : amount.subtract(1);
                break;
            }
        }
    } else if (props.outlierColorMode === TransactionCalendarHeatmapOutlierColorMode.AboveAmount && isInteger(props.outlierAmountThreshold)) {
        outlierThreshold = parseBigDecimal(props.outlierAmountThreshold);
    }

    return {
        allOriginalDataMap: allOriginalDataMap,
        data: data,
        minValue: minValue.isPositiveInfinity() ? BIG_DECIMAL_ZERO : minValue,
        maxValue: maxValue,
        outlierThreshold: outlierThreshold
    };
});

const chartOptions = computed<object>(() => {
    const outlierThreshold = heatMapData.value.outlierThreshold?.toDoubleNumber();

    return {
        tooltip: {
            backgroundColor: getChartBackgroundColor(isDarkMode.value),
            borderColor: getChartBackgroundColor(isDarkMode.value),
            textStyle: {
                color: getChartTooltipTextColor(isDarkMode.value)
            },
            formatter: (params: CallbackDataParams) => {
                const dataItem = params.data as [number, number, number, string];
                const dateTime = dataItem && dataItem[3] ? parseDateTimeFromDefaultDate(dataItem[3]) : '';
                const value: BigDecimal | undefined = dataItem && dataItem[3] ? heatMapData.value.allOriginalDataMap[dataItem[3]] : undefined;
                let displayValue: string = '';

                if (props.showValue && value) {
                    displayValue = formatChartValueToLocalizedNumerals(value, props.valueType, props.defaultCurrency);
                } else if (!props.showValue) {
                    displayValue = formatAmountToLocalizedNumeralsWithCurrency(DISPLAY_HIDDEN_AMOUNT, props.defaultCurrency);
                } else {
                    displayValue = '';
                }

                return (dateTime ? `<div class="d-inline-flex">${formatDateTimeToLongDate(dateTime)}</div><br/>` : '')
                    + `<div><span class="chart-pointer" style="background-color: ${params.color}"></span>`
                    + `<span>${props.valueTypeName}</span>`
                    + `<span class="ms-5">${displayValue}</span>`
                    + '</div>';
            }
        },
        visualMap: [{
            show: false,
            seriesIndex: 0,
            dimension: 2,
            min: 0,
            max: 0,
            inRange: {
                color: [ isDarkMode.value ? '#060504' : '#ffffff' ]
            }
        }, {
            show: false,
            seriesIndex: 1,
            dimension: 2,
            min: isNumber(outlierThreshold) && outlierThreshold < heatMapData.value.minValue.toDoubleNumber() ? outlierThreshold - 1 : heatMapData.value.minValue.toDoubleNumber(),
            max: outlierThreshold ?? heatMapData.value.maxValue.toDoubleNumber(),
            unboundedRange: !isNumber(outlierThreshold),
            inRange: {
                color: isDarkMode.value ? [ '#1a1a1a', '#c67e48' ] : [ '#faf8f4', '#c67e48' ]
            },
            outOfRange: {
                color: isDarkMode.value ? '#a0a0a0' : '#8f8f8f'
            }
        }],
        grid: {
            left: textDirection.value === TextDirection.RTL ? 20 : 40,
            top: 0,
            right: textDirection.value === TextDirection.RTL ? 40 : 20,
            bottom: 10
        },
        xAxis: [
            {
                type: 'category',
                data: calendarGridData.value.weeks,
                inverse: textDirection.value === TextDirection.RTL,
                show: false
            }
        ],
        yAxis: [
            {
                type: 'category',
                data: dayNames.value.slice(firstDayOfWeek.value).concat(dayNames.value.slice(0, firstDayOfWeek.value)),
                inverse: true,
                position: textDirection.value === TextDirection.RTL ? 'right' : 'left',
                axisLine: {
                    show: false
                },
                axisTick: {
                    show: false
                },
                splitLine: {
                    show: false
                },
                axisLabel: {
                    interval: 0,
                    margin: 10,
                    color: getChartLabelTextColor(isDarkMode.value)
                }
            }
        ],
        series: [{
            type: 'custom',
            renderItem: renderCalendarItem,
            encode: { x: 0, y: 1 },
            animation: false,
            silent: true,
            data: calendarGridData.value.data,
            tooltip: {
                show: false
            }
        }, {
            type: 'custom',
            renderItem: renderCalendarItem,
            encode: { x: 0, y: 1 },
            animation: !props.skeleton,
            data: heatMapData.value.data.map(item => {
                const position = calendarGridData.value.datePositions[item[0]]!;
                return [position[0], position[1], item[1], item[0]];
            })
        }]
    };
});

function getItemName(name: string): string {
    return props.translateName ? tt(name) : name;
}

function renderCalendarItem(params: CustomSeriesRenderItemParams, api: CustomSeriesRenderItemAPI): CustomSeriesRenderItemReturn {
    const point = api.coord([api.value(0), api.value(1)]);
    const cellSize = api.size!([1, 1]) as number[];
    const isBackground = params.seriesIndex === 0;
    // Keep the colored cell inside the calendar's one-pixel grid border.
    const inset = isBackground ? 0 : 0.5;

    return {
        type: 'rect',
        z2: isBackground ? 0 : 1,
        shape: {
            x: point[0]! - cellSize[0]! / 2 + inset,
            y: point[1]! - cellSize[1]! / 2 + inset,
            width: Math.max(cellSize[0]! - inset * 2, 0),
            height: Math.max(cellSize[1]! - inset * 2, 0)
        },
        style: {
            fill: api.visual('color'),
            ...(isBackground ? {
                stroke: getChartBorderColor(isDarkMode.value),
                lineWidth: 1
            } : {})
        },
        emphasisDisabled: isBackground,
        emphasis: {
            z2: 11,
            style: {
                shadowBlur: 6,
                shadowColor: isDarkMode.value ? 'rgba(255, 255, 255, 0.5)' : 'rgba(0, 0, 0, 0.5)'
            }
        }
    };
}

function clickItem(e: ECElementEvent): void {
    if (!props.enableClickItem || e.componentType !== 'series') {
        return;
    }

    const dataItem = e.data as [number, number, number, string];

    if (!dataItem || !dataItem[3]) {
        return;
    }

    const date = dataItem[3];
    const dateTime = parseDateTimeFromDefaultDate(date);
    const displayDate = dateTime ? formatDateTimeToLongDate(dateTime) : '';
    const value: BigDecimal = heatMapData.value.allOriginalDataMap[date] ?? BIG_DECIMAL_ZERO;
    emit('click', date, displayDate, value);
}
</script>

<style scoped>
.date-range-calendar-heatmap-chart-container {
    width: 100%;
    height: 100%;
}
</style>
