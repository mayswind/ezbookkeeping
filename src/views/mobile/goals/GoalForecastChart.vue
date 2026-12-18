<template>
    <div class="goal-mobile-chart">
        <div class="goal-mobile-chart-readout">{{ selectedColumn ? selectedColumn.readout : 'Tap a month for its value' }}</div>
        <svg ref="svgElement" class="goal-mobile-chart-svg" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" role="img" :aria-label="ariaLabel"
             @click="onClick">
            <defs>
                <clipPath :id="clipId">
                    <rect :x="PLOT_LEFT" :y="PLOT_TOP" :width="PLOT_WIDTH" :height="PLOT_HEIGHT"></rect>
                </clipPath>
                <pattern :id="hatchId" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                    <rect width="6" height="6" class="goal-mobile-chart-hatch-bg"></rect>
                    <rect width="2" height="6" class="goal-mobile-chart-hatch-line"></rect>
                </pattern>
            </defs>

            <g class="goal-mobile-chart-grid">
                <template :key="`y-${tick.value}`" v-for="tick in model.yTicks">
                    <line :x1="PLOT_LEFT" :x2="PLOT_LEFT + PLOT_WIDTH" :y1="toY(tick.value)" :y2="toY(tick.value)"></line>
                    <text class="goal-mobile-chart-axis-label" text-anchor="end" :x="PLOT_LEFT - 4" :y="toY(tick.value) + 3">{{ tick.label }}</text>
                </template>
                <text class="goal-mobile-chart-axis-label" text-anchor="middle" :key="`x-${tick.x}`"
                      :x="toX(tick.x)" :y="HEIGHT - 6" v-for="tick in model.xTicks">{{ tick.label }}</text>
            </g>

            <g :clip-path="`url(#${clipId})`">
                <path class="goal-mobile-chart-band" :d="toPath(model.band) + ' Z'" v-if="model.band.length"></path>

                <template :key="`bar-${bar.x}`" v-for="bar in model.bars">
                    <rect class="goal-mobile-chart-bar"
                          :class="{ 'goal-mobile-chart-bar-muted': bar.muted, 'goal-mobile-chart-bar-selected': selectedColumn && selectedColumn.x === bar.x }"
                          :x="toX(bar.x) - barWidth / 2" :width="barWidth"
                          :y="Math.min(toY(bar.value), toY(0))" :height="Math.max(Math.abs(toY(0) - toY(bar.value)), 1)"
                          rx="2"></rect>
                    <rect :fill="`url(#${hatchId})`" v-if="bar.extra > 0"
                          :x="toX(bar.x) - barWidth / 2" :width="barWidth"
                          :y="toY(Math.max(bar.value, 0) + bar.extra)" :height="Math.max(toY(Math.max(bar.value, 0)) - toY(Math.max(bar.value, 0) + bar.extra), 0)"
                          rx="2"></rect>
                </template>

                <line class="goal-mobile-chart-target" :x1="PLOT_LEFT" :x2="PLOT_LEFT + PLOT_WIDTH" :y1="toY(model.target)" :y2="toY(model.target)"></line>
                <line class="goal-mobile-chart-deadline" :x1="toX(model.deadlineX)" :x2="toX(model.deadlineX)" :y1="PLOT_TOP" :y2="PLOT_TOP + PLOT_HEIGHT"
                      v-if="model.deadlineX !== null"></line>

                <path class="goal-mobile-chart-pace" :d="toPath(model.pace)" v-if="model.pace.length"></path>
                <path class="goal-mobile-chart-projection" :d="toPath(model.projection)" v-if="model.projection.length"></path>
                <path class="goal-mobile-chart-actual" :d="toPath(model.actual)" v-if="model.actual.length > 1"></path>

                <line class="goal-mobile-chart-guide" :x1="toX(selectedColumn.x)" :x2="toX(selectedColumn.x)" :y1="PLOT_TOP" :y2="PLOT_TOP + PLOT_HEIGHT"
                      v-if="selectedColumn && model.kind === 'line'"></line>
            </g>

            <text class="goal-mobile-chart-target-label" text-anchor="end" :x="PLOT_LEFT + PLOT_WIDTH - 2" :y="Math.max(toY(model.target) - 4, PLOT_TOP + 8)">{{ model.targetLabel }}</text>
            <circle class="goal-mobile-chart-now" r="4" :cx="toX(model.nowPoint.x)" :cy="toY(model.nowPoint.y)" v-if="model.nowPoint"></circle>
            <circle class="goal-mobile-chart-hit" r="5" :cx="toX(model.hitPoint.x)" :cy="toY(model.hitPoint.y)" v-if="model.hitPoint"></circle>
        </svg>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, useId, useTemplateRef } from 'vue';

import type { GoalChartModel, GoalChartColumn, GoalChartPoint } from './GoalChart.ts';

const WIDTH = 340;
const HEIGHT = 210;
const PLOT_LEFT = 40;
const PLOT_TOP = 12;
const PLOT_WIDTH = WIDTH - PLOT_LEFT - 10;
const PLOT_HEIGHT = HEIGHT - PLOT_TOP - 26;

const props = defineProps<{
    model: GoalChartModel;
    ariaLabel?: string;
}>();

const chartId = useId();
const clipId = `goal-mobile-chart-clip-${chartId}`;
const hatchId = `goal-mobile-chart-hatch-${chartId}`;

const svgElement = useTemplateRef<SVGSVGElement>('svgElement');
const selectedColumn = ref<GoalChartColumn | null>(null);

const barWidth = computed<number>(() => {
    const slot = PLOT_WIDTH / Math.max(props.model.xMax - props.model.xMin, 1);
    return Math.max(slot * 0.6, 2);
});

function toX(x: number | null): number {
    const range = props.model.xMax - props.model.xMin;
    return PLOT_LEFT + PLOT_WIDTH * ((x ?? 0) - props.model.xMin) / (range > 0 ? range : 1);
}

function toY(y: number): number {
    const range = props.model.yMax - props.model.yMin;
    return PLOT_TOP + PLOT_HEIGHT * (1 - (y - props.model.yMin) / (range > 0 ? range : 1));
}

function toPath(points: GoalChartPoint[]): string {
    return points.map((point, index) => `${index ? 'L' : 'M'}${toX(point.x).toFixed(1)} ${toY(point.y).toFixed(1)}`).join(' ');
}

function onClick(event: MouseEvent): void {
    const svg = svgElement.value;

    if (!svg || !props.model.columns.length) {
        return;
    }

    const rect = svg.getBoundingClientRect();
    const svgX = (event.clientX - rect.left) / rect.width * WIDTH;
    let nearest: GoalChartColumn | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const column of props.model.columns) {
        const distance = Math.abs(toX(column.x) - svgX);

        if (distance < nearestDistance) {
            nearest = column;
            nearestDistance = distance;
        }
    }

    selectedColumn.value = nearest && selectedColumn.value?.x === nearest.x ? null : nearest;
}

watch(() => props.model, () => {
    selectedColumn.value = null;
});
</script>

<style>
.goal-mobile-chart-readout {
    font-size: 12px;
    opacity: 0.7;
    min-height: 18px;
    text-align: end;
}

.goal-mobile-chart-svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
}

.goal-mobile-chart-grid line {
    stroke: rgba(127, 127, 127, 0.2);
    stroke-width: 1;
}

.goal-mobile-chart-axis-label,
.goal-mobile-chart-target-label {
    font-size: 9px;
    fill: var(--f7-text-color);
    opacity: 0.6;
}

.goal-mobile-chart-target-label {
    opacity: 0.85;
    font-weight: 600;
}

.goal-mobile-chart-target {
    stroke: var(--f7-text-color);
    stroke-width: 1;
    opacity: 0.7;
}

.goal-mobile-chart-deadline {
    stroke: var(--f7-text-color);
    stroke-width: 1;
    stroke-dasharray: 2 3;
    opacity: 0.5;
}

.goal-mobile-chart-actual {
    fill: none;
    stroke: var(--f7-theme-color);
    stroke-width: 2.5;
    stroke-linejoin: round;
}

.goal-mobile-chart-projection {
    fill: none;
    stroke: var(--f7-theme-color);
    stroke-width: 2;
    stroke-dasharray: 6 5;
}

.goal-mobile-chart-pace {
    fill: none;
    stroke: #8c847e;
    stroke-width: 1.5;
    stroke-dasharray: 4 4;
}

.goal-mobile-chart-band {
    fill: rgba(var(--f7-theme-color-rgb), 0.18);
    stroke: none;
}

.goal-mobile-chart-bar {
    fill: var(--f7-theme-color);
}

.goal-mobile-chart-bar-muted {
    opacity: 0.35;
}

.goal-mobile-chart-bar-selected {
    filter: brightness(0.8);
}

.goal-mobile-chart-hatch-bg {
    fill: rgba(var(--f7-theme-color-rgb), 0.18);
}

.goal-mobile-chart-hatch-line {
    fill: var(--f7-theme-color);
}

.goal-mobile-chart-guide {
    stroke: var(--f7-text-color);
    stroke-width: 1;
    opacity: 0.4;
}

.goal-mobile-chart-now {
    fill: var(--f7-theme-color);
    stroke: var(--f7-page-bg-color, #fff);
    stroke-width: 2;
}

.goal-mobile-chart-hit {
    fill: var(--f7-page-bg-color, #fff);
    stroke: var(--f7-theme-color);
    stroke-width: 2.5;
}
</style>
