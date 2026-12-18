<template>
    <div class="goal-mobile-bar" :style="{ height: `${height}px` }" role="img" :aria-label="ariaLabel">
        <div class="goal-mobile-bar-projected" :style="{ width: `${clamp(projectedPercent ?? 0)}%` }" v-if="projectedPercent !== null && projectedPercent !== undefined"></div>
        <div class="goal-mobile-bar-fill" :style="{ width: `${clamp(percent)}%` }"></div>
        <div class="goal-mobile-bar-marker" :style="{ left: `${clamp(markerPercent ?? 0)}%` }" v-if="markerPercent !== null && markerPercent !== undefined"></div>
    </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
    percent: number; // 0 - 100
    markerPercent?: number | null; // where the goal should be today (pace marker)
    projectedPercent?: number | null; // expected value at the end of this month
    height?: number;
}>(), {
    markerPercent: null,
    projectedPercent: null,
    height: 8
});

function clamp(percent: number): number {
    return Math.min(Math.max(percent, 0), 100);
}

const ariaLabel = computed<string>(() => {
    let label = `${Math.round(clamp(props.percent))}% of target`;

    if (props.markerPercent !== null && props.markerPercent !== undefined) {
        label += `, ${Math.round(clamp(props.markerPercent))}% expected by today`;
    }

    return label;
});
</script>

<style>
.goal-mobile-bar {
    position: relative;
    width: 100%;
    border-radius: 999px;
    background-color: rgba(127, 127, 127, 0.16);
}

.goal-mobile-bar-fill,
.goal-mobile-bar-projected {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    border-radius: 999px;
}

.goal-mobile-bar-fill {
    background-color: var(--f7-theme-color);
}

.goal-mobile-bar-projected {
    background: repeating-linear-gradient(45deg, var(--f7-theme-color) 0 2px, rgba(var(--f7-theme-color-rgb), 0.18) 2px 6px);
    opacity: 0.6;
}

.goal-mobile-bar-marker {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    margin-left: -1px;
    border-radius: 1px;
    background-color: var(--f7-text-color);
}
</style>
