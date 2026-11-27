import { type TypeAndName, type TypeAndDisplayName, entries, keys } from './base.ts';
import { KnownAmountFormat } from './numeral.ts';
import { type DateFormatOrder, KnownDateTimeFormat } from './datetime.ts';
import { KnownDateTimezoneFormat } from './timezone.ts';
import { TransactionType } from './transaction.ts';

export interface ImportFileTypeAndExtensions {
    readonly type: string;
    readonly extensions?: string;
}

export interface ImportFileCategoryAndTypes {
    readonly categoryName: string;
    readonly fileTypes: ImportFileType[];
}

export interface ImportFileTypeSupportedAdditionalOptions extends Record<string, boolean | undefined> {
    readonly payeeAsTag?: boolean;
    readonly payeeAsDescription?: boolean;
    readonly memberAsTag?: boolean;
    readonly projectAsTag?: boolean;
    readonly merchantAsTag?: boolean;
}

export interface ImportFileType extends ImportFileTypeAndExtensions {
    readonly type: string;
    readonly name: string;
    readonly extensions: string;
    readonly subTypes?: ImportFileTypeSubType[];
    readonly supportedEncodings?: string[];
    readonly dataFromTextbox?: boolean;
    readonly needAITextRecognition?: boolean;
    readonly needAIImageRecognition?: boolean;
    readonly supportedAdditionalOptions?: ImportFileTypeSupportedAdditionalOptions;
    readonly supportedAIAdditionalPrompt?: boolean;
    readonly document?: {
        readonly supportMultiLanguages: boolean | string;
        readonly anchor: string;
    };
}

export interface ImportFileTypeSubType extends ImportFileTypeAndExtensions {
    readonly type: string;
    readonly name: string;
    readonly extensions?: string;
}

export enum ImportCustomFileFormatProcessMethod {
    ColumnMapping,
    CustomScript
}

export interface LocalizedImportFileCategoryAndTypes {
    readonly displayCategoryName: string;
    readonly fileTypes: LocalizedImportFileType[];
}

export interface LocalizedImportFileType extends ImportFileTypeAndExtensions {
    readonly type: string;
    readonly displayName: string;
    readonly extensions: string;
    readonly subTypes?: LocalizedImportFileTypeSubType[];
    readonly supportedEncodings?: LocalizedImportFileTypeSupportedEncodings[];
    readonly dataFromTextbox?: boolean;
    readonly needAITextRecognition?: boolean;
    readonly needAIImageRecognition?: boolean;
    readonly supportedAdditionalOptions?: ImportFileTypeSupportedAdditionalOptions;
    readonly supportedAIAdditionalPrompt?: boolean;
    readonly document?: LocalizedImportFileDocument;
}

export interface LocalizedImportFileTypeSubType extends ImportFileTypeAndExtensions {
    readonly type: string;
    readonly displayName: string;
    readonly extensions?: string;
}

export interface LocalizedImportFileTypeSupportedEncodings {
    readonly encoding: string;
    readonly displayName: string;
}

export interface LocalizedImportFileDocument {
    readonly language: string;
    readonly displayLanguageName: string;
    readonly anchor: string;
}

export class ImportTransactionColumnType implements TypeAndName {
    private static readonly allInstances: ImportTransactionColumnType[] = [];

    public static readonly TransactionTime = new ImportTransactionColumnType(1, 'Transaction Time');
    public static readonly TransactionTimezone = new ImportTransactionColumnType(2, 'Transaction Timezone');
    public static readonly TransactionType = new ImportTransactionColumnType(3, 'Transaction Type');
    public static readonly Category = new ImportTransactionColumnType(4, 'Category');
    public static readonly SubCategory = new ImportTransactionColumnType(5, 'Secondary Category');
    public static readonly AccountName = new ImportTransactionColumnType(6, 'Account Name');
    public static readonly AccountCurrency = new ImportTransactionColumnType(7, 'Currency');
    public static readonly Amount = new ImportTransactionColumnType(8, 'Amount');
    public static readonly RelatedAccountName = new ImportTransactionColumnType(9, 'Transfer In Account Name');
    public static readonly RelatedAccountCurrency = new ImportTransactionColumnType(10, 'Transfer In Currency');
    public static readonly RelatedAmount = new ImportTransactionColumnType(11, 'Transfer In Amount');
    public static readonly GeographicLocation = new ImportTransactionColumnType(12, 'Geographic Location');
    public static readonly Tags = new ImportTransactionColumnType(13, 'Tags');
    public static readonly Description = new ImportTransactionColumnType(14, 'Description');
    public static readonly Name = new ImportTransactionColumnType(15, 'Transaction Name');

    public readonly type: number;
    public readonly name: string;

    private constructor(type: number, name: string) {
        this.type = type;
        this.name = name;

        ImportTransactionColumnType.allInstances.push(this);
    }

    public static values(): ImportTransactionColumnType[] {
        return ImportTransactionColumnType.allInstances;
    }
}

export class ImportTransactionDataMapping {
    private static readonly JSON_ROOT_FIELD = 'ezBookkeepingImportTransactionDataMapping';
    private static readonly DEFAULT_INCLUDE_HEADER = true;
    private static readonly DEFAULT_TIME_FORMAT = '';
    private static readonly DEFAULT_TIMEZONE_FORMAT = '';
    private static readonly DEFAULT_AMOUNT_FORMAT = '';
    private static readonly DEFAULT_GEO_LOCATION_SEPARATOR = ' ';
    private static readonly DEFAULT_GEO_LOCATION_ORDER = 'lonlat';
    private static readonly DEFAULT_TAG_SEPARATOR = ';';
    private static readonly DEFAULT_TAG_SEPARATOR_FOR_SSV = ',';

    public includeHeader: boolean;
    public dataColumnMapping: Record<number, number>;
    public transactionTypeMapping: Record<string, TransactionType>;
    public timeFormat: string;
    public timezoneFormat: string;
    public amountFormat: string;
    public geoLocationSeparator: string;
    public geoLocationOrder: string;
    public tagSeparator: string;

    private constructor(includeHeader: boolean,
                        dataColumnMapping: Record<number, number>,
                        transactionTypeMapping: Record<string, TransactionType>,
                        timeFormat: string,
                        timezoneFormat: string,
                        amountFormat: string,
                        geoLocationSeparator: string,
                        geoLocationOrder: string,
                        tagSeparator: string) {
        this.includeHeader = includeHeader;
        this.dataColumnMapping = dataColumnMapping;
        this.transactionTypeMapping = transactionTypeMapping;
        this.timeFormat = timeFormat;
        this.timezoneFormat = timezoneFormat;
        this.amountFormat = amountFormat;
        this.geoLocationSeparator = geoLocationSeparator;
        this.geoLocationOrder = geoLocationOrder;
        this.tagSeparator = tagSeparator;
    }

    public isColumnMappingSet(column: ImportTransactionColumnType | TypeAndDisplayName): boolean {
        return this.dataColumnMapping.hasOwnProperty(column.type) && typeof(this.dataColumnMapping[column.type]) === 'number';
    }

    public toggleIncludeHeader(): void {
        this.includeHeader = !this.includeHeader;
    }

    public toggleDataMappingColumn(columnIndex: number, columnType: number): void {
        if (this.dataColumnMapping[columnType] === columnIndex) {
            delete this.dataColumnMapping[columnType];
        } else {
            this.dataColumnMapping[columnType] = columnIndex;
        }

        for (const otherColumnType of keys(this.dataColumnMapping)) {
            if (otherColumnType !== columnType.toString() && this.dataColumnMapping[parseInt(otherColumnType)] === columnIndex) {
                delete this.dataColumnMapping[parseInt(otherColumnType)];
            }
        }
    }

    public setGeoLocationFormat(separator: string, order: string): void {
        this.geoLocationSeparator = separator;
        this.geoLocationOrder = order;
    }

    public formatGeoLocation(latitude: string, longitude: string): string {
        if (this.geoLocationOrder === 'latlon') {
            return `${latitude}${this.geoLocationSeparator}${longitude}`;
        } else {
            return `${longitude}${this.geoLocationSeparator}${latitude}`;
        }
    }

    public parseFileAllTransactionTypes(fileData: string[][] | undefined): string[] {
        if (!fileData || !fileData.length || !this.isColumnMappingSet(ImportTransactionColumnType.TransactionType)) {
            return [];
        }

        const allTypeMap: Record<string, boolean> = {};
        const allTypes: string[] = [];
        const typeColumnIndex = this.dataColumnMapping[ImportTransactionColumnType.TransactionType.type] as number;

        const startIndex = this.includeHeader ? 1 : 0;

        for (let i = startIndex; i < fileData.length; i++) {
            const items = fileData[i];

            if (!items) {
                continue;
            }

            if (items.length <= typeColumnIndex) {
                continue;
            }

            const type = items[typeColumnIndex];

            if (type && !allTypeMap[type]) {
                allTypes.push(type);
                allTypeMap[type] = true;
            }
        }

        return allTypes;
    }

    public parseFileValidMappedTransactionTypes(fileData: string[][] | undefined): Record<string, TransactionType> {
        if (!fileData || !fileData.length || !this.isColumnMappingSet(ImportTransactionColumnType.TransactionType)) {
            return {};
        }

        const result: Record<string, TransactionType> = {};

        if (!this.transactionTypeMapping) {
            return result;
        }

        for (const [name, type] of entries(this.transactionTypeMapping)) {
            if (TransactionType.ModifyBalance <= type && type <= TransactionType.Transfer) {
                result[name] = type;
            }
        }

        return result;
    }

    public parseFileAutoDetectedTimeFormat(fileData: string[][] | undefined, longDateTimeFormatOrder: DateFormatOrder, shortDateTimeFormatOrder: DateFormatOrder): string | undefined {
        if (!fileData || !fileData.length || !this.isColumnMappingSet(ImportTransactionColumnType.TransactionTime)) {
            return undefined;
        }

        const allDateTimes: string[] = [];
        const dateTimeColumnIndex = this.dataColumnMapping[ImportTransactionColumnType.TransactionTime.type] as number;

        const startIndex = this.includeHeader ? 1 : 0;

        for (let i = startIndex; i < fileData.length; i++) {
            const items = fileData[i];

            if (!items) {
                continue;
            }

            if (items.length <= dateTimeColumnIndex) {
                continue;
            }

            const dateTime = items[dateTimeColumnIndex];

            if (dateTime) {
                allDateTimes.push(dateTime);
            }
        }

        const detectedFormats = KnownDateTimeFormat.detectMulti(allDateTimes, longDateTimeFormatOrder, shortDateTimeFormatOrder);

        if (!detectedFormats || !detectedFormats.length || detectedFormats.length > 1) {
            return undefined;
        }

        return detectedFormats[0]!.format;
    }

    public parseFileAutoDetectedTimezoneFormat(fileData: string[][] | undefined): string | undefined {
        if (!fileData || !fileData.length || !this.isColumnMappingSet(ImportTransactionColumnType.TransactionTimezone)) {
            return undefined;
        }

        const allTimezones: string[] = [];
        const timezoneColumnIndex = this.dataColumnMapping[ImportTransactionColumnType.TransactionTimezone.type] as number;

        const startIndex = this.includeHeader ? 1 : 0;

        for (let i = startIndex; i < fileData.length; i++) {
            const items = fileData[i];

            if (!items) {
                continue;
            }

            if (items.length <= timezoneColumnIndex) {
                continue;
            }

            const timezone = items[timezoneColumnIndex];

            if (timezone) {
                allTimezones.push(timezone);
            }
        }

        const detectedFormats = KnownDateTimezoneFormat.detectMulti(allTimezones);

        if (!detectedFormats || !detectedFormats.length || detectedFormats.length > 1) {
            return undefined;
        }

        return detectedFormats[0]!.value;
    }

    public parseFileAutoDetectedAmountFormat(fileData: string[][] | undefined): string | undefined {
        if (!fileData || !fileData.length || !this.isColumnMappingSet(ImportTransactionColumnType.Amount)) {
            return undefined;
        }

        const allAmounts: string[] = [];
        const amountColumnIndex = this.dataColumnMapping[ImportTransactionColumnType.Amount.type] as number;

        const startIndex = this.includeHeader ? 1 : 0;

        for (let i = startIndex; i < fileData.length; i++) {
            const items = fileData[i];

            if (!items) {
                continue;
            }

            if (items.length <= amountColumnIndex) {
                continue;
            }

            const amount = items[amountColumnIndex];

            if (amount) {
                allAmounts.push(amount);
            }
        }

        const detectedFormats = KnownAmountFormat.detectMulti(allAmounts);

        if (!detectedFormats || !detectedFormats.length) {
            return undefined;
        }

        return detectedFormats[0]!.type;
    }

    public reset(columnSeparator?: string): void {
        this.includeHeader = ImportTransactionDataMapping.DEFAULT_INCLUDE_HEADER;
        this.dataColumnMapping = {};
        this.transactionTypeMapping = {};
        this.timeFormat = ImportTransactionDataMapping.DEFAULT_TIME_FORMAT;
        this.timezoneFormat = ImportTransactionDataMapping.DEFAULT_TIMEZONE_FORMAT;
        this.amountFormat = ImportTransactionDataMapping.DEFAULT_AMOUNT_FORMAT;
        this.geoLocationSeparator = ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_SEPARATOR;
        this.geoLocationOrder = ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_ORDER;
        this.tagSeparator = ImportTransactionDataMapping.getDefaultTagSeparator(columnSeparator);
    }

    public toJson(): string {
        return JSON.stringify({
            [ImportTransactionDataMapping.JSON_ROOT_FIELD]: {
                includeHeader: this.includeHeader,
                dataColumnMapping: this.dataColumnMapping,
                transactionTypeMapping: this.transactionTypeMapping,
                timeFormat: this.timeFormat,
                timezoneFormat: this.timezoneFormat,
                amountFormat: this.amountFormat,
                geoLocationSeparator: this.geoLocationSeparator,
                geoLocationOrder: this.geoLocationOrder,
                tagSeparator: this.tagSeparator
            }
        });
    }

    public static createEmpty(columnSeparator?: string): ImportTransactionDataMapping {
        return new ImportTransactionDataMapping(
            ImportTransactionDataMapping.DEFAULT_INCLUDE_HEADER,
            {},
            {},
            ImportTransactionDataMapping.DEFAULT_TIME_FORMAT,
            ImportTransactionDataMapping.DEFAULT_TIMEZONE_FORMAT,
            ImportTransactionDataMapping.DEFAULT_AMOUNT_FORMAT,
            ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_SEPARATOR,
            ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_ORDER,
            ImportTransactionDataMapping.getDefaultTagSeparator(columnSeparator)
        );
    }

    public static parseFromJson(json: string): ImportTransactionDataMapping | null {
        try {
            const parsed = JSON.parse(json);
            const root = parsed[ImportTransactionDataMapping.JSON_ROOT_FIELD];

            if (!root) {
                return null;
            }

            return new ImportTransactionDataMapping(
                root.includeHeader ?? ImportTransactionDataMapping.DEFAULT_INCLUDE_HEADER,
                root.dataColumnMapping ?? {},
                root.transactionTypeMapping ?? {},
                root.timeFormat ?? ImportTransactionDataMapping.DEFAULT_TIME_FORMAT,
                root.timezoneFormat ?? ImportTransactionDataMapping.DEFAULT_TIMEZONE_FORMAT,
                root.amountFormat ?? ImportTransactionDataMapping.DEFAULT_AMOUNT_FORMAT,
                root.geoLocationSeparator ?? ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_SEPARATOR,
                root.geoLocationOrder ?? ImportTransactionDataMapping.DEFAULT_GEO_LOCATION_ORDER,
                root.tagSeparator ?? ImportTransactionDataMapping.DEFAULT_TAG_SEPARATOR
            );
        } catch {
            return null;
        }
    }

    private static getDefaultTagSeparator(columnSeparator?: string): string {
        if (columnSeparator === ';') {
            return ImportTransactionDataMapping.DEFAULT_TAG_SEPARATOR_FOR_SSV;
        } else {
            return ImportTransactionDataMapping.DEFAULT_TAG_SEPARATOR;
        }
    }
}
