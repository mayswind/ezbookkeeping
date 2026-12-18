<template>
    <v-chart autoresize class="goal-saving-chart" :option="chartOptions" :update-options="{ notMerge: true }"/>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useTheme } from 'vuetify';

import { useGoalDisplay } from '@/views/desktop/goals/GoalPageBase.ts';

import type { GoalMonthValue } from '@/lib/goal.ts';

const props = defineProps<{
    months: GoalMonthValue[]; // oldest first, the last item is this month so far
    startYearMonth: number; // months before this one are shown greyed out
    target: number;
    projectedMonthEnd: number | null;
    currency: string;
}>();

const theme = useTheme();
const { formatGoalAmount, formatGoalYearMonth, getMonthShortName } = useGoalDisplay();

const chartOptions = computed<object>(() => {
    const colors = theme.current.value.colors;
    const textColor = colors['on-surface'] as string;
    const primaryColor = colors['primary'] as string;

    const labels: string[] = [];
    const saved: object[] = [];
    const expected: (number | null)[] = [];
    const lastIndex = props.months.length - 1;

    props.months.forEach((month, index) => {
        const beforeStart = month.yearMonth < props.startYearMonth;
        const missed = month.complete && month.value < props.target;
        let opacity = 1;

        if (beforeStart) {
            opacity = 0.25;
        } else if (missed) {
            opacity = 0.5;
        }

        labels.push(getMonthShortName(month.yearMonth));
        saved.push({
            value: month.value,
            itemStyle: { color: primaryColor, opacity: opacity, borderRadius: [4, 4, 0, 0] }
        });

        if (index === lastIndex && !month.complete && props.projectedMonthEnd !== null && props.projectedMonthEnd > month.value) {
            expected.push(props.projectedMonthEnd - month.value);
        } else {
            expected.push(null);
        }
    });

    const hasExpected = expected.some(value => value !== null);

    const series: object[] = [
        {
            id: 'saved',
            name: 'Saved',
            type: 'bar',
            data: saved,
            stack: 'saving',
            stackStrategy: 'all',
            barMaxWidth: 40
        }
    ];

    if (hasExpected) {
        series.push({
            id: 'expected',
            name: 'Expected rest of the month',
            type: 'bar',
            data: expected,
            stack: 'saving',
            stackStrategy: 'all',
            barMaxWidth: 40,
            itemStyle: {
                color: primaryColor,
                opacity: 0.35,
                borderRadius: [4, 4, 0, 0],
                decal: { symbol: 'rect', symbolSize: 1, rotation: Math.PI / 4, dashArrayX: [1, 0], dashArrayY: [2, 4], color: primaryColor }
            }
        });
    }

    series.push({
        id: 'target',
        name: 'Goal',
        type: 'line',
        data: props.months.map(() => props.target),
        symbol: 'none',
        silent: true,
        lineStyle: { color: textColor, width: 2 },
        itemStyle: { color: textColor },
        endLabel: {
            show: true,
            color: textColor,
            fontWeight: 600,
            formatter: () => `Goal ${formatGoalAmount(props.target, props.currency)}`
        },
        tooltip: { show: false }
    });

    return {
        animation: false,
        grid: { left: 8, right: 110, top: 40, bottom: 8, containLabel: true },
        legend: {
            top: 0,
            left: 0,
            data: series.filter(item => (item as { id: string }).id !== 'target').map(item => (item as { name: string }).name),
            textStyle: { color: textColor }
        },
        tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            formatter: (params: { dataIndex: number }[]) => {
                const index = params[0]?.dataIndex ?? 0;
                const month = props.months[index];

                if (!month) {
                    return '';
                }

                const lines = [`<b>${formatGoalYearMonth(month.yearMonth)}</b>`];

                if (!month.complete) {
                    lines.push(`${formatGoalAmount(month.value, props.currency)} so far`);

                    if (props.projectedMonthEnd !== null) {
                        lines.push(`~${formatGoalAmount(props.projectedMonthEnd, props.currency)} expected`);
                    }
                } else if (month.value >= props.target) {
                    lines.push(`${formatGoalAmount(month.value, props.currency)} · hit`);
                } else {
                    lines.push(`${formatGoalAmount(month.value, props.currency)} · missed by ${formatGoalAmount(props.target - month.value, props.currency)}`);
                }

                if (month.yearMonth < props.startYearMonth) {
                    lines.push('Before this goal started');
                }

                return lines.join('<br/>');
            }
        },
        xAxis: {
            type: 'category',
            data: labels,
            axisLabel: { color: textColor },
            axisLine: { lineStyle: { color: textColor, opacity: 0.3 } }
        },
        yAxis: {
            type: 'value',
            max: (value: { max: number }) => Math.max(value.max, props.target, props.projectedMonthEnd ?? 0) * 1.1,
            axisLabel: { color: textColor, formatter: (value: number) => formatGoalAmount(value, props.currency) },
            splitLine: { lineStyle: { color: textColor, opacity: 0.08 } }
        },
        series: series
    };
});
</script>

<style>
.goal-saving-chart {
    width: 100%;
    height: 320px;
}
</style>
