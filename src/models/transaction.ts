import { type PartialRecord, itemAndIndex } from '@/core/base.ts';
import type { BigDecimal } from '@/core/numeral.ts';
import type { TextualYearMonthDay, Year1BasedMonth, YearMonthDay, StartEndTime, WeekDay } from '@/core/datetime.ts';
import { type Coordinate, getNormalizedCoordinate } from '@/core/coordinate.ts';
import type { ColorValue } from '@/core/color.ts';
import type { IconType } from '@/core/icon.ts';
import { TransactionType, TransactionTagFilterType } from '@/core/transaction.ts';
import type { CategoricalChartSourceDataItem } from '@/core/chart.ts';

import { Account, type AccountInfoResponse } from './account.ts';
import { TransactionCategory, type TransactionCategoryInfoResponse } from './transaction_category.ts';
import { TransactionTag, type TransactionTagInfoResponse } from './transaction_tag.ts';
import { TransactionPicture, type TransactionPictureInfoBasicResponse } from './transaction_picture_info.ts';

// A transaction as returned by the API (`name`) or an existing model object (`transactionName`).
// Model objects keep the name in `transactionName` because `TransactionTemplate` (a `Transaction`) uses `name` for the template title.
export type TransactionSource = Omit<TransactionInfoResponse, 'name'> & {
    readonly name?: string;
    readonly transactionName?: string;
};

export function getTransactionSourceName(transaction: TransactionSource): string {
    return transaction.transactionName ?? transaction.name ?? '';
}

export class Transaction implements Omit<TransactionInfoResponse, 'name'> {
    public id: string;
    public timeSequenceId: string;
    public type: number;
    public expenseCategoryId: string = '';
    public incomeCategoryId: string = '';
    public transferCategoryId: string = '';
    public time: number;
    public timeZone?: string; // only in new transaction or scheduled transaction
    public utcOffset: number;
    public sourceAccountId: string;
    public destinationAccountId: string;
    public sourceAmount: number;
    public destinationAmount: number;
    public hideAmount: boolean;
    public tagIds: string[];
    public transactionName: string; // API field `name` for transactions, `transactionName` for templates (the template's own `name` is its title)
    public comment: string;
    public editable: boolean;

    private _pictures?: TransactionPicture[];
    private _geoLocation?: TransactionGeoLocation;

    private _category?: TransactionCategory; // only for displaying transaction
    private _sourceAccount?: Account; // only for displaying transaction
    private _destinationAccount?: Account; // only for displaying transaction
    private _tags?: TransactionTag[]; // only for displaying transaction

    private _gregorianCalendarYearDashMonthDashDay?: TextualYearMonthDay = undefined; // only for displaying transaction in transaction list
    private _gregorianCalendarDayOfMonth?: number = undefined; // only for displaying transaction in transaction list
    private _displayDayOfWeek?: WeekDay = undefined; // only for displaying transaction in transaction list

    protected constructor(id: string, timeSequenceId: string, type: number, categoryId: string, time: number, timeZone: string | undefined, utcOffset: number, sourceAccountId: string, destinationAccountId: string, sourceAmount: number, destinationAmount: number, hideAmount: boolean, tagIds: string[], transactionName: string, comment: string, editable: boolean) {
        this.id = id;
        this.timeSequenceId = timeSequenceId;
        this.type = type;
        this.time = time;
        this.timeZone = timeZone;
        this.utcOffset = utcOffset;
        this.sourceAccountId = sourceAccountId;
        this.destinationAccountId = destinationAccountId;
        this.sourceAmount = sourceAmount;
        this.destinationAmount = destinationAmount;
        this.hideAmount = hideAmount;
        this.tagIds = tagIds;
        this.transactionName = transactionName;
        this.comment = comment;
        this.editable = editable;
        this.setCategoryId(categoryId);
    }

    public get pictures(): TransactionPictureInfoBasicResponse[] | undefined {
        const ret: TransactionPictureInfoBasicResponse[] = [];

        if (this._pictures) {
            for (const picture of this._pictures) {
                ret.push(picture);
            }
        }

        return ret;
    }

    public get geoLocation(): TransactionGeoLocationResponse | undefined {
        return this._geoLocation;
    }


    public set geoLocation(value: Coordinate) {
        this._geoLocation = TransactionGeoLocation.of(value);
    }

    public get categoryId(): string {
        return this.getCategoryId();
    }

    public get category(): TransactionCategoryInfoResponse | undefined {
        return this._category;
    }

    public get sourceAccount(): AccountInfoResponse | undefined {
        return this._sourceAccount;
    }

    public get destinationAccount(): AccountInfoResponse | undefined {
        return this._destinationAccount;
    }

    public get tags(): TransactionTagInfoResponse[] | undefined {
        const ret: TransactionTagInfoResponse[] = [];

        if (this._tags) {
            for (const tag of this._tags) {
                ret.push(tag);
            }
        }

        return ret;
    }

    public get gregorianCalendarYearDashMonthDashDay(): TextualYearMonthDay | undefined {
        return this._gregorianCalendarYearDashMonthDashDay;
    }

    public get gregorianCalendarDayOfMonth(): number | undefined {
        return this._gregorianCalendarDayOfMonth;
    }

    public get displayDayOfWeek(): WeekDay | undefined {
        return this._displayDayOfWeek;
    }

    public getCategoryId(): string {
        if (this.type === TransactionType.Expense) {
            return this.expenseCategoryId;
        } else if (this.type === TransactionType.Income) {
            return this.incomeCategoryId;
        } else if (this.type === TransactionType.Transfer) {
            return this.transferCategoryId;
        } else {
            return '';
        }
    }

    public setCategoryId(categoryId: string): void {
        if (this.type === TransactionType.Expense) {
            this.expenseCategoryId = categoryId;
        } else if (this.type === TransactionType.Income) {
            this.incomeCategoryId = categoryId;
        } else if (this.type === TransactionType.Transfer) {
            this.transferCategoryId = categoryId;
        }
    }

    public setCategory(category?: TransactionCategory): void {
        this._category = category;
    }

    public setSourceAccount(sourceAccount?: Account): void {
        this._sourceAccount = sourceAccount;
    }

    public setDestinationAccount(destinationAccount?: Account): void {
        this._destinationAccount = destinationAccount;
    }

    public setTags(tags: TransactionTag[]): void {
        this._tags = tags;
    }

    public getPictureIds(): string[] {
        const pictureIds: string[] = [];

        if (this._pictures) {
            for (const picture of this._pictures) {
                pictureIds.push(picture.pictureId);
            }
        }

        return pictureIds;
    }

    public setPictures(pictures: TransactionPicture[]): void {
        this._pictures = pictures;
    }

    public addPicture(pictureInfo: TransactionPictureInfoBasicResponse): void {
        if (!this._pictures) {
            this._pictures = [];
        }

        this._pictures.push(TransactionPicture.of(pictureInfo));
    }

    public removePicture(pictureInfo: TransactionPictureInfoBasicResponse): void {
        if (!this._pictures) {
            return;
        }

        for (const [picture, index] of itemAndIndex(this._pictures)) {
            if (picture.pictureId === pictureInfo.pictureId) {
                this._pictures.splice(index, 1);
            }
        }
    }

    public clearPictures(): void {
        this._pictures = [];
    }

    public getNormalizedGeoLocation(): Coordinate | undefined {
        if (!this._geoLocation) {
            return undefined;
        }

        return this._geoLocation.toNormalizedCoordinate();
    }

    public setGeoLocation(geoLocation?: Coordinate): void {
        if (geoLocation) {
            this._geoLocation = TransactionGeoLocation.createNewGeoLocation(geoLocation.latitude, geoLocation.longitude);
        } else {
            this._geoLocation = undefined;
        }
    }

    public setLatitudeAndLongitude(latitude: number, longitude: number): void {
        this._geoLocation = TransactionGeoLocation.createNewGeoLocation(latitude, longitude);
    }

    public removeGeoLocation(): void {
        this._geoLocation = undefined;
    }

    public setDisplayDate(gregorianCalendarYearDashMonthDashDay: TextualYearMonthDay, gregorianCalendarDayOfMonth: number, displayDayOfWeek: WeekDay): void {
        this._gregorianCalendarYearDashMonthDashDay = gregorianCalendarYearDashMonthDashDay;
        this._gregorianCalendarDayOfMonth = gregorianCalendarDayOfMonth;
        this._displayDayOfWeek = displayDayOfWeek;
    }

    public toCreateRequest(clientSessionId: string): TransactionCreateRequest {
        return {
            type: this.type,
            categoryId: this.getCategoryId(),
            time: this.time,
            utcOffset: this.utcOffset,
            sourceAccountId: this.sourceAccountId,
            destinationAccountId: this.type === TransactionType.Transfer ? this.destinationAccountId : '0',
            sourceAmount: this.sourceAmount,
            destinationAmount: this.type === TransactionType.Transfer ? this.destinationAmount : 0,
            hideAmount: this.hideAmount,
            tagIds: this.tagIds,
            pictureIds: this.getPictureIds(),
            name: this.transactionName,
            comment: this.comment,
            geoLocation: this.getNormalizedGeoLocation(),
            clientSessionId: clientSessionId
        };
    }

    public toModifyRequest(): TransactionModifyRequest {
        let categoryId = this.getCategoryId();

        if (this.type === TransactionType.ModifyBalance) {
            categoryId = '0';
        }

        return {
            id: this.id,
            type: this.type,
            categoryId: categoryId,
            time: this.time,
            utcOffset: this.utcOffset,
            sourceAccountId: this.sourceAccountId,
            destinationAccountId: this.type === TransactionType.Transfer ? this.destinationAccountId : '0',
            sourceAmount: this.sourceAmount,
            destinationAmount: this.type === TransactionType.Transfer ? this.destinationAmount : 0,
            hideAmount: this.hideAmount,
            tagIds: this.tagIds,
            pictureIds: this.getPictureIds(),
            name: this.transactionName,
            comment: this.comment,
            geoLocation: this.getNormalizedGeoLocation()
        };
    }

    public toTransactionDraft(): TransactionDraft | null {
        if (this.type !== TransactionType.Expense &&
            this.type !== TransactionType.Income &&
            this.type !== TransactionType.Transfer) {
            return null;
        }

        return {
            type: this.type,
            categoryId: this.getCategoryId(),
            sourceAccountId: this.sourceAccountId,
            sourceAmount: this.sourceAmount,
            destinationAccountId: this.type === TransactionType.Transfer ? this.destinationAccountId : '0',
            destinationAmount: this.type === TransactionType.Transfer ? this.destinationAmount : 0,
            hideAmount: this.hideAmount,
            tagIds: this.tagIds,
            pictures: this.pictures,
            name: this.transactionName,
            comment: this.comment,
        };
    }

    public static createNewTransaction(type: number, time: number, timeZone: string, utcOffset: number): Transaction {
        return new Transaction(
            '', // id
            '', // timeSequenceId
            type, // type
            '', // categoryId
            time, // time
            timeZone, // timeZone
            utcOffset, // utcOffset
            '', // sourceAccountId
            '', // destinationAccountId
            0, // sourceAmount
            0, // destinationAmount
            false, // hideAmount
            [], // tagIds
            '', // transactionName
            '', // comment
            true // editable
        );
    }

    public static of(transactionResponse: TransactionSource): Transaction {
        const transaction: Transaction = new Transaction(
            transactionResponse.id,
            transactionResponse.timeSequenceId,
            transactionResponse.type,
            transactionResponse.categoryId,
            transactionResponse.time,
            undefined, // only in new transaction
            transactionResponse.utcOffset,
            transactionResponse.sourceAccountId,
            transactionResponse.destinationAccountId,
            transactionResponse.sourceAmount,
            transactionResponse.destinationAmount,
            transactionResponse.hideAmount,
            transactionResponse.tagIds,
            getTransactionSourceName(transactionResponse),
            transactionResponse.comment,
            transactionResponse.editable
        );

        if (transactionResponse.category) {
            transaction.setCategory(TransactionCategory.of(transactionResponse.category));
        }

        if (transactionResponse.sourceAccount) {
            transaction.setSourceAccount(Account.of(transactionResponse.sourceAccount));
        }

        if (transactionResponse.destinationAccount) {
            transaction.setDestinationAccount(Account.of(transactionResponse.destinationAccount));
        }

        if (transactionResponse.tags) {
            transaction.setTags(TransactionTag.ofMulti(transactionResponse.tags));
        }

        if (transactionResponse.pictures) {
            const pictures: TransactionPicture[] = [];

            for (const picture of transactionResponse.pictures) {
                pictures.push(TransactionPicture.of(picture));
            }

            transaction.setPictures(pictures);
        }

        if (transactionResponse.geoLocation) {
            transaction.setLatitudeAndLongitude(transactionResponse.geoLocation.latitude, transactionResponse.geoLocation.longitude);
        }

        return transaction;
    }

    public static ofMulti(transactionResponses: TransactionInfoResponse[]): Transaction[] {
        const transactions: Transaction[] = [];

        for (const transactionResponse of transactionResponses) {
            transactions.push(Transaction.of(transactionResponse));
        }

        return transactions;
    }

    public static ofDraft(transactionDraft?: TransactionDraft | null): Transaction | null {
        if (!transactionDraft) {
            return null;
        }

        if (transactionDraft.type !== TransactionType.Expense &&
            transactionDraft.type !== TransactionType.Income &&
            transactionDraft.type !== TransactionType.Transfer) {
            return null;
        }

        const transaction: Transaction = new Transaction(
            '', // id
            '', // timeSequenceId
            transactionDraft.type, // type
            transactionDraft.categoryId ?? '', // categoryId
            0, // time
            undefined, // only in new transaction
            0, // utcOffset
            transactionDraft.sourceAccountId ?? '', // sourceAccountId
            transactionDraft.destinationAccountId ?? '', // destinationAccountId
            transactionDraft.sourceAmount ?? 0, // sourceAmount
            transactionDraft.destinationAmount ?? 0, // destinationAmount
            transactionDraft.hideAmount ?? false, // hideAmount
            transactionDraft.tagIds ?? [], // tagIds
            transactionDraft.name ?? '', // transactionName
            transactionDraft.comment ?? '', // comment
            true // editable
        );

        if (transactionDraft.pictures) {
            const pictures: TransactionPicture[] = [];

            for (const picture of transactionDraft.pictures) {
                pictures.push(TransactionPicture.of(picture));
            }

            transaction.setPictures(pictures);
        }

        return transaction;
    }
}

export class TransactionGeoLocation implements TransactionGeoLocationRequest {
    public latitude: number;
    public longitude: number;

    private constructor(latitude: number, longitude: number) {
        this.latitude = latitude;
        this.longitude = longitude;
    }

    public static createNewGeoLocation(latitude: number, longitude: number): TransactionGeoLocation {
        return new TransactionGeoLocation(latitude, longitude);
    }

    public static of(coordinate: Coordinate): TransactionGeoLocation {
        return new TransactionGeoLocation(coordinate.latitude, coordinate.longitude);
    }

    public toNormalizedCoordinate(): Coordinate {
        return getNormalizedCoordinate(this);
    }
}

export class TransactionTagFilter {
    public readonly tagIds: string[]
    public readonly type: TransactionTagFilterType;

    public static readonly TransactionNoTagFilterValue: string = 'none';

    private constructor(tagIds: string[], type: TransactionTagFilterType) {
        this.tagIds = tagIds;
        this.type = type;
    }

    public static create(tagIds: string[], type: TransactionTagFilterType): TransactionTagFilter {
        return new TransactionTagFilter(tagIds, type);
    }

    public static of(tagId: string): TransactionTagFilter {
        return new TransactionTagFilter([tagId], TransactionTagFilterType.HasAny);
    }

    public static parse(tagFilter: string): TransactionTagFilter[] {
        const ret: TransactionTagFilter[] = [];

        if (!tagFilter || tagFilter === TransactionTagFilter.TransactionNoTagFilterValue) {
            return ret;
        }

        const filters: string[] = tagFilter.split(';');

        for (const filter of filters) {
            const tagFilterItem: string[] = filter.split(':');

            if (tagFilterItem.length !== 2) {
                continue;
            }

            const tagFilterTypeValue: number = parseInt(tagFilterItem[0] as string, 10);

            if (Number.isNaN(tagFilterTypeValue) || !Number.isFinite(tagFilterTypeValue)) {
                continue;
            }

            const tagFilterType: TransactionTagFilterType | undefined = TransactionTagFilterType.parse(tagFilterTypeValue);

            if (!tagFilterType) {
                continue;
            }

            const tagIds: string[] = (tagFilterItem[1] as string).split(',');
            const tagFilter: TransactionTagFilter = new TransactionTagFilter(tagIds, tagFilterType);
            ret.push(tagFilter);
        }

        return ret;
    }

    public static toTextualTagFilters(tagFilters: TransactionTagFilter[]): string {
        const textualTagFilters: string[] = [];

        for (const tagFilter of tagFilters) {
            textualTagFilters.push(tagFilter.toTextualTagFilter());
        }

        return textualTagFilters.join(';');
    }

    public toTextualTagFilter(): string {
        return `${this.type.type}:${this.tagIds.join(',')}`;
    }
}

export interface TransactionDraft {
    readonly type?: number;
    readonly categoryId?: string;
    readonly sourceAccountId?: string;
    readonly sourceAmount?: number;
    readonly destinationAccountId?: string;
    readonly destinationAmount?: number;
    readonly hideAmount?: boolean;
    readonly tagIds?: string[];
    readonly pictures?: TransactionPictureInfoBasicResponse[];
    readonly name?: string;
    readonly comment?: string;
}

export interface TransactionGeoLocationRequest {
    readonly latitude: number;
    readonly longitude: number;
}

export interface TransactionCreateRequest {
    readonly type: number;
    readonly categoryId: string;
    readonly time: number;
    readonly utcOffset: number;
    readonly sourceAccountId: string;
    readonly destinationAccountId: string;
    readonly sourceAmount: number;
    readonly destinationAmount: number;
    readonly hideAmount: boolean;
    readonly tagIds: string[];
    readonly pictureIds: string[];
    readonly name: string;
    readonly comment: string;
    readonly geoLocation?: TransactionGeoLocationRequest;
    readonly clientSessionId: string;
}

export interface TransactionModifyRequest {
    readonly id: string;
    readonly type: number;
    readonly categoryId: string;
    readonly time: number;
    readonly utcOffset: number;
    readonly sourceAccountId: string;
    readonly destinationAccountId: string;
    readonly sourceAmount: number;
    readonly destinationAmount: number;
    readonly hideAmount: boolean;
    readonly tagIds: string[];
    readonly pictureIds: string[];
    readonly name: string;
    readonly comment: string;
    readonly geoLocation?: TransactionGeoLocationRequest;
}

export interface TransactionBatchUpdateCategoryRequest {
    readonly transactionIds: string[];
    readonly categoryId: string;
}

export interface TransactionBatchUpdateAccountRequest {
    readonly transactionIds: string[];
    readonly accountId: string;
    readonly isDestinationAccount: boolean;
}

export interface TransactionBatchAddTagsRequest {
    readonly transactionIds: string[];
    readonly tagIds: string[];
}

export interface TransactionBatchRemoveTagsRequest {
    readonly transactionIds: string[];
    readonly tagIds: string[];
}

export interface TransactionBatchClearTagsRequest {
    readonly transactionIds: string[];
}

export interface TransactionMoveBetweenAccountsRequest {
    readonly fromAccountId: string;
    readonly toAccountId: string;
}

export interface TransactionDeleteRequest {
    readonly id: string;
}

export interface TransactionBatchDeleteRequest {
    readonly ids: string[];
    readonly password: string;
}

export interface TransactionCreateBatchRequest {
    readonly transactions: TransactionCreateRequest[];
}

export interface TransactionImportRequest {
    readonly transactions: TransactionCreateRequest[];
    readonly clientSessionId: string;
}

export interface TransactionImportResponse {
    readonly finished: boolean;
    readonly importedCount: number;
    readonly totalCount: number;
}

export interface TransactionListByMaxTimeRequest {
    readonly maxTime: number;
    readonly minTime: number;
    readonly count: number;
    readonly page: number;
    readonly withCount: boolean;
    readonly type: number;
    readonly categoryIds: string;
    readonly accountIds: string;
    readonly tagFilter: string;
    readonly amountFilter: string;
    readonly keyword: string;
    readonly matchMode: number;
    readonly mustHavePictures?: boolean;
    readonly withPictures?: boolean;
}

export interface TransactionListInMonthByPageRequest {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly type: number;
    readonly categoryIds: string;
    readonly accountIds: string;
    readonly tagFilter: string;
    readonly amountFilter: string;
    readonly keyword: string;
    readonly matchMode: number;
    readonly mustHavePictures?: boolean;
    readonly withPictures?: boolean;
}

export interface TransactionAllListRequest {
    readonly startTime: number;
    readonly endTime: number;
    readonly withPictures?: boolean;
}

export interface TransactionReconciliationStatementRequest {
    readonly accountId: string;
    readonly startTime: number;
    readonly endTime: number;
}

export type TransactionGeoLocationResponse = Coordinate;

export interface TransactionInfoResponse {
    readonly id: string;
    readonly timeSequenceId: string;
    readonly type: number;
    readonly categoryId: string;
    readonly category?: TransactionCategoryInfoResponse;
    readonly time: number;
    readonly utcOffset: number;
    readonly sourceAccountId: string;
    readonly sourceAccount?: AccountInfoResponse;
    readonly destinationAccountId: string;
    readonly destinationAccount?: AccountInfoResponse;
    readonly sourceAmount: number;
    readonly destinationAmount: number;
    readonly hideAmount: boolean;
    readonly tagIds: string[];
    readonly tags?: TransactionTagInfoResponse[];
    readonly pictures?: TransactionPictureInfoBasicResponse[];
    readonly name: string;
    readonly comment: string;
    readonly geoLocation?: TransactionGeoLocationResponse;
    readonly editable: boolean;
}

export interface TransactionStatisticRequest {
    readonly startTime: number;
    readonly endTime: number;
    readonly tagFilter: string;
    readonly keyword: string;
    readonly matchMode: number;
    readonly useTransactionTimezone: boolean;
}

export interface YearMonthRangeRequest {
    readonly startYearMonth: string;
    readonly endYearMonth: string;
}

export interface TransactionStatisticTrendsRequest extends YearMonthRangeRequest {
    readonly tagFilter: string;
    readonly keyword: string;
    readonly matchMode: number;
    readonly useTransactionTimezone: boolean;
}

export interface TransactionStatisticAssetTrendsRequest {
    readonly startTime: number;
    readonly endTime: number;
}

export const ALL_TRANSACTION_AMOUNTS_REQUEST_TYPE = [
    'today',
    'thisWeek',
    'thisMonth',
    'thisYear',
    'lastMonth',
    'monthBeforeLastMonth',
    'monthBeforeLast2Months',
    'monthBeforeLast3Months',
    'monthBeforeLast4Months',
    'monthBeforeLast5Months',
    'monthBeforeLast6Months',
    'monthBeforeLast7Months',
    'monthBeforeLast8Months',
    'monthBeforeLast9Months',
    'monthBeforeLast10Months'
] as const;

export type TransactionAmountsRequestType = typeof ALL_TRANSACTION_AMOUNTS_REQUEST_TYPE[number];

export const LATEST_12MONTHS_TRANSACTION_AMOUNTS_REQUEST_TYPES: TransactionAmountsRequestType[] = [
    'monthBeforeLast10Months',
    'monthBeforeLast9Months',
    'monthBeforeLast8Months',
    'monthBeforeLast7Months',
    'monthBeforeLast6Months',
    'monthBeforeLast5Months',
    'monthBeforeLast4Months',
    'monthBeforeLast3Months',
    'monthBeforeLast2Months',
    'monthBeforeLastMonth',
    'lastMonth',
    'thisMonth'
];

export interface TransactionAmountsRequestParams extends PartialRecord<TransactionAmountsRequestType, StartEndTime> {
    readonly useTransactionTimezone: boolean;
    today?: StartEndTime;
    thisWeek?: StartEndTime;
    thisMonth?: StartEndTime;
    thisYear?: StartEndTime;
    lastMonth?: StartEndTime;
    monthBeforeLastMonth?: StartEndTime;
    monthBeforeLast2Months?: StartEndTime;
    monthBeforeLast3Months?: StartEndTime;
    monthBeforeLast4Months?: StartEndTime;
    monthBeforeLast5Months?: StartEndTime;
    monthBeforeLast6Months?: StartEndTime;
    monthBeforeLast7Months?: StartEndTime;
    monthBeforeLast8Months?: StartEndTime;
    monthBeforeLast9Months?: StartEndTime;
    monthBeforeLast10Months?: StartEndTime;
}

export class TransactionAmountsRequest {
    public readonly useTransactionTimezone: boolean;
    public readonly query: string;

    public constructor(useTransactionTimezone: boolean, query: string) {
        this.useTransactionTimezone = useTransactionTimezone;
        this.query = query;
    }

    public buildQuery(): string {
        return `use_transaction_timezone=${this.useTransactionTimezone}` + (this.query.length ? '&query=' + this.query : '');
    }

    public static of(params: TransactionAmountsRequestParams): TransactionAmountsRequest {
        const queryParams: string[] = [];

        ALL_TRANSACTION_AMOUNTS_REQUEST_TYPE.forEach((type) => {
            if (params[type]) {
                queryParams.push(`${type}_${params[type].startTime}_${params[type].endTime}`);
            }
        });

        return new TransactionAmountsRequest(params.useTransactionTimezone, (queryParams.length ? queryParams.join('|') : ''));
    }
}

export interface TransactionInfoPageWrapperResponse {
    readonly items: TransactionInfoResponse[];
    readonly nextTimeSequenceId?: number;
    readonly totalCount?: number;
}

export interface TransactionInfoPageWrapperResponse2 {
    readonly items: TransactionInfoResponse[];
    readonly totalCount: number;
}

export interface TransactionReconciliationStatementResponseItem extends TransactionInfoResponse {
    readonly accountOpeningBalance: string;
    readonly accountClosingBalance: string;
}

export interface TransactionReconciliationStatementResponse {
    readonly transactions: TransactionReconciliationStatementResponseItem[];
    readonly totalInflows: string;
    readonly totalOutflows: string;
    readonly openingBalance: string;
    readonly closingBalance: string;
}

export interface TransactionUnreconciledCountRequest {
    readonly accountIds: string[];
}

export interface TransactionUnreconciledCountItem {
    readonly accountId: string;
    readonly count: number;
}

export interface TransactionUnreconciledCountResponse {
    readonly items: TransactionUnreconciledCountItem[];
}

export interface TransactionReconciliationStatementResponseItemWithInfo extends TransactionReconciliationStatementResponseItem {
    readonly sourceAccount?: Account;
    readonly sourceAccountName: string;
    readonly destinationAccount?: Account;
    readonly category?: TransactionCategory;
    readonly categoryName: string;
}

export interface TransactionReconciliationStatementResponseWithInfo {
    readonly transactions: TransactionReconciliationStatementResponseItemWithInfo[];
    readonly totalInflows: BigDecimal;
    readonly totalOutflows: BigDecimal;
    readonly openingBalance: BigDecimal;
    readonly closingBalance: BigDecimal;
}

export interface TransactionPageWrapper {
    readonly items: Transaction[];
    readonly totalCount?: number;
}

export interface TransactionStatisticResponse {
    readonly startTime: number;
    readonly endTime: number;
    readonly items: TransactionStatisticResponseItem[];
}

export interface TransactionStatisticResponseItem {
    readonly categoryId: string;
    readonly accountId: string;
    readonly relatedAccountId?: string;
    readonly relatedAccountType?: number;
    readonly amount: string;
}

export interface TransactionStatisticTrendsResponseItem {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly items: TransactionStatisticResponseItem[];
}

export interface TransactionStatisticAssetTrendsResponseItem extends YearMonthDay {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly day: number;
    readonly items: TransactionStatisticAssetTrendsResponseDataItem[];
}

export interface TransactionStatisticAssetTrendsResponseDataItem {
    readonly accountId: string;
    readonly accountOpeningBalance: string;
    readonly accountClosingBalance: string;
}

export interface YearMonthDataItem extends Year1BasedMonth, Record<string, unknown> {}

export interface YearMonthDayDataItem extends YearMonthDay, Record<string, unknown> {}

export interface YearMonthItems<T extends Year1BasedMonth> extends Record<string, unknown> {
    readonly items: T[];
}

export interface YearMonthDayItems<T extends YearMonthDay> extends Record<string, unknown> {
    readonly items: T[];
}

export interface SortableTransactionStatisticDataItem {
    readonly name: string;
    readonly displayOrders: number[];
    readonly value: BigDecimal;
}

export interface TransactionStatisticResponseItemWithInfo extends TransactionStatisticResponseItem {
    categoryId: string;
    accountId: string;
    relatedAccountId?: string;
    amount: string;
    account?: Account;
    primaryAccount?: Account;
    relatedAccount?: Account;
    relatedPrimaryAccount?: Account;
    relatedAccountType?: number;
    category?: TransactionCategory;
    primaryCategory?: TransactionCategory;
    amountInDefaultCurrency: BigDecimal | null;
}

export interface TransactionStatisticResponseWithInfo {
    readonly startTime: number;
    readonly endTime: number;
    readonly items: TransactionStatisticResponseItemWithInfo[];
}

export interface TransactionStatisticTrendsResponseItemWithInfo {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly items: TransactionStatisticResponseItemWithInfo[];
}

export interface TransactionStatisticAssetTrendsResponseItemWithInfo {
    readonly year: number;
    readonly month: number; // 1-based (1 = January, 12 = December)
    readonly day: number;
    readonly items: TransactionStatisticResponseItemWithInfo[];
}

export type TransactionStatisticDataItemType = 'category' | 'account' | 'total';

export interface TransactionStatisticDataItemBase extends SortableTransactionStatisticDataItem, CategoricalChartSourceDataItem {
    readonly name: string;
    readonly type: TransactionStatisticDataItemType;
    readonly id: string;
    readonly icon: string;
    readonly iconType: IconType;
    readonly color: ColorValue;
    readonly hidden: boolean;
    readonly displayOrders: number[];
    readonly value: BigDecimal;
}

export interface TransactionCategoricalOverviewAnalysisData {
    readonly totalIncome: BigDecimal;
    readonly totalExpense: BigDecimal;
    readonly items: TransactionCategoricalOverviewAnalysisDataItem[];
}

export enum TransactionCategoricalOverviewAnalysisDataItemType {
    IncomeByPrimaryCategory = 'incomeByPrimaryCategory',
    IncomeBySecondaryCategory = 'incomeBySecondaryCategory',
    IncomeByAccount = 'incomeByAccount',
    ExpenseByAccount = 'expenseByAccount',
    NetCashFlow = 'netCashFlow',
    ExpenseBySecondaryCategory = 'expenseBySecondaryCategory',
    ExpenseByPrimaryCategory = 'expenseByPrimaryCategory'
}

export interface TransactionCategoricalOverviewAnalysisDataItem extends SortableTransactionStatisticDataItem {
    readonly id: string;
    readonly name: string;
    readonly type: TransactionCategoricalOverviewAnalysisDataItemType;
    readonly displayOrders: number[];
    readonly hidden: boolean;
    readonly inflows: TransactionCategoricalOverviewAnalysisDataItemOutflowItem[];
    readonly outflows: TransactionCategoricalOverviewAnalysisDataItemOutflowItem[];
    value: BigDecimal;
    totalNonNegativeAmount: BigDecimal;
    includeInPercent?: boolean;
    percent?: number;
}

export interface TransactionCategoricalOverviewAnalysisDataItemOutflowItem {
    readonly relatedItem: TransactionCategoricalOverviewAnalysisDataItem;
    amount: BigDecimal;
}

export interface TransactionCategoricalAnalysisData {
    readonly value: BigDecimal;
    readonly items: TransactionCategoricalAnalysisDataItem[];
}

export interface TransactionCategoricalAnalysisDataItem extends Record<string, unknown>, TransactionStatisticDataItemBase {
    readonly percent: number;
    readonly originalValue?: BigDecimal;
    readonly originalCurrency?: string;
}

export interface TransactionTrendsAnalysisData {
    readonly items: TransactionTrendsAnalysisDataItem[];
}

export interface TransactionTrendsAnalysisDataItem extends Record<string, unknown>, TransactionStatisticDataItemBase {
    readonly items: TransactionTrendsAnalysisDataAmount[];
}

export interface TransactionTrendsAnalysisDataAmount extends Record<string, unknown>, Year1BasedMonth {
    readonly year: number;
    readonly month1base: number;
    readonly value: BigDecimal;
}

export interface TransactionAssetTrendsAnalysisData {
    readonly items: TransactionAssetTrendsAnalysisDataItem[];
}

export interface TransactionAssetTrendsAnalysisDataItem extends Record<string, unknown>, TransactionStatisticDataItemBase {
    readonly items: TransactionAssetTrendsAnalysisDataAmount[];
}

export interface TransactionAssetTrendsAnalysisDataAmount extends Record<string, unknown>, YearMonthDay {
    readonly year: number;
    readonly month: number;
    readonly day: number;
    readonly value: BigDecimal;
}

export interface TransactionInsightDataItem extends TransactionInfoResponse {
    readonly id: string;
    readonly time: number;
    readonly utcOffset: number;
    readonly type: number;
    readonly primaryCategory: TransactionCategoryInfoResponse;
    readonly primaryCategoryName: string;
    readonly secondaryCategory: TransactionCategoryInfoResponse;
    readonly secondaryCategoryName: string;
    readonly sourceAccount: AccountInfoResponse;
    readonly sourceAccountName: string;
    readonly destinationAccount?: AccountInfoResponse;
    readonly destinationAccountName?: string;
    readonly sourceAmount: number;
    readonly destinationAmount: number;
    readonly hideAmount: boolean;
    readonly tags: TransactionTagInfoResponse[];
    readonly comment: string;
    readonly geoLocation?: TransactionGeoLocationResponse;
}

export interface TransactionInsightDataItemWithQueryIndexes extends TransactionInsightDataItem {
    readonly queryIndexes: number[];
}

export type TransactionAmountsResponse = PartialRecord<TransactionAmountsRequestType, TransactionAmountsResponseItem>;

export interface TransactionAmountsResponseItem {
    readonly startTime: number;
    readonly endTime: number;
    readonly amounts: TransactionAmountsResponseItemAmountInfo[];
}

export interface TransactionAmountsResponseItemAmountInfo {
    readonly currency: string;
    readonly incomeAmount: string;
    readonly expenseAmount: string;
}

export interface TransactionDailyAmountsRequest {
    readonly startTime: number;
    readonly endTime: number;
    readonly useTransactionTimezone: boolean;
    readonly excludeAccountIds: string[];
    readonly excludeCategoryIds: string[];
    readonly tagFilter: string;
}

export interface TransactionDailyAmountsResponseItem {
    readonly date: string;
    readonly amounts: TransactionAmountsResponseItemAmountInfo[];
}

export type TransactionOverviewData = PartialRecord<TransactionAmountsRequestType, TransactionOverviewDataItem>;

export type TransactionOverviewDisplayTime = PartialRecord<TransactionAmountsRequestType, TransactionOverviewDisplayTimeItem>;

export interface TransactionOverviewDisplayTimeItem {
    readonly displayTime?: string;
    readonly startTime?: string;
    readonly endTime?: string;
}

export interface TransactionOverviewDataItem {
    readonly valid: boolean;
    readonly incomeAmount: BigDecimal;
    readonly expenseAmount: BigDecimal;
    readonly incompleteIncomeAmount: boolean;
    readonly incompleteExpenseAmount: boolean;
    readonly amounts?: TransactionAmountsResponseItemAmountInfo[];
}

export interface TransactionMonthlyIncomeAndExpenseData {
    readonly monthStartTime: number;
    readonly incomeAmount: BigDecimal;
    readonly expenseAmount: BigDecimal;
    readonly incompleteIncomeAmount: boolean;
    readonly incompleteExpenseAmount: boolean;
}

export const EMPTY_TRANSACTION_RESULT: TransactionPageWrapper = {
    items: [],
    totalCount: 0
}
