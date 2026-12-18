<template>
    <v-dialog width="620" :persistent="submitting" v-model="showState">
        <v-card class="pa-2 pa-sm-4">
            <template #title>
                <div class="d-flex align-center">
                    <span>{{ editGoal ? 'Edit goal' : 'New goal' }}</span>
                    <v-spacer/>
                    <v-btn density="comfortable" color="default" variant="text" :icon="true"
                           aria-label="Close" :disabled="submitting" @click="cancel">
                        <v-icon :icon="mdiClose"/>
                    </v-btn>
                </div>
            </template>

            <v-card-text class="d-flex flex-column ga-5">
                <fieldset class="goal-type-fieldset">
                    <legend class="text-body-medium font-weight-bold text-medium-emphasis mb-2">What do you want to reach?</legend>
                    <div class="goal-type-options">
                        <button type="button" class="goal-type-option" :key="option.type"
                                :class="{ 'goal-type-option-selected': option.type === type }"
                                :aria-pressed="option.type === type ? 'true' : 'false'"
                                :disabled="submitting || (!!editGoal && option.type !== type)"
                                @click="type = option.type"
                                v-for="option in typeOptions">
                            <v-icon :icon="option.icon" size="20" class="mb-1" :color="option.type === type ? 'primary' : undefined"/>
                            <span class="text-body-large font-weight-bold">{{ option.title }}</span>
                            <span class="text-body-small text-medium-emphasis">{{ option.example }}</span>
                        </button>
                    </div>
                </fieldset>

                <v-text-field type="text" persistent-placeholder
                              label="Name"
                              :placeholder="namePlaceholder"
                              :disabled="submitting"
                              :maxlength="GOAL_MAX_NAME_LENGTH"
                              hide-details="auto"
                              v-model="name"/>

                <v-autocomplete item-title="name" item-value="id" persistent-placeholder
                                label="Account"
                                placeholder="Choose an account"
                                :no-data-text="tt('No available account')"
                                :disabled="submitting"
                                :items="accountOptions"
                                hide-details="auto"
                                v-model="accountId"
                                v-if="type === GoalType.AccountBalance">
                    <template #item="{ props: itemProps, item }">
                        <v-list-item v-bind="itemProps" :title="item.name" :subtitle="item.subtitle">
                            <template #prepend>
                                <ItemIcon class="me-3" icon-type="account" :icon-id="item.icon" :color="item.color"/>
                            </template>
                        </v-list-item>
                    </template>
                    <template #selection="{ item }">
                        <span>{{ item.name }}</span>
                        <span class="text-medium-emphasis ms-2">· {{ item.subtitle }}</span>
                    </template>
                </v-autocomplete>

                <div class="d-flex flex-column ga-2" v-if="type === GoalType.TotalAssets">
                    <span class="text-body-medium font-weight-bold">Count</span>
                    <div class="goal-mode-options" role="radiogroup" aria-label="Count">
                        <button type="button" role="radio" class="goal-mode-option" :key="option.mode"
                                :class="{ 'goal-mode-option-selected': option.mode === assetMode }"
                                :aria-checked="option.mode === assetMode ? 'true' : 'false'"
                                :disabled="submitting"
                                @click="assetMode = option.mode"
                                v-for="option in assetModeOptions">
                            <v-icon size="20" :color="option.mode === assetMode ? 'primary' : undefined"
                                    :icon="option.mode === assetMode ? mdiRadioboxMarked : mdiRadioboxBlank"/>
                            <span>{{ option.title }} · {{ formatGoalAmount(option.value, defaultCurrency) }}</span>
                        </button>
                    </div>
                    <span class="text-body-small text-medium-emphasis">Net worth subtracts credit cards and loans. Converted to your default currency.</span>
                </div>

                <v-row>
                    <v-col cols="12" sm="6">
                        <amount-input persistent-placeholder
                                      :label="type === GoalType.MonthlySaving ? 'Amount per month' : 'Target amount'"
                                      :currency="currency"
                                      :show-currency="true"
                                      :disabled="submitting"
                                      v-model="targetAmount"/>
                    </v-col>
                    <v-col cols="12" sm="6">
                        <v-select item-title="title" item-value="value"
                                  label="Starting from"
                                  :disabled="submitting"
                                  :items="startMonthOptions"
                                  v-model="startYearMonth"
                                  v-if="type === GoalType.MonthlySaving"/>
                        <date-select :clearable="true"
                                     label="Target date (optional)"
                                     no-data-text="No date"
                                     :disabled="submitting"
                                     v-model="targetDateModel"
                                     v-else/>
                    </v-col>
                </v-row>

                <div class="goal-edit-hint text-body-medium" :class="{ 'goal-edit-hint-error': !!problem }">
                    <v-icon size="18" class="flex-shrink-0 mt-px" :color="problem ? 'error' : 'primary'" :icon="problem ? mdiAlertCircleOutline : mdiInformationOutline"/>
                    <span>{{ problem || hint }}</span>
                </div>
            </v-card-text>

            <v-card-actions class="px-6">
                <v-spacer/>
                <v-btn color="secondary" variant="tonal" :disabled="submitting" @click="cancel">{{ tt('Cancel') }}</v-btn>
                <v-btn color="primary" variant="flat" :disabled="!!problem || !isComplete || submitting" @click="save">
                    {{ editGoal ? tt('Save') : 'Create goal' }}
                    <v-progress-circular indeterminate size="22" class="ms-2" v-if="submitting"/>
                </v-btn>
            </v-card-actions>
        </v-card>
    </v-dialog>

    <snack-bar ref="snackbar"/>
</template>

<script setup lang="ts">
import SnackBar from '@/components/desktop/SnackBar.vue';

import { ref, computed, useTemplateRef } from 'vue';

import { useI18n } from '@/locales/helpers.ts';
import { getTodayYearMonthDay } from '@/views/base/statistics/CategoryBudgetReportBase.ts';
import { useGoalDisplay } from '@/views/desktop/goals/GoalPageBase.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useUserStore } from '@/stores/user.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useExchangeRatesStore } from '@/stores/exchangeRates.ts';
import { useGoalsStore } from '@/stores/goal.ts';

import { AccountType } from '@/core/account.ts';
import type { TextualYearMonthDay } from '@/core/datetime.ts';
import { PARENT_ACCOUNT_CURRENCY_PLACEHOLDER } from '@/consts/currency.ts';

import type { Account } from '@/models/account.ts';
import {
    type GoalInfoResponse,
    Goal,
    GoalType,
    GoalAssetMode,
    GOAL_MAX_NAME_LENGTH,
    GOAL_MAX_TARGET_AMOUNT,
    GOAL_MIN_TARGET_AMOUNT
} from '@/models/goal.ts';

import {
    type YearMonthDayValue,
    GOAL_RATE_MONTHS,
    compareGoalDates,
    computeCurrentGoalValue,
    formatGoalDate,
    getGoalDateYearMonth,
    getRequiredPerMonth,
    parseGoalDate
} from '@/lib/goal.ts';
import { getNumericYearMonth, getTextualYearMonth, shiftYearMonth } from '@/lib/category_budget.ts';

import {
    mdiAlertCircleOutline,
    mdiBankOutline,
    mdiCalendarMonthOutline,
    mdiClose,
    mdiInformationOutline,
    mdiRadioboxBlank,
    mdiRadioboxMarked,
    mdiTrendingUp
} from '@mdi/js';

type SnackBarType = InstanceType<typeof SnackBar>;

export interface GoalEditOptions {
    goal?: Goal;
}

export interface GoalEditResponse {
    message: string;
    goal: Goal;
}

interface GoalAccountOption {
    id: string;
    name: string;
    subtitle: string;
    icon: string;
    color: string;
}

const props = defineProps<{
    averageSaving?: number | null; // average monthly saving over the last full months, in the default currency
}>();

const START_MONTH_PAST_OPTIONS = 11;
const START_MONTH_FUTURE_OPTIONS = 12;

const { tt } = useI18n();
const { formatGoalAmount, formatGoalDay, formatGoalYearMonth } = useGoalDisplay();

const settingsStore = useSettingsStore();
const userStore = useUserStore();
const accountsStore = useAccountsStore();
const exchangeRatesStore = useExchangeRatesStore();
const goalsStore = useGoalsStore();

const snackbar = useTemplateRef<SnackBarType>('snackbar');

const showState = ref<boolean>(false);
const submitting = ref<boolean>(false);
const today = ref<YearMonthDayValue>(getTodayYearMonthDay());
const editGoal = ref<Goal | null>(null);

const type = ref<GoalType>(GoalType.AccountBalance);
const name = ref<string>('');
const accountId = ref<string | null>(null);
const assetMode = ref<GoalAssetMode>(GoalAssetMode.TotalAssets);
const targetAmount = ref<number>(0);
const targetDate = ref<string>('');
const startYearMonth = ref<number>(0);

let resolveFunc: ((value: GoalEditResponse) => void) | null = null;
let rejectFunc: ((reason?: unknown) => void) | null = null;

const defaultCurrency = computed<string>(() => userStore.currentUserDefaultCurrency);
const currentYearMonth = computed<number>(() => getNumericYearMonth(today.value.year, today.value.month));

const typeOptions = [
    { type: GoalType.AccountBalance, title: 'Account balance', example: 'Have a set amount in one account', icon: mdiBankOutline },
    { type: GoalType.TotalAssets, title: 'Total assets', example: 'Reach an amount across all accounts', icon: mdiTrendingUp },
    { type: GoalType.MonthlySaving, title: 'Monthly saving', example: 'Save a set amount every month', icon: mdiCalendarMonthOutline }
];

const namePlaceholder = computed<string>(() => {
    switch (type.value) {
        case GoalType.AccountBalance:
            return 'e.g. Emergency fund';
        case GoalType.TotalAssets:
            return 'e.g. First 100k';
        default:
            return 'e.g. Save every month';
    }
});

const selectedAccount = computed<Account | null>(() => accountId.value ? (accountsStore.allAccountsMap[accountId.value] ?? null) : null);

const currency = computed<string>(() => {
    if (type.value === GoalType.AccountBalance && selectedAccount.value) {
        return getAccountGoalCurrency(selectedAccount.value);
    } else if (editGoal.value && type.value !== GoalType.AccountBalance) {
        return editGoal.value.currency;
    }

    return defaultCurrency.value;
});

const accountOptions = computed<GoalAccountOption[]>(() => {
    const options: GoalAccountOption[] = [];

    for (const account of accountsStore.allMixedPlainAccounts) {
        if (account.hidden && account.id !== accountId.value) {
            continue;
        }

        const goalCurrency = getAccountGoalCurrency(account);
        const value = getCurrentValue({ type: GoalType.AccountBalance, accountId: account.id, assetMode: GoalAssetMode.TotalAssets, currency: goalCurrency });
        const isParent = account.type === AccountType.MultiSubAccounts.type;

        options.push({
            id: account.id,
            name: account.name,
            subtitle: formatGoalAmount(value, goalCurrency) + (isParent ? ' · all sub-accounts' : ''),
            icon: account.icon,
            color: account.color
        });
    }

    return options;
});

const assetModeOptions = computed<{ mode: GoalAssetMode, title: string, value: number }[]>(() => [
    { mode: GoalAssetMode.TotalAssets, title: 'Total assets', value: getCurrentValue({ type: GoalType.TotalAssets, accountId: '0', assetMode: GoalAssetMode.TotalAssets, currency: defaultCurrency.value }) },
    { mode: GoalAssetMode.NetWorth, title: 'Net worth', value: getCurrentValue({ type: GoalType.TotalAssets, accountId: '0', assetMode: GoalAssetMode.NetWorth, currency: defaultCurrency.value }) }
]);

const startMonthOptions = computed<{ title: string, value: number }[]>(() => {
    const options: { title: string, value: number }[] = [];

    for (let i = -START_MONTH_PAST_OPTIONS; i <= START_MONTH_FUTURE_OPTIONS; i++) {
        const yearMonth = shiftYearMonth(currentYearMonth.value, i);
        options.push({ title: formatGoalYearMonth(yearMonth) + (i === 0 ? ' (this month)' : ''), value: yearMonth });
    }

    if (startYearMonth.value && !options.some(option => option.value === startYearMonth.value)) {
        options.unshift({ title: formatGoalYearMonth(startYearMonth.value), value: startYearMonth.value });
    }

    return options;
});

const targetDateModel = computed<TextualYearMonthDay | undefined>({
    get: () => targetDate.value ? targetDate.value as TextualYearMonthDay : undefined,
    set: (value: TextualYearMonthDay | undefined) => {
        targetDate.value = value || '';
    }
});

// start date of the goal: kept when editing, today (or the first day of the chosen month for monthly saving goals) when creating
const startDate = computed<string>(() => {
    if (type.value === GoalType.MonthlySaving) {
        return `${getTextualYearMonth(startYearMonth.value)}-01`;
    } else if (editGoal.value) {
        return editGoal.value.startDate;
    }

    return formatGoalDate(today.value);
});

const draftGoal = computed<GoalInfoResponse>(() => ({
    id: editGoal.value?.id ?? '',
    type: type.value,
    name: name.value,
    accountId: type.value === GoalType.AccountBalance ? (accountId.value ?? '0') : '0',
    assetMode: type.value === GoalType.TotalAssets ? assetMode.value : GoalAssetMode.TotalAssets,
    targetAmount: targetAmount.value,
    startAmount: editGoal.value ? editGoal.value.startAmount : 0,
    currency: currency.value,
    startDate: startDate.value,
    targetDate: type.value === GoalType.MonthlySaving ? '' : targetDate.value,
    displayOrder: editGoal.value?.displayOrder ?? 0
}));

const currentValue = computed<number>(() => {
    if (type.value === GoalType.MonthlySaving || (type.value === GoalType.AccountBalance && !selectedAccount.value)) {
        return 0;
    }

    return getCurrentValue(draftGoal.value);
});

const isComplete = computed<boolean>(() => {
    if (!name.value.trim() || targetAmount.value < GOAL_MIN_TARGET_AMOUNT) {
        return false;
    }

    return type.value !== GoalType.AccountBalance || !!selectedAccount.value;
});

const problem = computed<string>(() => {
    if (targetAmount.value > GOAL_MAX_TARGET_AMOUNT) {
        return 'The target amount is too large.';
    } else if (targetAmount.value < 0) {
        return 'The target amount must be more than zero.';
    } else if (type.value === GoalType.AccountBalance && selectedAccount.value && currency.value === PARENT_ACCOUNT_CURRENCY_PLACEHOLDER) {
        return 'This account has no currency of its own. Choose one of its sub-accounts.';
    }

    if (type.value !== GoalType.MonthlySaving && targetDate.value) {
        const target = parseGoalDate(targetDate.value);
        const start = parseGoalDate(startDate.value);

        if (target && start && compareGoalDates(target, start) <= 0) {
            return `The target date must be after ${formatGoalDay(start)}.`;
        }
    }

    return '';
});

const hint = computed<string>(() => {
    const target = targetAmount.value;
    const goalCurrency = currency.value;
    const date = type.value !== GoalType.MonthlySaving ? parseGoalDate(targetDate.value) : null;

    if (type.value === GoalType.MonthlySaving) {
        let text = 'Each month counts income minus expense. Transfers between your own accounts are ignored.';

        if (props.averageSaving !== null && props.averageSaving !== undefined) {
            text += ` Over the last ${GOAL_RATE_MONTHS} months you saved ${formatGoalAmount(props.averageSaving, goalCurrency)} on average.`;
        }

        return text;
    }

    if (type.value === GoalType.AccountBalance && !selectedAccount.value) {
        return 'Pick the account whose balance should reach the target. Progress is worked out from its balance, nothing extra to log.';
    }

    const subject = type.value === GoalType.AccountBalance ? 'You have' : (assetMode.value === GoalAssetMode.NetWorth ? 'Your net worth is' : 'Your total assets are');
    const current = formatGoalAmount(currentValue.value, goalCurrency);

    if (target <= 0) {
        return `${subject} ${current} now. Set a target amount to see how far you have to go.`;
    } else if (currentValue.value >= target) {
        return `${subject} ${current} now, so this goal is already reached.`;
    } else if (date) {
        const required = getRequiredPerMonth(draftGoal.value, currentValue.value, today.value);

        if (required !== null) {
            return `${subject} ${current} now. To reach ${formatGoalAmount(target, goalCurrency)} by ${formatGoalDay(date)} you need about ${formatGoalAmount(required, goalCurrency)} a month.`;
        }
    }

    return `${subject} ${current} now — ${formatGoalAmount(target - currentValue.value, goalCurrency)} to go. Add a date to see if you are on pace.`;
});

function getAccountGoalCurrency(account: Account): string {
    if (account.type === AccountType.MultiSubAccounts.type || account.currency === PARENT_ACCOUNT_CURRENCY_PLACEHOLDER) {
        return defaultCurrency.value;
    }

    return account.currency;
}

function getCurrentValue(goal: Pick<GoalInfoResponse, 'type' | 'accountId' | 'assetMode' | 'currency'>): number {
    const fullGoal: GoalInfoResponse = {
        id: '',
        name: '',
        targetAmount: 0,
        startAmount: 0,
        startDate: '',
        targetDate: '',
        displayOrder: 0,
        ...goal
    };

    return computeCurrentGoalValue(fullGoal, accountsStore.allAccountsMap,
        (amount, fromCurrency) => exchangeRatesStore.getExchangedAmount(amount, fromCurrency, goal.currency),
        settingsStore.appSettings.totalAmountExcludeAccountIds);
}

function open(options?: GoalEditOptions): Promise<GoalEditResponse> {
    const goal = options?.goal ?? null;

    today.value = getTodayYearMonthDay();
    editGoal.value = goal ? goal.clone() : null;
    submitting.value = false;

    if (goal) {
        const start = parseGoalDate(goal.startDate);

        type.value = goal.type;
        name.value = goal.name;
        accountId.value = goal.type === GoalType.AccountBalance && goal.accountId !== '0' ? goal.accountId : null;
        assetMode.value = goal.assetMode;
        targetAmount.value = goal.targetAmount;
        targetDate.value = goal.targetDate;
        startYearMonth.value = start ? getGoalDateYearMonth(start) : currentYearMonth.value;
    } else {
        type.value = GoalType.AccountBalance;
        name.value = '';
        accountId.value = null;
        assetMode.value = GoalAssetMode.TotalAssets;
        targetAmount.value = 0;
        targetDate.value = '';
        startYearMonth.value = currentYearMonth.value;
    }

    showState.value = true;

    return new Promise((resolve, reject) => {
        resolveFunc = resolve;
        rejectFunc = reject;
    });
}

function save(): void {
    if (problem.value || !isComplete.value) {
        return;
    }

    const goal = editGoal.value ? editGoal.value.clone() : Goal.createNewGoal(type.value, currency.value, startDate.value);
    const draft = draftGoal.value;

    goal.name = draft.name.trim();
    goal.accountId = draft.accountId;
    goal.assetMode = draft.assetMode;
    goal.targetAmount = draft.targetAmount;
    goal.currency = draft.currency;
    goal.startDate = draft.startDate;
    goal.targetDate = draft.targetDate;

    // snapshot of the value when the goal is created or starts tracking another account / asset mode, the start of the pace line
    if (!editGoal.value || editGoal.value.accountId !== draft.accountId || editGoal.value.assetMode !== draft.assetMode) {
        goal.startAmount = type.value === GoalType.MonthlySaving ? 0 : currentValue.value;
    }

    submitting.value = true;

    goalsStore.saveGoal({ goal: goal }).then(savedGoal => {
        submitting.value = false;
        resolveFunc?.({ message: editGoal.value ? 'Goal saved' : 'Goal created', goal: savedGoal });
        showState.value = false;
    }).catch(error => {
        submitting.value = false;

        if (!error.processed) {
            snackbar.value?.showError(error);
        }
    });
}

function cancel(): void {
    rejectFunc?.();
    showState.value = false;
}

defineExpose({
    open
});
</script>

<style>
.goal-type-fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
}

.goal-type-options {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
}

.goal-type-option,
.goal-mode-option {
    font: inherit;
    color: inherit;
    text-align: start;
    cursor: pointer;
    border: 1px solid rgba(var(--v-border-color), 0.24);
    border-radius: 12px;
    background-color: rgb(var(--v-theme-surface));
    transition: border-color 0.15s ease, background-color 0.15s ease;
}

.goal-type-option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    min-height: 108px;
    padding: 14px;
}

.goal-type-option:hover:not(:disabled),
.goal-mode-option:hover:not(:disabled) {
    border-color: rgba(var(--v-theme-primary), 0.6);
}

.goal-type-option:focus-visible,
.goal-mode-option:focus-visible {
    outline: 2px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.goal-type-option-selected,
.goal-mode-option-selected {
    border: 2px solid rgb(var(--v-theme-primary));
    background-color: rgba(var(--v-theme-primary), 0.08);
}

.goal-type-option-selected {
    padding: 13px;
}

.goal-type-option:disabled:not(.goal-type-option-selected) {
    cursor: default;
    opacity: 0.45;
}

.goal-mode-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
}

.goal-mode-option {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px;
}

.goal-edit-hint {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 14px 16px;
    border-radius: 12px;
    line-height: 1.5;
    background-color: rgba(var(--v-theme-on-surface), 0.04);
}

.goal-edit-hint-error {
    background-color: rgba(var(--v-theme-error), 0.08);
}

@media (max-width: 599px) {
    .goal-type-options,
    .goal-mode-options {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
