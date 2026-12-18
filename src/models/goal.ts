export enum GoalType {
    AccountBalance = 0,
    TotalAssets = 1,
    MonthlySaving = 2
}

export enum GoalAssetMode {
    TotalAssets = 0,
    NetWorth = 1
}

export const GOAL_MAX_NAME_LENGTH: number = 64;
export const GOAL_MAX_COUNT: number = 100;
export const GOAL_MIN_TARGET_AMOUNT: number = 1;
export const GOAL_MAX_TARGET_AMOUNT: number = 99999999999;

export interface GoalInfoResponse {
    readonly id: string;
    readonly type: GoalType;
    readonly name: string;
    readonly accountId: string;
    readonly assetMode: GoalAssetMode;
    readonly targetAmount: number; // in cents
    readonly startAmount: number; // in cents, value of the goal when it was created
    readonly currency: string;
    readonly startDate: string; // e.g. 2026-10-01
    readonly targetDate: string; // e.g. 2027-06-30, empty when there is no target date
    readonly displayOrder: number;
}

export interface GoalCreateRequest {
    readonly type: GoalType;
    readonly name: string;
    readonly accountId: string;
    readonly assetMode: GoalAssetMode;
    readonly targetAmount: number;
    readonly startAmount: number;
    readonly currency: string;
    readonly startDate: string;
    readonly targetDate: string;
}

export interface GoalModifyRequest {
    readonly id: string;
    readonly name: string;
    readonly accountId: string;
    readonly assetMode: GoalAssetMode;
    readonly targetAmount: number;
    readonly startAmount: number; // only used by the server when the account or asset mode changes
    readonly currency: string;
    readonly startDate: string;
    readonly targetDate: string;
}

export const GOAL_PLAN_MAX_LENGTH: number = 10000;

export interface GoalPlanInfoResponse {
    readonly content: string; // markdown
    readonly updatedUnixTime: number; // 0 when the plan has never been saved
}

export interface GoalPlanSaveRequest {
    readonly content: string;
}

export interface GoalDeleteRequest {
    readonly id: string;
}

export class Goal implements GoalInfoResponse {
    public id: string;
    public type: GoalType;
    public name: string;
    public accountId: string;
    public assetMode: GoalAssetMode;
    public targetAmount: number;
    public startAmount: number;
    public currency: string;
    public startDate: string;
    public targetDate: string;
    public displayOrder: number;

    private constructor(id: string, type: GoalType, name: string, accountId: string, assetMode: GoalAssetMode, targetAmount: number, startAmount: number, currency: string, startDate: string, targetDate: string, displayOrder: number) {
        this.id = id;
        this.type = type;
        this.name = name;
        this.accountId = accountId;
        this.assetMode = assetMode;
        this.targetAmount = targetAmount;
        this.startAmount = startAmount;
        this.currency = currency;
        this.startDate = startDate;
        this.targetDate = targetDate;
        this.displayOrder = displayOrder;
    }

    public get hasTargetDate(): boolean {
        return this.type !== GoalType.MonthlySaving && !!this.targetDate;
    }

    public fillFrom(other: Goal): void {
        this.id = other.id;
        this.type = other.type;
        this.name = other.name;
        this.accountId = other.accountId;
        this.assetMode = other.assetMode;
        this.targetAmount = other.targetAmount;
        this.startAmount = other.startAmount;
        this.currency = other.currency;
        this.startDate = other.startDate;
        this.targetDate = other.targetDate;
        this.displayOrder = other.displayOrder;
    }

    public clone(): Goal {
        return new Goal(this.id, this.type, this.name, this.accountId, this.assetMode, this.targetAmount, this.startAmount, this.currency, this.startDate, this.targetDate, this.displayOrder);
    }

    public toCreateRequest(): GoalCreateRequest {
        return {
            type: this.type,
            name: this.name,
            accountId: this.type === GoalType.AccountBalance ? this.accountId : '0',
            assetMode: this.type === GoalType.TotalAssets ? this.assetMode : GoalAssetMode.TotalAssets,
            targetAmount: this.targetAmount,
            startAmount: this.startAmount,
            currency: this.currency,
            startDate: this.startDate,
            targetDate: this.type === GoalType.MonthlySaving ? '' : this.targetDate
        };
    }

    public toModifyRequest(): GoalModifyRequest {
        return {
            id: this.id,
            name: this.name,
            accountId: this.type === GoalType.AccountBalance ? this.accountId : '0',
            assetMode: this.type === GoalType.TotalAssets ? this.assetMode : GoalAssetMode.TotalAssets,
            targetAmount: this.targetAmount,
            startAmount: this.startAmount,
            currency: this.currency,
            startDate: this.startDate,
            targetDate: this.type === GoalType.MonthlySaving ? '' : this.targetDate
        };
    }

    public static of(response: GoalInfoResponse): Goal {
        return new Goal(
            response.id,
            response.type,
            response.name,
            response.accountId,
            response.assetMode,
            response.targetAmount,
            response.startAmount,
            response.currency,
            response.startDate,
            response.targetDate || '',
            response.displayOrder
        );
    }

    public static fromResponse(response: GoalInfoResponse): Goal {
        return Goal.of(response);
    }

    public static ofMulti(responses: GoalInfoResponse[]): Goal[] {
        const goals: Goal[] = [];

        for (const response of responses) {
            goals.push(Goal.of(response));
        }

        return goals;
    }

    public static createNewGoal(type: GoalType, currency: string, startDate: string): Goal {
        return new Goal(
            '', // id
            type,
            '', // name
            '0', // accountId
            GoalAssetMode.TotalAssets,
            0, // targetAmount
            0, // startAmount
            currency,
            startDate,
            '', // targetDate
            0 // displayOrder
        );
    }
}
