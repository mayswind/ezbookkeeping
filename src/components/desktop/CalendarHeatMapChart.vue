<template>
    <v-chart autoresize :class="finalClass" :style="finalStyle"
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

import { TextDirection } from '@/core/text.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import { type CalendarGridData, type WeekDayValue } from '@/core/datetime.ts';
import { ThemeType } from '@/core/theme.ts';
import { ChartValueType, type CalendarChartSourceDataItem } from '@/core/chart.ts';

import {
    getObjectOwnFieldCount,
    mapObjectToArray
} from '@/lib/common.ts';

import {
    BIG_DECIMAL_ZERO,
    BIG_DECIMAL_POSITIVE_INFINITY,
    parseBigDecimal,
    isBigDecimal
} from '@/lib/numeral.ts';

import {
    getYearMonthDayDateTime,
    getYearFirstUnixTime,
    getYearLastUnixTime,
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
    data: Record<number, YearlyHeatmapData>;
    minValue: BigDecimal;
    maxValue: BigDecimal;
}

interface YearlyHeatmapData {
    gregorianYear: number;
    displayYear: string;
    calendarGridData: CalendarGridData;
    data: [string, number][]; // second value only used for echarts rendering, the actual value is in allOriginalDataMap of HeatMapData
}

const props = defineProps<{
    class?: string;
    skeleton?: boolean;
    showValue?: boolean;
    enableClickItem?: boolean;
    items: CalendarChartSourceDataItem[];
    valueType: ChartValueType;
    valueTypeName: string;
    translateName?: boolean;
    defaultCurrency?: string;
}>();

const emit = defineEmits<{
    (e: 'click', date: string, displayDate: string, value: BigDecimal): void;
}>();

const theme = useTheme();

const {
    tt,
    getCurrentLanguageTextDirection,
    getAllShortMonthNames,
    getAllMinWeekdayNames,
    getCalendarDisplayLongYearFromDateTime,
    parseDateTimeFromDefaultDate,
    formatDateTimeToLongDate,
    formatChartValueToLocalizedNumerals
} = useI18n();

const userStore = useUserStore();

const visualMapHeight: number = 100;
const calendarHeight: number = 180;
const calendarBottomMargin: number = 10;

const textDirection = computed<TextDirection>(() => getCurrentLanguageTextDirection());
const firstDayOfWeek = computed<WeekDayValue>(() => userStore.currentUserFirstDayOfWeek);
const dayNames = computed<string[]>(() => getAllMinWeekdayNames());
const monthNames = computed<string[]>(() => getAllShortMonthNames());

const isDarkMode = computed<boolean>(() => theme.global.name.value === ThemeType.Dark);
const finalClass = computed<string>(() => {
    let finalClass = '';

    if (props.skeleton) {
        finalClass += 'transition-in';
    }

    if (props.class) {
        finalClass += ` ${props.class}`;
    } else {
        finalClass += ' calendar-heatmap-chart-container';
    }

    return finalClass;
});
const finalStyle = computed<Record<string, string>>(() => {
    const style: Record<string, string> = {};

    if (heatMapData.value.data) {
        const calendarCount = getObjectOwnFieldCount(heatMapData.value.data);
        style['height'] = `${visualMapHeight + calendarCount * calendarHeight + (calendarCount - 1) * calendarBottomMargin}px`;
    }

    return style;
});

const heatMapData = computed<HeatMapData>(() => {
    const allOriginalDataMap: Record<string, BigDecimal> = {};
    const allData: Record<number, YearlyHeatmapData> = {};
    let minValue: BigDecimal = BIG_DECIMAL_POSITIVE_INFINITY;
    let maxValue: BigDecimal = BIG_DECIMAL_ZERO;

    for (const item of props.items) {
        const id = getItemName(item.id);
        const dateTime = parseDateTimeFromDefaultDate(id);

        if (dateTime && isBigDecimal(item.value) && !item.hidden) {
            if (item.value.greaterThan(maxValue)) {
                maxValue = item.value;
            }

            if (item.value.lessThan(minValue)) {
                minValue = item.value;
            }

            const year: number = dateTime.getGregorianCalendarYear();
            let data: YearlyHeatmapData | undefined = allData[year];

            if (!data) {
                data = {
                    gregorianYear: year,
                    displayYear: getCalendarDisplayLongYearFromDateTime(dateTime),
                    calendarGridData: generateCalendarGridData(getYearFirstUnixTime(year), getYearLastUnixTime(year), firstDayOfWeek.value),
                    data: []
                };
                allData[year] = data;
            }

            allOriginalDataMap[dateTime.getGregorianCalendarYearDashMonthDashDay()] = item.value;
            data.data.push([dateTime.getGregorianCalendarYearDashMonthDashDay(), item.value.toDoubleNumber()]);
        }
    }

    const ret: HeatMapData = {
        allOriginalDataMap: allOriginalDataMap,
        data: allData,
        minValue: minValue.isPositiveInfinity() ? BIG_DECIMAL_ZERO : minValue,
        maxValue: maxValue
    };

    return ret;
});

const chartOptions = computed<object>(() => {
    const yearlyData = mapObjectToArray(heatMapData.value.data, item => item);

    return {
        tooltip: {
            backgroundColor: getChartBackgroundColor(isDarkMode.value),
            borderColor: getChartBackgroundColor(isDarkMode.value),
            textStyle: {
                color: getChartTooltipTextColor(isDarkMode.value)
            },
            formatter: (params: CallbackDataParams) => {
                if (!props.showValue) {
                    return '';
                }

                const dataItem = params.data as [number, number, number, string];
                const dateTime = dataItem && dataItem[3] ? parseDateTimeFromDefaultDate(dataItem[3]) : '';
                const name = props.valueTypeName;
                const value: BigDecimal | undefined = dataItem && dataItem[3] ? heatMapData.value.allOriginalDataMap[dataItem[3]] : undefined;
                const displayValue: string = value ? formatChartValueToLocalizedNumerals(value, props.valueType, props.defaultCurrency) : '';

                return (dateTime ? `<div class="d-inline-flex">${formatDateTimeToLongDate(dateTime)}</div><br/>` : '')
                    + `<div><span class="chart-pointer" style="background-color: ${params.color}"></span>`
                    + `<span>${name}</span>`
                    + `<span class="ms-5">${displayValue}</span>`
                    + '</div>';
            }
        },
        visualMap: [
            {
                show: false,
                seriesIndex: yearlyData.map((_, index) => index * 2),
                dimension: 2,
                min: 0,
                max: 0,
                inRange: {
                    color: [ isDarkMode.value ? '#060504' : '#ffffff' ]
                }
            },
            {
                type: 'continuous',
                seriesIndex: yearlyData.map((_, index) => index * 2 + 1),
                dimension: 2,
                orient: 'horizontal',
                top: 0,
                left: 'center',
                inverse: textDirection.value === TextDirection.RTL,
                itemHeight: 320,
                min: heatMapData.value.minValue.toDoubleNumber(),
                max: heatMapData.value.maxValue.toDoubleNumber(),
                calculable: true,
                inRange: {
                    color: isDarkMode.value ? [ '#1a1a1a', '#c67e48' ] : [ '#faf8f4', '#c67e48' ]
                },
                textStyle: {
                    color: getChartLabelTextColor(isDarkMode.value)
                },
                formatter: (value: number) => {
                    if (!props.showValue) {
                        return '';
                    }

                    let actualValue: BigDecimal = parseBigDecimal(value);

                    if (value === heatMapData.value.minValue.toDoubleNumber()) {
                        actualValue = heatMapData.value.minValue;
                    } else if (value === heatMapData.value.maxValue.toDoubleNumber()) {
                        actualValue = heatMapData.value.maxValue;
                    }

                    return formatChartValueToLocalizedNumerals(actualValue, props.valueType, props.defaultCurrency);
                }
            }
        ],
        grid: yearlyData.map((_, index) => {
            return {
                left: textDirection.value === TextDirection.RTL ? 20 : 70,
                top: visualMapHeight + index * (calendarHeight + calendarBottomMargin),
                right: textDirection.value === TextDirection.RTL ? 70 : 20,
                height: 140
            };
        }),
        xAxis: yearlyData.map((item, index) => {
            return {
                type: 'category',
                gridIndex: index,
                data: item.calendarGridData.weeks,
                inverse: textDirection.value === TextDirection.RTL,
                show: false
            };
        }),
        yAxis: yearlyData.map((_, index) => {
            return {
                type: 'category',
                gridIndex: index,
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
            };
        }),
        series: yearlyData.flatMap((item, index) => {
            return [{
                type: 'custom',
                renderItem: renderCalendarItem,
                encode: { x: 0, y: 1 },
                xAxisIndex: index,
                yAxisIndex: index,
                animation: false,
                silent: true,
                data: item.calendarGridData.data,
                tooltip: {
                    show: false
                }
            }, {
                type: 'custom',
                renderItem: renderCalendarItem,
                encode: { x: 0, y: 1 },
                xAxisIndex: index,
                yAxisIndex: index,
                animation: !props.skeleton,
                data: item.data.map(dataItem => {
                    const position = item.calendarGridData.datePositions[dataItem[0]]!;
                    return [position[0], position[1], dataItem[1], dataItem[0]];
                })
            }];
        })
    };
});

function getItemName(name: string): string {
    return props.translateName ? tt(name) : name;
}

function renderCalendarItem(params: CustomSeriesRenderItemParams, api: CustomSeriesRenderItemAPI): CustomSeriesRenderItemReturn {
    const point = api.coord([api.value(0), api.value(1)]);
    const cellSize = api.size!([1, 1]) as number[];
    const isBackground = params.seriesIndex % 2 === 0;
    // Keep the colored cell inside the calendar's one-pixel grid border.
    const inset = isBackground ? 0 : 0.5;
    const cell: NonNullable<CustomSeriesRenderItemReturn> = {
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

    if (!isBackground || params.dataIndex !== 0) {
        return cell;
    }

    const item = mapObjectToArray(heatMapData.value.data, item => item)[params.seriesIndex / 2]!;
    const firstPoint = api.coord([0, 0]);
    const direction = textDirection.value === TextDirection.RTL ? -1 : 1;
    const top = firstPoint[1]! - cellSize[1]! / 2;
    const children: NonNullable<CustomSeriesRenderItemReturn>[] = [cell, {
        type: 'text',
        z2: 30,
        x: firstPoint[0]! - direction * (cellSize[0]! / 2 + 30),
        y: top + 70,
        rotation: Math.PI / 2,
        style: {
            text: item.displayYear,
            fill: getChartLabelTextColor(isDarkMode.value),
            font: api.font({ fontSize: 20, fontWeight: 'bolder', fontFamily: 'sans-serif' }),
            align: 'center',
            verticalAlign: textDirection.value === TextDirection.RTL ? 'top' : 'bottom'
        }
    }];

    for (let month = 1; month <= 12; month++) {
        const firstDate = getYearMonthDayDateTime(item.gregorianYear, month, 1);
        const position = item.calendarGridData.datePositions[firstDate.getGregorianCalendarYearDashMonthDashDay()]!;
        const nextPosition = item.calendarGridData.datePositions[firstDate.add(1, 'months').getGregorianCalendarYearDashMonthDashDay()];
        const nextBoundary = nextPosition ? nextPosition[0] + (nextPosition[1] > 0 ? 1 : 0) : item.calendarGridData.weeks.length;

        children.push({
            type: 'text',
            z2: 30,
            x: firstPoint[0]! + direction * ((position[0] + nextBoundary) / 2 - 0.5) * cellSize[0]!,
            y: top - 10,
            style: {
                text: monthNames.value[month - 1],
                fill: getChartLabelTextColor(isDarkMode.value),
                font: api.font({ fontSize: 12 }),
                align: 'center',
                verticalAlign: 'bottom'
            }
        });
    }

    return {
        type: 'group',
        children: children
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
.calendar-heatmap-chart-container {
    width: 100%;
    margin-top: 10px;
}
</style>
