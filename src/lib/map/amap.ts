// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import type { Coordinate } from '@/core/coordinate.ts';
import type { MapProvider, MapInstance, MapCreateOptions, MapInstanceInitOptions, MapHeatmapRegion } from './base.ts';

import { isFunction, isArray } from '@/lib/common.ts';
import { asyncLoadAssets } from '@/lib/misc.ts';
import services from '@/lib/services.ts';
import {
    getAmapSecurityVerificationMethod,
    getAmapApiExternalProxyUrl,
    getAmapApplicationSecret
} from '@/lib/server_settings.ts';
import logger from '@/lib/logger.ts';

export class AmapMapProvider implements MapProvider {
    // https://lbs.amap.com/api/javascript-api-v2/documentation
    public static AMap: unknown = null;

    public getWebsite(): string {
        return 'https://www.amap.com';
    }

    public isSupportGetGeoLocationByClick(): boolean {
        return false;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public asyncLoadAssets(language?: string): Promise<unknown> {
        if (AmapMapProvider.AMap) {
            return Promise.resolve();
        }

        if (!window._AMapSecurityConfig) {
            const amapSecurityConfig = {};

            if (getAmapSecurityVerificationMethod() === 'internalproxy') {
                amapSecurityConfig.serviceHost = services.generateAmapApiInternalProxyUrl();
            } else if (getAmapSecurityVerificationMethod() === 'externalproxy') {
                amapSecurityConfig.serviceHost = getAmapApiExternalProxyUrl();
            } else if (getAmapSecurityVerificationMethod() === 'plaintext') {
                amapSecurityConfig.securityJsCode = getAmapApplicationSecret();
            }

            window._AMapSecurityConfig = amapSecurityConfig;
        }

        if (!window.onAMapCallback) {
            window.onAMapCallback = () => {
                AmapMapProvider.AMap = window.AMap;
            };
        }

        return asyncLoadAssets('js', services.generateAmapJavascriptUrl('onAMapCallback'));
    }

    public createMapInstance(options: MapCreateOptions): MapInstance | null {
        return new AmapMapInstance(options);
    }
}

export class AmapMapInstance implements MapInstance {
    public dependencyLoaded: boolean = false;
    public inited: boolean = false;

    private readonly defaultZoomLevel: number = 14;
    private readonly minZoomLevel: number = 2;
    private readonly maxZoomLevel: number = 19;

    private readonly mapCreateOptions: MapCreateOptions;
    private amapInstance: unknown = null;
    private amapToolbar: unknown = null;
    private amapCenterPosition: unknown = null;
    private amapCenterMarker: unknown | null;
    private amapHeatmapOverlays: unknown[] = [];

    public constructor(options: MapCreateOptions) {
        this.dependencyLoaded = !!AmapMapProvider.AMap;
        this.mapCreateOptions = options;
    }

    public initMapInstance(mapContainer: HTMLElement, options: MapInstanceInitOptions): void {
        if (!AmapMapProvider.AMap) {
            return;
        }

        const AMap = AmapMapProvider.AMap;
        const amapInstance = new AMap.Map(mapContainer, {
            zoom: options.zoomLevel,
            center: [ options.initCenter.longitude, options.initCenter.latitude ],
            zooms: [ 1, 19 ],
            jogEnable: false
        });

        if (this.mapCreateOptions.enableZoomControl) {
            this.amapToolbar = new AMap.ToolBar({
                position: 'LT'
            });
            amapInstance.addControl(this.amapToolbar);
        }

        amapInstance.on('click', function(e) {
            if (options.onClick) {
                options.onClick({
                    latitude: e.lnglat.lat,
                    longitude: e.lnglat.lng
                });
            }
        });

        amapInstance.on('zoomend', function() {
            if (options.onZoomChange && isFunction(amapInstance.getZoom)) {
                options.onZoomChange(amapInstance.getZoom());
            }
        });

        this.amapInstance = amapInstance;
        this.inited = true;
    }

    public getDefaultZoomLevel(): number {
        return this.defaultZoomLevel;
    }

    public getMinZoomLevel(): number {
        if (!this.amapInstance || !isFunction(this.amapInstance.getZooms)) {
            return this.minZoomLevel;
        }

        const zooms = this.amapInstance.getZooms();

        if (!zooms || !isArray(zooms) || zooms.length !== 2) {
            return this.minZoomLevel;
        }

        return zooms[0];
    }

    public getMaxZoomLevel(): number {
        if (!this.amapInstance || !isFunction(this.amapInstance.getZooms)) {
            return this.maxZoomLevel;
        }

        const zooms = this.amapInstance.getZooms();

        if (!zooms || !isArray(zooms) || zooms.length !== 2) {
            return this.maxZoomLevel;
        }

        return zooms[1];
    }

    public getZoomLevel(): number {
        if (!this.amapInstance || !isFunction(this.amapInstance.getZoom)) {
            return this.defaultZoomLevel;
        }

        return this.amapInstance?.getZoom() ?? this.defaultZoomLevel;
    }

    public setMapCenterTo(center: Coordinate, zoomLevel: number): void {
        if (!AmapMapProvider.AMap || !this.amapInstance) {
            return;
        }

        const AMap = AmapMapProvider.AMap;

        if (this.amapCenterPosition
            && this.amapCenterPosition.originalLongitude === center.longitude
            && this.amapCenterPosition.originalLatitude === center.latitude
            && this.amapCenterPosition.convertedLongitude
            && this.amapCenterPosition.convertedLatitude
        ) {
            this.amapInstance.setZoomAndCenter(zoomLevel, new AMap.LngLat(this.amapCenterPosition.convertedLongitude, this.amapCenterPosition.convertedLatitude));
            return;
        }

        this.amapCenterPosition = {
            originalLongitude: center.longitude,
            originalLatitude: center.latitude,
            convertedLongitude: null,
            convertedLatitude: null
        };

        const centerPoint = new AMap.LngLat(center.longitude, center.latitude);

        AMap.convertFrom(centerPoint, 'gps', (status, result) => {
            let convertedCenterPoint = centerPoint;

            if (result.info !== 'ok' || !result.locations) {
                logger.warn('amap geo position convert failed');
            } else {
                convertedCenterPoint = result.locations[0];
                this.amapCenterPosition.convertedLongitude = convertedCenterPoint.getLng();
                this.amapCenterPosition.convertedLatitude = convertedCenterPoint.getLat();
            }

            this.amapInstance.setZoomAndCenter(zoomLevel, convertedCenterPoint);
        });
    }

    public setMapCenterMarker(position: Coordinate): void {
        if (!AmapMapProvider.AMap || !this.amapInstance) {
            return;
        }

        const AMap = AmapMapProvider.AMap;

        if (this.amapCenterPosition
            && this.amapCenterPosition.originalLongitude === position.longitude
            && this.amapCenterPosition.originalLatitude === position.latitude
            && this.amapCenterPosition.convertedLongitude
            && this.amapCenterPosition.convertedLatitude
        ) {
            this.setMaker(new AMap.LngLat(this.amapCenterPosition.convertedLongitude, this.amapCenterPosition.convertedLatitude));
            return;
        }

        const markerPoint = new AMap.LngLat(position.longitude, position.latitude);

        AMap.convertFrom(markerPoint, 'gps', (status, result) => {
            let convertedMarkPoint = markerPoint;

            if (result.info !== 'ok' || !result.locations) {
                logger.warn('amap geo position convert failed');
            } else {
                convertedMarkPoint = result.locations[0];
            }

            this.setMaker(convertedMarkPoint);
        });
    }

    public removeMapCenterMarker(): void {
        if (!this.amapInstance || !this.amapCenterMarker) {
            return;
        }

        this.amapInstance.remove(this.amapCenterMarker);
        this.amapCenterMarker = null;
    }

    public setHeatmapRegions(regions: MapHeatmapRegion[], onClick?: (id: string) => void): void {
        if (!this.amapInstance) {
            return;
        }

        for (const overlay of this.amapHeatmapOverlays) {
            this.amapInstance.remove(overlay);
        }

        const AMap = AmapMapProvider.AMap;
        const overlays: unknown[] = [];
        this.amapHeatmapOverlays = overlays;

        for (const region of regions) {
            const originalPoints = [...region.path, region.center].map(point => new AMap.LngLat(point.longitude, point.latitude));

            new Promise<unknown[]>(resolve => {
                AMap.convertFrom(originalPoints, 'gps', (status, result) => {
                    if (result.info !== 'ok' || !result.locations) {
                        logger.warn('amap geo position convert failed');
                        resolve(originalPoints);
                    } else {
                        resolve(result.locations);
                    }
                });
            }).then(points => {
                if (overlays !== this.amapHeatmapOverlays) {
                    return;
                }

                const polygon = new AMap.Polygon({
                    path: points.slice(0, 4),
                    strokeColor: region.color,
                    strokeWeight: 1,
                    fillColor: region.color,
                    fillOpacity: 0.55
                });

                if (!region.label) {
                    if (isFunction(onClick)) {
                        polygon.on('click', () => onClick(region.id));
                    }

                    this.amapInstance.add([polygon]);
                    overlays.push(polygon);
                    return;
                }

                const labelContent = document.createElement('span');
                labelContent.className = 'map-heatmap-label';
                labelContent.textContent = region.label;
                labelContent.style.color = region.labelColor;
                labelContent.style.display = 'inline-block';
                labelContent.style.whiteSpace = 'nowrap';
                labelContent.style.fontFamily = '"Helvetica Neue", Arial, Helvetica, sans-serif';
                labelContent.style.fontSize = '12px';
                labelContent.style.lineHeight = '1.5';

                const label = new AMap.Marker({
                    content: labelContent,
                    position: points[4],
                    anchor: 'center',
                    offset: new AMap.Pixel(0, 0)
                });

                if (isFunction(onClick)) {
                    polygon.on('click', () => onClick(region.id));
                    label.on('click', () => onClick(region.id));
                }

                this.amapInstance.add([polygon, label]);
                overlays.push(polygon, label);
            });
        }
    }

    public zoomIn(): void {
        if (!this.amapInstance) {
            return;
        }

        this.amapInstance.zoomIn();
    }

    public zoomOut(): void {
        if (!this.amapInstance) {
            return;
        }

        this.amapInstance.zoomOut();
    }

    private setMaker(point: unknown): void {
        if (!AmapMapProvider.AMap || !this.amapInstance) {
            return;
        }

        const AMap = AmapMapProvider.AMap;

        if (!this.amapCenterMarker) {
            this.amapCenterMarker = new AMap.Marker({
                position: point
            });
            this.amapInstance.add(this.amapCenterMarker);
        } else {
            this.amapCenterMarker.setPosition(point);
        }
    }
}
