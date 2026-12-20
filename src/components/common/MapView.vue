<template>
    <div ref="mapContainer" :class="'map-view-container' + (mapClass ? ` ${mapClass}` : '')" :style="finalMapStyle"></div>
    <slot name="error-title"
          :mapSupported="mapSupported" :mapDependencyLoaded="mapDependencyLoaded"
          v-if="!mapSupported || !mapDependencyLoaded"></slot>
    <slot name="error-content"
          :mapSupported="mapSupported" :mapDependencyLoaded="mapDependencyLoaded"
          v-if="!mapSupported || !mapDependencyLoaded"></slot>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, useTemplateRef, watch, nextTick, onBeforeUnmount } from 'vue';

import { useTokensStore } from '@/stores/token.ts';

import { useI18n } from '@/locales/helpers.ts';

import type { Coordinate } from '@/core/coordinate.ts';
import { isNumber } from '@/lib/common.ts';
import type { MapInstance, MapHeatmapRegion } from '@/lib/map/base.ts';
import { createMapInstance } from '@/lib/map/index.ts';

const props = defineProps<{
    height?: string;
    mapClass?: string;
    mapStyle?: Record<string, string>;
    enableZoomControl?: boolean;
    geoLocation?: Coordinate;
    heatmapRegions?: MapHeatmapRegion[];
    initialZoomLevel?: number;
}>();

const emit = defineEmits<{
    (e: 'zoom-change', level: number): void;
    (e: 'click:region', id: string): void;
    (e: 'click', geoLocation: Coordinate): void;
}>();

const { tt, getCurrentLanguageInfo } = useI18n();

const tokensStore = useTokensStore();

const mapContainer = useTemplateRef<HTMLElement>('mapContainer');
const mapInstance = shallowRef<MapInstance | null>(createViewMapInstance());
const initCenter = ref<Coordinate>({
    latitude: 0,
    longitude: 0
});
const zoomLevel = ref<number>(getInitialZoomLevel());

const mapSupported = computed<boolean>(() => !!mapInstance.value);
const mapDependencyLoaded = computed<boolean>(() => mapInstance.value?.dependencyLoaded || false);
const mapProxyToken = computed<string | null>(() => tokensStore.getMapProxyToken());

const finalMapStyle = computed<Record<string, string>>(() => {
    const styles: Record<string, string> = Object.assign({}, props.mapStyle);

    if (props.height) {
        styles['height'] = props.height;
    }

    if (!mapSupported.value || !mapDependencyLoaded.value) {
        styles['height'] = '0';
    }

    return styles;
});

function createViewMapInstance(): MapInstance | null {
    return createMapInstance({
        enableZoomControl: props.enableZoomControl
    });
}

function getInitialZoomLevel(): number {
    if (mapInstance.value) {
        if (isNumber(props.initialZoomLevel) && props.initialZoomLevel >= mapInstance.value.getMinZoomLevel() && props.initialZoomLevel <= mapInstance.value.getMaxZoomLevel()) {
            return props.initialZoomLevel;
        } else {
            return mapInstance.value.getDefaultZoomLevel();
        }
    }

    return props.initialZoomLevel ?? 1;
}

function initMapView(): void {
    let isFirstInit = false;
    let centerChanged = false;

    if (mapInstance.value && !mapDependencyLoaded.value) {
        const instance = createViewMapInstance();

        if (instance?.dependencyLoaded) {
            mapInstance.value = instance;
            nextTick(initMapView);
            return;
        }
    }

    if (!mapSupported.value || !mapDependencyLoaded.value || !mapInstance.value) {
        return;
    }

    if (props.geoLocation && (props.geoLocation.longitude || props.geoLocation.latitude)) {
        if (initCenter.value.latitude !== props.geoLocation.latitude || initCenter.value.longitude !== props.geoLocation.longitude) {
            initCenter.value.latitude = props.geoLocation.latitude;
            initCenter.value.longitude = props.geoLocation.longitude;
            zoomLevel.value = getInitialZoomLevel();

            centerChanged = true;
        }
    } else if (!props.geoLocation || (!props.geoLocation.longitude && !props.geoLocation.latitude)) {
        if (initCenter.value.latitude || initCenter.value.longitude) {
            initCenter.value.latitude = 0;
            initCenter.value.longitude = 0;
            zoomLevel.value = mapInstance.value.getMinZoomLevel();

            centerChanged = true;
        }
    }

    if (!mapInstance.value.inited) {
        const languageInfo = getCurrentLanguageInfo();

        mapInstance.value.initMapInstance(mapContainer.value as HTMLElement, {
            language: languageInfo?.alternativeLanguageTag,
            getCurrentToken: () => mapProxyToken.value,
            initCenter: initCenter.value,
            zoomLevel: zoomLevel.value,
            text: {
                zoomIn: tt('Zoom in'),
                zoomOut: tt('Zoom out'),
            },
            onClick: (geoLocation: Coordinate) => {
                emit('click', geoLocation);
            },
            onZoomChange(level: number) {
                if (isNumber(level)) {
                    zoomLevel.value = level;
                } else if (mapInstance.value) {
                    zoomLevel.value = Math.round(mapInstance.value.getZoomLevel());
                }

                emit('zoom-change', zoomLevel.value);
            },
        });

        if (mapInstance.value.inited) {
            isFirstInit = true;
        }
    }

    if (isFirstInit || centerChanged) {
        mapInstance.value.setMapCenterTo(initCenter.value, zoomLevel.value);
    }

    if (isFirstInit) {
        emit('zoom-change', zoomLevel.value);
    }

    updateHeatmapRegions();

    if (centerChanged && !props.heatmapRegions && zoomLevel.value > mapInstance.value.getMinZoomLevel()) {
        mapInstance.value.setMapCenterMarker(initCenter.value);
    } else if (centerChanged && zoomLevel.value <= mapInstance.value.getMinZoomLevel()) {
        mapInstance.value.removeMapCenterMarker();
    }
}

function updateHeatmapRegions(): void {
    if (props.heatmapRegions && mapInstance.value?.inited) {
        mapInstance.value.setHeatmapRegions(props.heatmapRegions, id => emit('click:region', id));
    }
}

function setMarkerPosition(geoLocation?: Coordinate): void {
    if (!mapInstance.value) {
        return;
    }

    if (geoLocation) {
        mapInstance.value.setMapCenterMarker(geoLocation);
    }
}

function allowZoomIn(): boolean {
    if (!mapSupported.value || !mapDependencyLoaded.value || !mapInstance.value) {
        return false;
    }

    return zoomLevel.value < mapInstance.value.getMaxZoomLevel();
}

function allowZoomOut(): boolean {
    if (!mapSupported.value || !mapDependencyLoaded.value || !mapInstance.value) {
        return false;
    }

    return zoomLevel.value > mapInstance.value.getMinZoomLevel();
}

function zoomIn(): void {
    if (!mapInstance.value) {
        return;
    }

    mapInstance.value.zoomIn();
}

function zoomOut(): void {
    if (!mapInstance.value) {
        return;
    }

    mapInstance.value.zoomOut();
}

onBeforeUnmount(() => {
    if (props.heatmapRegions && mapInstance.value?.inited) {
        mapInstance.value.setHeatmapRegions([]);
    }
});

watch(() => props.heatmapRegions, () => {
    updateHeatmapRegions();
});

defineExpose({
    initMapView,
    setMarkerPosition,
    allowZoomIn,
    allowZoomOut,
    zoomIn,
    zoomOut
});
</script>

<style>
.map-view-container {
    width: 100%;

    .map-heatmap-label {
        left: 0;
        text-shadow: -1px -1px 0 #fff, 1px -1px 0 #fff, -1px 1px 0 #fff, 1px 1px 0 #fff;
        background: transparent;
        box-shadow: none;
        border: 0;
        border-radius: 4px;
        padding: 2px 6px;
        font-weight: bold;
    }
}
</style>
