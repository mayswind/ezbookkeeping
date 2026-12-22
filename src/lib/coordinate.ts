import {
    type Coordinate,
    type CoordinateRegion,
    type CoordinateFormatOptions,
    CoordinateDisplayOrder,
    CoordinateDisplayFormat,
    CoordinateDirectionFormat,
    getNormalizedCoordinate
} from '@/core/coordinate.ts';
import {
    type NumberFormatOptions,
    DecimalSeparator
} from '@/core/numeral.ts';

import { WEB_MERCATOR_MAX_LATITUDE } from '@/consts/coordinate.ts';

import { isInteger } from '@/lib/common.ts';
import { formatNumber } from '@/lib/numeral.ts';

export function formatCoordinate(value: Coordinate, options: CoordinateFormatOptions): string {
    if (!value) {
        return '';
    }

    value = getNormalizedCoordinate(value);

    const displayType = options.coordinateDisplayType;
    const numberFormatOptions = options.numberFormatOptions;

    const formattedLatitude = formatCoordinateValue(value.latitude, numberFormatOptions, 'N', 'S', displayType.displayFormat, displayType.directionFormat);
    const formattedLongitude = formatCoordinateValue(value.longitude, numberFormatOptions, 'E', 'W', displayType.displayFormat, displayType.directionFormat);
    const coordinateSeparator = numberFormatOptions.decimalSeparator === DecimalSeparator.Comma ? ';' : DecimalSeparator.Comma.symbol;

    if (displayType.displayOrder === CoordinateDisplayOrder.LatitudeLongitude) {
        return `${formattedLatitude}${coordinateSeparator} ${formattedLongitude}`;
    } else if (displayType.displayOrder === CoordinateDisplayOrder.LongitudeLatitude) {
        return `${formattedLongitude}${coordinateSeparator} ${formattedLatitude}`;
    } else {
        return '';
    }
}

export function getCoordinateGridKey(position: Coordinate | undefined, zoomLevel: number): string {
    if (!position ||
        !Number.isFinite(position.latitude) || Math.abs(position.latitude) > 90 ||
        !Number.isFinite(position.longitude) || Math.abs(position.longitude) > 180) {
        return '';
    }

    const level = Math.max(-1, Math.round(zoomLevel));
    const size = Math.pow(2, level + 1);
    const maxIndex = Math.ceil(size) - 1;
    const longitude = position.longitude === 180 ? -180 : position.longitude;
    const latitude = Math.max(-WEB_MERCATOR_MAX_LATITUDE, Math.min(WEB_MERCATOR_MAX_LATITUDE, position.latitude)) * Math.PI / 180;
    const x = Math.min(maxIndex, Math.floor((longitude + 180) / 360 * size));
    const y = Math.max(0, Math.min(maxIndex, Math.floor((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2 * size)));

    return `${level}:${x}:${y}`;
}

export function buildMapHeatmapRegionFromCoordinateGridKey(coordinateGridKey: string): CoordinateRegion | undefined {
    const parts = coordinateGridKey.split(':');

    if (!parts || parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
        return undefined;
    }

    const level = parseFloat(parts[0]!);
    const x = parseFloat(parts[1]!);
    const y = parseFloat(parts[2]!);
    const size = Math.pow(2, level + 1);

    if (!Number.isFinite(level) || level < -1 || !Number.isFinite(size) || !isInteger(x) || x < 0 || x >= size || !isInteger(y) || y < 0 || y >= size) {
        return undefined;
    }

    const endX = Math.min(x + 1, size);
    const endY = Math.min(y + 1, size);
    const west = x / size * 360 - 180;
    const east = endX / size * 360 - 180;
    const north = getLatitudeByGridY(y, size);
    const south = getLatitudeByGridY(endY, size);

    return {
        id: coordinateGridKey,
        path: [
            { latitude: north, longitude: west },
            { latitude: north, longitude: east },
            { latitude: south, longitude: east },
            { latitude: south, longitude: west }
        ],
        center: {
            latitude: getLatitudeByGridY((y + endY) / 2, size),
            longitude: (west + east) / 2
        }
    };
}

function formatCoordinateValue(value: number, numberFormatOptions: NumberFormatOptions, positiveDirectionName: string, negativeDirectionName: string, displayFormat: CoordinateDisplayFormat, directionFormat: CoordinateDirectionFormat): string {
    let prefix = '';
    let suffix = '';

    if (directionFormat === CoordinateDirectionFormat.Signed) {
        prefix = value >= 0 ? '' : '-';
    } else if (directionFormat === CoordinateDirectionFormat.Directional) {
        suffix = value >= 0 ? positiveDirectionName : negativeDirectionName;
    }

    value = Math.abs(value);

    if (displayFormat === CoordinateDisplayFormat.DecimalDegrees) {
        return `${prefix}${formatNumber(value, numberFormatOptions, 6)}${suffix}`;
    } else if (displayFormat === CoordinateDisplayFormat.DecimalMinutes) {
        const degrees = Math.trunc(value);
        const minutes = (value - degrees) * 60;
        return `${prefix}${degrees}°${formatNumber(minutes, numberFormatOptions, 5)}'${suffix}`;
    } else if (displayFormat === CoordinateDisplayFormat.DegreesMinutesSeconds) {
        const degrees = Math.trunc(value);
        const minutes = Math.trunc((value - degrees) * 60);
        const seconds = (value - degrees - minutes / 60) * 3600;
        return `${prefix}${degrees}°${minutes}'${formatNumber(seconds, numberFormatOptions, 4)}"${suffix}`;
    } else {
        return '';
    }
}

function getLatitudeByGridY(gridY: number, gridSize: number): number {
    return Math.atan(Math.sinh(Math.PI * (1 - 2 * gridY / gridSize))) * 180 / Math.PI;
}
