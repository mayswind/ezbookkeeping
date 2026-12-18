<template>
    <f7-page @page:afterin="onPageAfterIn">
        <f7-navbar>
            <f7-nav-left :class="{ disabled: saving }" :back-link="tt('Back')"/>
            <f7-nav-title :title="isEdit ? 'Edit Goal' : 'New Goal'"/>
            <f7-nav-right :class="{ disabled: loading || saving }">
                <f7-link :text="isEdit ? tt('Save') : 'Create'" @click="save"></f7-link>
            </f7-nav-right>
        </f7-navbar>

        <f7-block-title>What do you want to reach?</f7-block-title>
        <f7-list strong inset dividers :class="{ disabled: loading || saving }">
            <f7-list-item radio :key="option.type" :title="option.title" :footer="option.example"
                          :checked="goal.type === option.type" :disabled="isEdit && goal.type !== option.type"
                          @change="setType(option.type)"
                          v-for="option in GOAL_TYPE_OPTIONS"></f7-list-item>
        </f7-list>

        <f7-list strong inset dividers class="margin-top" :class="{ disabled: loading || saving }">
            <f7-list-input type="text" clear-button label="Name" :maxlength="GOAL_MAX_NAME_LENGTH"
                           :placeholder="namePlaceholder"
                           v-model:value="goal.name"></f7-list-input>

            <f7-list-item class="list-item-with-header-and-title" link="#" no-chevron header="Account"
                          :class="{ disabled: !allVisibleAccounts.length }"
                          :title="selectedAccountName"
                          @click="showAccountSheet = true"
                          v-if="goal.type === GoalType.AccountBalance">
                <two-column-list-item-selection-sheet primary-key-field="id" primary-value-field="category"
                                                      primary-title-field="name" primary-footer-field="displayBalance"
                                                      primary-icon-field="icon" primary-icon-type-field="iconType" primary-icon-type="account"
                                                      primary-sub-items-field="accounts"
                                                      :primary-title-i18n="true"
                                                      secondary-key-field="id" secondary-value-field="id"
                                                      secondary-title-field="name" secondary-footer-field="displayBalance"
                                                      secondary-icon-field="icon" secondary-icon-type-field="iconType" secondary-icon-type="account" secondary-color-field="color"
                                                      :enable-filter="true" :filter-placeholder="tt('Find account')" :filter-no-items-text="tt('No available account')"
                                                      :items="allVisibleCategorizedAccounts"
                                                      v-model:show="showAccountSheet"
                                                      v-model="goal.accountId">
                </two-column-list-item-selection-sheet>
            </f7-list-item>

            <f7-list-input type="select" label="Count" :value="goal.assetMode"
                           info="Net worth subtracts credit cards and loans. Converted to your default currency."
                           @input="goal.assetMode = parseInt($event.target.value, 10)"
                           v-if="goal.type === GoalType.TotalAssets">
                <option :value="GoalAssetMode.TotalAssets">Total assets · {{ formatGoalAmount(getAssetModeValue(GoalAssetMode.TotalAssets), defaultCurrency) }}</option>
                <option :value="GoalAssetMode.NetWorth">Net worth · {{ formatGoalAmount(getAssetModeValue(GoalAssetMode.NetWorth), defaultCurrency) }}</option>
            </f7-list-input>

            <f7-list-item class="list-item-with-header-and-title" link="#" no-chevron
                          :header="amountLabel"
                          :title="goal.targetAmount > 0 ? formatGoalAmount(goal.targetAmount, goal.currency) : 'Set an amount'"
                          @click="showAmountSheet = true">
                <number-pad-sheet :min-value="0"
                                  :max-value="GOAL_MAX_TARGET_AMOUNT"
                                  :currency="goal.currency"
                                  v-model:show="showAmountSheet"
                                  v-model="goal.targetAmount"
                ></number-pad-sheet>
            </f7-list-item>

            <f7-list-item class="list-item-with-header-and-title" link="#" no-chevron
                          header="Target date (optional)"
                          :title="goal.targetDate ? formatGoalDateText(goal.targetDate) : 'No date'"
                          @click="showTargetDateSheet = true"
                          v-if="goal.type !== GoalType.MonthlySaving">
                <date-selection-sheet v-model:show="showTargetDateSheet"
                                      :model-value="targetDateValue"
                                      @update:model-value="setTargetDate">
                </date-selection-sheet>
            </f7-list-item>

            <f7-list-input type="select" label="Starting from" :value="startYearMonth"
                           @input="setStartYearMonth(parseInt($event.target.value, 10))"
                           v-if="goal.type === GoalType.MonthlySaving">
                <option :value="option.value" :key="option.value" v-for="option in startMonthOptions">{{ option.title }}</option>
            </f7-list-input>
        </f7-list>

        <f7-block class="goal-mobile-edit-hint" v-if="hint">
            <f7-icon f7="info_circle" size="18px"></f7-icon>
            <span>{{ hint }}</span>
        </f7-block>

        <f7-list strong inset :class="{ disabled: loading || saving }">
            <f7-list-button @click="save">{{ isEdit ? 'Save Goal' : 'Create Goal' }}</f7-list-button>
        </f7-list>
    </f7-page>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import type { Router } from 'framework7/types';

import { useI18n } from '@/locales/helpers.ts';
import { useI18nUIComponents, showLoading, hideLoading } from '@/lib/ui/mobile.ts';

import { useSettingsStore } from '@/stores/setting.ts';
import { useAccountsStore } from '@/stores/account.ts';
import { useGoalsStore } from '@/stores/goal.ts';

import type { TextualYearMonthDay } from '@/core/datetime.ts';
import { PARENT_ACCOUNT_CURRENCY_PLACEHOLDER } from '@/consts/currency.ts';

import type { Account, CategorizedAccountWithDisplayBalance } from '@/models/account.ts';
import {
    Goal,
    GoalType,
    GoalAssetMode,
    GOAL_MAX_NAME_LENGTH,
    GOAL_MAX_TARGET_AMOUNT,
    GOAL_MIN_TARGET_AMOUNT
} from '@/models/goal.ts';

import {
    averageMonthlySaving,
    compareGoalDates,
    formatGoalDate,
    getGoalDateYearMonth,
    getRequiredPerMonth,
    parseGoalDate,
    GOAL_RATE_MONTHS
} from '@/lib/goal.ts';
import { shiftYearMonth } from '@/lib/category_budget.ts';

import { GOAL_TYPE_OPTIONS, useGoalPageBase, useGoalDisplay } from './GoalPageBase.ts';

const props = defineProps<{
    f7route: Router.Route;
    f7router: Router.Router;
}>();

const { tt, getCategorizedAccountsWithDisplayBalance } = useI18n();
const { routeBackOnError, showAlert, showToast } = useI18nUIComponents();
const { formatGoalAmount, formatGoalDateText, formatDateValue, formatMonthYear } = useGoalDisplay();
const { today, defaultCurrency, allAccountsMap, getGoalCurrentValue, getGoalSeries, loadBaseData, loadTrendsForTypes } = useGoalPageBase();

const settingsStore = useSettingsStore();
const accountsStore = useAccountsStore();
const goalsStore = useGoalsStore();

const editGoalId = ref<string>(props.f7route.query['id'] || '');
const isEdit = computed<boolean>(() => !!editGoalId.value);

const goal = ref<Goal>(Goal.createNewGoal(GoalType.AccountBalance, defaultCurrency.value, formatGoalDate(today.value)));
const loading = ref<boolean>(true);
const saving = ref<boolean>(false);
const loadingError = ref<unknown | null>(null);
const showAccountSheet = ref<boolean>(false);
const showAmountSheet = ref<boolean>(false);
const showTargetDateSheet = ref<boolean>(false);

const allVisibleAccounts = computed<Account[]>(() => accountsStore.allVisiblePlainAccounts);
const allVisibleCategorizedAccounts = computed<CategorizedAccountWithDisplayBalance[]>(() => getCategorizedAccountsWithDisplayBalance(
    allVisibleAccounts.value,
    settingsStore.appSettings.showAccountBalance,
    settingsStore.appSettings.accountCategoryOrders
));

const currentYearMonth = computed<number>(() => today.value.year * 100 + today.value.month);

const startYearMonth = computed<number>(() => {
    const startDate = parseGoalDate(goal.value.startDate);
    return startDate ? getGoalDateYearMonth(startDate) : currentYearMonth.value;
});

const startMonthOptions = computed<{ value: number, title: string }[]>(() => {
    const options: { value: number, title: string }[] = [];
    const values = new Set<number>();

    for (let offset = -12; offset <= 12; offset++) {
        values.add(shiftYearMonth(currentYearMonth.value, offset));
    }

    values.add(startYearMonth.value);

    for (const value of [...values].sort((a, b) => a - b)) {
        options.push({ value: value, title: formatMonthYear({ year: Math.floor(value / 100), month: value % 100, day: 1 }) });
    }

    return options;
});

const selectedAccountName = computed<string>(() => {
    const account = allAccountsMap.value[goal.value.accountId];

    if (!account) {
        return goal.value.accountId && goal.value.accountId !== '0' ? 'Account deleted' : 'Choose an account';
    }

    const parent = account.parentId && account.parentId !== '0' ? allAccountsMap.value[account.parentId] : undefined;
    return parent ? `${parent.name} · ${account.name}` : account.name;
});

const namePlaceholder = computed<string>(() => {
    if (goal.value.type === GoalType.AccountBalance) {
        return 'e.g. Emergency fund';
    } else if (goal.value.type === GoalType.TotalAssets) {
        return 'e.g. First 100k';
    }

    return 'e.g. Save every month';
});

const amountLabel = computed<string>(() => {
    if (goal.value.type === GoalType.AccountBalance) {
        return 'Target balance';
    } else if (goal.value.type === GoalType.TotalAssets) {
        return 'Target amount';
    }

    return 'Amount per month';
});

const targetDateValue = computed<TextualYearMonthDay | undefined>(() => {
    const date = parseGoalDate(goal.value.targetDate);
    return date ? formatGoalDate(date) as TextualYearMonthDay : undefined;
});

const hasAccount = computed<boolean>(() => goal.value.type !== GoalType.AccountBalance || !!allAccountsMap.value[goal.value.accountId]);
const currentValue = computed<number>(() => hasAccount.value && goal.value.type !== GoalType.MonthlySaving ? getGoalCurrentValue(goal.value) : 0);

const hint = computed<string>(() => {
    const currentGoal = goal.value;
    const currency = currentGoal.currency;

    if (currentGoal.type === GoalType.MonthlySaving) {
        let text = 'Each month counts income minus expense. Transfers between your own accounts are ignored.';
        const average = averageMonthlySaving(getGoalSeries(currentGoal));

        if (average !== null) {
            text += ` Over the last ${GOAL_RATE_MONTHS} months you saved ${formatGoalAmount(average, currency)} on average.`;
        }

        return text;
    }

    if (!hasAccount.value) {
        return 'Pick the account to track. Its balance counts toward the goal, including any sub-accounts.';
    }

    const current = currentValue.value;
    const subject = currentGoal.type === GoalType.AccountBalance ? 'You have' : (currentGoal.assetMode === GoalAssetMode.NetWorth ? 'Your net worth is' : 'Your total assets are');
    let text = `${subject} ${formatGoalAmount(current, currency)} ${currentGoal.type === GoalType.AccountBalance ? 'now' : 'today'}.`;

    if (currentGoal.targetAmount <= 0) {
        return text;
    }

    if (current >= currentGoal.targetAmount) {
        return `${text} That's already above ${formatGoalAmount(currentGoal.targetAmount, currency)}.`;
    }

    const targetDate = parseGoalDate(currentGoal.targetDate);
    const required = getRequiredPerMonth(currentGoal, current, today.value);

    if (targetDate && required !== null) {
        text += ` To reach ${formatGoalAmount(currentGoal.targetAmount, currency)} by ${formatDateValue(targetDate)} you need about ${formatGoalAmount(required, currency)} a month.`;
    } else {
        text += ` ${formatGoalAmount(currentGoal.targetAmount - current, currency)} to go. Add a date to see if you are on pace.`;
    }

    return text;
});

function getAssetModeValue(assetMode: GoalAssetMode): number {
    const preview = goal.value.clone();
    preview.type = GoalType.TotalAssets;
    preview.assetMode = assetMode;
    preview.currency = defaultCurrency.value;
    return getGoalCurrentValue(preview);
}

function getAccountCurrency(accountId: string): string {
    const account = allAccountsMap.value[accountId];

    if (!account || !account.currency || account.currency === PARENT_ACCOUNT_CURRENCY_PLACEHOLDER) {
        return defaultCurrency.value;
    }

    return account.currency;
}

function setType(type: GoalType): void {
    if (isEdit.value || goal.value.type === type) {
        return;
    }

    goal.value.type = type;

    if (type === GoalType.AccountBalance) {
        goal.value.currency = getAccountCurrency(goal.value.accountId);
    } else {
        goal.value.currency = defaultCurrency.value;
    }

    if (type === GoalType.MonthlySaving) {
        goal.value.targetDate = '';
        goal.value.startDate = formatGoalDate({ year: today.value.year, month: today.value.month, day: 1 });
        loadTrendsForTypes([GoalType.MonthlySaving], false).catch(handleError);
    } else {
        goal.value.startDate = formatGoalDate(today.value);
    }
}

function setTargetDate(value: TextualYearMonthDay | ''): void {
    const date = parseGoalDate(value);
    goal.value.targetDate = date ? formatGoalDate(date) : '';
}

function setStartYearMonth(yearMonth: number): void {
    goal.value.startDate = formatGoalDate({ year: Math.floor(yearMonth / 100), month: yearMonth % 100, day: 1 });
}

function getProblemMessage(): string {
    const currentGoal = goal.value;

    if (!currentGoal.name.trim()) {
        return 'Please enter a name for the goal';
    }

    if (currentGoal.type === GoalType.AccountBalance && !allAccountsMap.value[currentGoal.accountId]) {
        return 'Please choose an account';
    }

    if (currentGoal.targetAmount < GOAL_MIN_TARGET_AMOUNT || currentGoal.targetAmount > GOAL_MAX_TARGET_AMOUNT) {
        return 'Please enter a target amount greater than zero';
    }

    const startDate = parseGoalDate(currentGoal.startDate);
    const targetDate = parseGoalDate(currentGoal.targetDate);

    if (currentGoal.type !== GoalType.MonthlySaving && targetDate && startDate && compareGoalDates(targetDate, startDate) <= 0) {
        return 'The target date must be after the start date';
    }

    return '';
}

function save(): void {
    const problemMessage = getProblemMessage();

    if (problemMessage) {
        showAlert(problemMessage);
        return;
    }

    const goalToSave = goal.value.clone();
    goalToSave.name = goalToSave.name.trim();

    if (goalToSave.type === GoalType.AccountBalance) {
        goalToSave.currency = getAccountCurrency(goalToSave.accountId);
    }

    const originalGoal = isEdit.value ? goalsStore.getGoal(editGoalId.value) : null;

    // snapshot of the value when the goal is created or starts tracking another account / asset mode, the start of the pace line
    if (!originalGoal || originalGoal.accountId !== goalToSave.accountId || originalGoal.assetMode !== goalToSave.assetMode) {
        goalToSave.startAmount = goalToSave.type === GoalType.MonthlySaving ? 0 : Math.round(getGoalCurrentValue(goalToSave));
    }

    saving.value = true;
    showLoading(() => saving.value);

    goalsStore.saveGoal({ goal: goalToSave }).then(() => {
        saving.value = false;
        hideLoading();
        showToast(isEdit.value ? 'Goal saved' : 'Goal created');
        props.f7router.back();
    }).catch(error => {
        saving.value = false;
        hideLoading();
        handleError(error);
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handleError(error: any): void {
    if (!error?.processed) {
        showToast(error?.message || error);
    }
}

function load(): void {
    loading.value = true;

    loadBaseData(false).then(() => {
        if (isEdit.value) {
            const existingGoal = goalsStore.getGoal(editGoalId.value);

            if (!existingGoal) {
                throw { message: 'Unable to retrieve goal' };
            }

            goal.value = existingGoal.clone();
        } else {
            goal.value.currency = defaultCurrency.value;
        }

        loading.value = false;

        if (goal.value.type === GoalType.MonthlySaving) {
            loadTrendsForTypes([GoalType.MonthlySaving], false).catch(handleError);
        }
    }).catch(error => {
        loading.value = false;
        loadingError.value = error;
        handleError(error);
    });
}

watch(() => goal.value.accountId, (accountId) => {
    if (goal.value.type === GoalType.AccountBalance && allAccountsMap.value[accountId]) {
        goal.value.currency = getAccountCurrency(accountId);
    }
});

function onPageAfterIn(): void {
    routeBackOnError(props.f7router, loadingError);
}

load();
</script>

<style>
.goal-mobile-edit-hint {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0.8;
}

.goal-mobile-edit-hint .icon {
    flex: none;
    color: var(--f7-theme-color);
}
</style>
