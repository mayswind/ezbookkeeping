<template>
    <div class="position-relative flex-grow-1 w-100" style="min-height: 480px">
        <map-view ref="map" height="100%"
                  :map-style="{ position: 'absolute', inset: '0' }"
                  :enable-zoom-control="true"
                  :geo-location="initialCenter"
                  :initial-zoom-level="zoomLevel"
                  :heatmap-regions="regions"
                  @zoom-change="emit('zoom-change', $event)"
                  @click:region="onClickRegion">
            <template #error-title="{ mapSupported, mapDependencyLoaded }">
                <span class="text-body-large" v-if="!mapSupported">{{ tt('Unsupported Map Provider') }}</span>
                <span class="text-body-large" v-else-if="!mapDependencyLoaded">{{ tt('Cannot Initialize Map') }}</span>
            </template>
        </map-view>
        <div class="position-absolute d-flex align-center justify-center text-center text-body-medium"
             style="inset: 0; z-index: 1000; pointer-events: none" v-if="!loading && !regions.length">
            <span class="bg-surface rounded elevation-1 px-4 py-2">{{ tt('No transaction data') }}</span>
        </div>
    </div>
</template>

<script setup lang="ts">
import MapView from '@/components/common/MapView.vue';

import { ref, computed, useTemplateRef, nextTick, watch, onMounted } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import type { Coordinate } from '@/core/coordinate.ts';
import { type MapChartSourceDataItem, ChartValueType } from '@/core/chart.ts';

import type { MapHeatmapRegion } from '@/lib/map/base.ts';

type MapViewType = InstanceType<typeof MapView>;

const props = defineProps<{
    items: MapChartSourceDataItem[];
    active?: boolean;
    loading?: boolean;
    showValue?: boolean;
    enableClickItem?: boolean;
    zoomLevel: number;
    valueType: ChartValueType;
    defaultCurrency: string;
}>();

const emit = defineEmits<{
    (e: 'click', categoryId: string): void;
    (e: 'zoom-change', level: number): void;
}>();

const { tt, formatChartValueToLocalizedNumerals } = useI18n();

const map = useTemplateRef<MapViewType>('map');

const initialCenter = ref<Coordinate | undefined>(props.items[0]?.center);

const regions = computed<MapHeatmapRegion[]>(() => {
    const colors: string[] = ['#ffca28', '#ffb300', '#fb8c00', '#f4511e', '#e53935'];
    const maxValue = props.items.reduce((max, item) => Math.max(max, Math.abs(item.value.toDoubleNumber())), 1);
    const result: MapHeatmapRegion[] = [];

    for (const item of props.items) {
        const heatmapRegion: MapHeatmapRegion = {
            id: item.id,
            path: item.path,
            center: item.center,
            color: colors[Math.min(colors.length - 1, Math.floor(Math.abs(item.value.toDoubleNumber()) / maxValue * colors.length))] as string,
            label: props.showValue ? formatChartValueToLocalizedNumerals(item.value, props.valueType, props.defaultCurrency) : '',
            labelColor: '#333'
        };

        result.push(heatmapRegion);
    }

    return result;
});

function initMapView(): void {
    nextTick(() => {
        map.value?.initMapView();
    });
}

function onClickRegion(id: string): void {
    if (!props.enableClickItem) {
        return;
    }

    emit('click', id);
}

onMounted(() => {
    initMapView();
});

watch(() => props.active, active => {
    if (active) {
        initMapView();
    }
});
</script>
