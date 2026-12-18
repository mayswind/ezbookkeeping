<template>
    <v-chart autoresize class="goal-forecast-chart" :option="chartOptions" :update-options="{ notMerge: true }"/>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTheme } from 'vuetify';

import { useGoalDisplay } from '@/views/desktop/goals/GoalPageBase.ts';

import type { GoalRateRange, YearMonthDayValue } from '@/lib/goal.ts';
import { addMonthsToDate } from '@/lib/goal.ts';

export interface GoalForecastChartPoint {
    readonly x: number; // months from today, 0 is today
    readonly value: number;
}

export interface GoalForecastChartPace {
    readonly fromX: number;
    readonly fromValue: number;
    readonly toX: number;
    readonly toValue: number;
}

const props = defineProps<{
    history: GoalForecastChartPoint[]; // oldest first, the last point is today
    current: number;
    target: number;
    currency: string;
    today: YearMonthDayValue;
    rate: number | null; // projected change per month
    forecastX: number | null; // months from today when the projection reaches the target
    band?: GoalRateRange | null; // slower / stronger months band
    pace?: GoalForecastChartPace | null; // pace needed to reach the target on the target date
    targetDateX?: number | null;
    valueName: string;
    projectionName: string;
    paceName?: string;
}>();

const MAX_FUTURE_MONTHS = 120;
const TOOLTIP_SERIES_IDS = ['actual', 'projection', 'pace'];

const theme = useTheme();
const { formatGoalAmount, formatGoalMonth, getMonthShortName } = useGoalDisplay();

function getMonthLabel(x: number, short: boolean): string {
    const date = addMonthsToDate(props.today, x);

    if (short) {
        return `${getMonthShortName(date.year * 100 + date.month)} ’${(date.year % 100).toString().padStart(2, '0')}`;
    }

    return formatGoalMonth(date);
}

function clampToTarget(value: number): number {
    return props.target >= props.current ? Math.min(value, props.target) : value;
}

const chartOptions = computed<object>(() => {
    const colors = theme.current.value.colors;
    const textColor = colors['on-surface'] as string;
    const primaryColor = colors['primary'] as string;

    const minX = props.history.length ? Math.floor(Math.min(...props.history.map(point => point.x), 0)) : 0;
    let maxX = Math.max(6, props.targetDateX ?? 0, props.forecastX ?? 0);

    if (props.band && props.band.low > 0 && props.current < props.target) {
        maxX = Math.max(maxX, (props.target - props.current) / props.band.low);
    }

    maxX = Math.min(Math.ceil(maxX + 2), MAX_FUTURE_MONTHS);

    const xRange = maxX - minX;
    const xInterval = xRange <= 18 ? 3 : (xRange <= 40 ? 6 : 12);

    const series: object[] = [];
    const allValues: number[] = [props.target, props.current, ...props.history.map(point => point.value)];

    if (props.band && props.current < props.target) {
        const baseData: number[][] = [];
        const rangeData: number[][] = [];

        for (let x = 0; x <= maxX; x++) {
            const low = clampToTarget(props.current + props.band.low * x);
            const high = clampToTarget(props.current + props.band.high * x);
            baseData.push([x, Math.min(low, high)]);
            rangeData.push([x, Math.abs(high - low)]);
            allValues.push(low, high);
        }

        series.push({
            id: 'bandBase',
            type: 'line',
            data: baseData,
            stack: 'band',
            stackStrategy: 'all',
            symbol: 'none',
            silent: true,
            lineStyle: { opacity: 0 },
            tooltip: { show: false }
        }, {
            id: 'bandRange',
            name: 'Slower to stronger months',
            type: 'line',
            data: rangeData,
            stack: 'band',
            stackStrategy: 'all',
            symbol: 'none',
            silent: true,
            lineStyle: { opacity: 0 },
            areaStyle: { color: primaryColor, opacity: 0.18 },
            tooltip: { show: false }
        });
    }

    series.push({
        id: 'target',
        name: 'Goal',
        type: 'line',
        data: [[minX, props.target], [maxX, props.target]],
        symbol: 'none',
        silent: true,
        lineStyle: { color: textColor, width: 1, opacity: 0.8 },
        itemStyle: { color: textColor },
        endLabel: {
            show: true,
            color: textColor,
            fontWeight: 600,
            formatter: () => `Goal ${formatGoalAmount(props.target, props.currency)}`
        },
        tooltip: { show: false }
    });

    if (props.pace) {
        series.push({
            id: 'pace',
            name: props.paceName ?? 'Pace needed',
            type: 'line',
            data: [[props.pace.fromX, props.pace.fromValue], [props.pace.toX, props.pace.toValue]],
            symbol: 'none',
            lineStyle: { color: textColor, width: 2, type: [4, 4], opacity: 0.45 },
            itemStyle: { color: textColor }
        });
    }

    if (props.targetDateX !== null && props.targetDateX !== undefined && props.targetDateX <= maxX) {
        series.push({
            id: 'targetDate',
            type: 'scatter',
            data: [[props.targetDateX, props.target]],
            symbol: 'rect',
            symbolSize: [2, 14],
            silent: true,
            itemStyle: { color: textColor, opacity: 0.6 },
            label: { show: true, position: 'bottom', color: textColor, opacity: 0.7, formatter: () => 'Target date' },
            tooltip: { show: false }
        });
    }

    if (props.rate !== null && props.current < props.target) {
        const endX = props.forecastX !== null ? Math.min(props.forecastX, maxX) : maxX;
        const endValue = clampToTarget(props.current + props.rate * endX);
        const projection: number[][] = [[0, props.current]];

        for (let x = 1; x < endX; x++) {
            projection.push([x, clampToTarget(props.current + props.rate * x)]);
        }

        projection.push([endX, endValue]);
        allValues.push(endValue);

        series.push({
            id: 'projection',
            name: props.projectionName,
            type: 'line',
            data: projection,
            symbol: 'none',
            lineStyle: { color: primaryColor, width: 2, type: [6, 5] },
            itemStyle: { color: primaryColor }
        });

        if (props.forecastX !== null) {
            const reachedText = props.forecastX <= maxX ? `Reached ${getMonthLabel(props.forecastX, false)}` : `Beyond ${getMonthLabel(maxX, false)}`;

            series.push({
                id: 'forecastPoint',
                type: 'scatter',
                data: [[endX, endValue]],
                symbolSize: 12,
                silent: true,
                itemStyle: { color: colors['surface'] as string, borderColor: primaryColor, borderWidth: 2.5 },
                label: {
                    show: true,
                    position: 'top',
                    distance: 12,
                    color: colors['surface'] as string,
                    backgroundColor: textColor,
                    padding: [3, 8],
                    borderRadius: 6,
                    fontWeight: 600,
                    formatter: () => reachedText
                },
                tooltip: { show: false },
                z: 10
            });
        }
    }

    series.push({
        id: 'actual',
        name: props.valueName,
        type: 'line',
        data: [...props.history.map(point => [point.x, point.value]), [0, props.current]],
        symbol: 'none',
        lineStyle: { color: primaryColor, width: 2.5 },
        itemStyle: { color: primaryColor },
        z: 5
    }, {
        id: 'today',
        type: 'scatter',
        data: [[0, props.current]],
        symbolSize: 10,
        silent: true,
        itemStyle: { color: primaryColor, borderColor: colors['surface'] as string, borderWidth: 2 },
        tooltip: { show: false },
        z: 10
    });

    const minValue = Math.min(...allValues, 0);
    const maxValue = Math.max(...allValues);

    return {
        animation: false,
        grid: { left: 8, right: 120, top: 48, bottom: 8, containLabel: true },
        legend: {
            top: 0,
            left: 0,
            data: series.filter(item => (item as { name?: string }).name && (item as { id: string }).id !== 'target').map(item => (item as { name: string }).name),
            textStyle: { color: textColor }
        },
        tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'line', lineStyle: { color: textColor, opacity: 0.5 } },
            formatter: (params: { seriesId: string, seriesName: string, value: number[], marker: string, axisValue: number }[]) => {
                const visible = params.filter(param => TOOLTIP_SERIES_IDS.includes(param.seriesId));

                if (!visible.length) {
                    return '';
                }

                const first = visible[0];
                const x = typeof first?.axisValue === 'number' ? first.axisValue : (first?.value[0] ?? 0);
                const lines = [`<b>${getMonthLabel(x, false)}</b>`];

                for (const param of visible) {
                    lines.push(`${param.marker}${param.seriesName}: ${formatGoalAmount(param.value[1] ?? 0, props.currency)}`);
                }

                return lines.join('<br/>');
            }
        },
        xAxis: {
            type: 'value',
            min: minX,
            max: maxX,
            interval: xInterval,
            axisLabel: { color: textColor, showMinLabel: false, showMaxLabel: false, formatter: (value: number) => getMonthLabel(value, true) },
            axisLine: { lineStyle: { color: textColor, opacity: 0.3 } },
            splitLine: { show: false }
        },
        yAxis: {
            type: 'value',
            min: minValue < 0 ? undefined : 0,
            max: (value: { max: number }) => Math.max(value.max, maxValue) * 1.08,
            axisLabel: { color: textColor, formatter: (value: number) => formatGoalAmount(value, props.currency) },
            splitLine: { lineStyle: { color: textColor, opacity: 0.08 } }
        },
        series: series
    };
});
</script>

<style>
.goal-forecast-chart {
    width: 100%;
    height: 320px;
}
</style>
