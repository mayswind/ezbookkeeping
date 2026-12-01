<template>
    <v-autocomplete
        ref="accountSelect"
        auto-select-first
        persistent-placeholder
        :density="density"
        :variant="variant"
        :readonly="readonly"
        :disabled="disabled"
        :label="label"
        :placeholder="placeholder"
        :items="flatItems"
        :custom-filter="filterItem"
        :no-data-text="noDataText"
        :menu-props="{ contentClass: 'grouped-account-select-menu' }"
        :model-value="modelValue"
        @update:model-value="onValueUpdated"
    >
        <template #selection="{ item }">
            <div class="d-flex align-center text-truncate">
                <ItemIcon class="me-2" size="21.5px"
                          icon-type="account"
                          :icon-id="item.account?.icon"
                          :color="item.account?.color" />
                <span class="text-truncate">{{ item.title }}</span>
            </div>
        </template>

        <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps" :title="item.title" :subtitle="item.account?.displayBalance">
                <template #prepend>
                    <ItemIcon class="me-3" size="24px"
                              icon-type="account"
                              :icon-id="item.account?.icon"
                              :color="item.account?.color" />
                </template>
            </v-list-item>
        </template>
    </v-autocomplete>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components/VAutocomplete';

import { computed, useTemplateRef } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { NormalizedText } from '@/core/text.ts';
import type { AccountWithDisplayBalance, CategorizedAccountWithDisplayBalance } from '@/models/account.ts';

import type { ComponentDensity, InputVariant } from '@/lib/ui/desktop.ts';

interface AccountOption {
    type?: 'subheader';
    title: string;
    value?: string;
    categoryTitle?: string;
    account?: AccountWithDisplayBalance;
}

const props = defineProps<{
    modelValue: string;
    items: CategorizedAccountWithDisplayBalance[];
    density?: ComponentDensity;
    variant?: InputVariant;
    disabled?: boolean;
    readonly?: boolean;
    label?: string;
    placeholder?: string;
    noDataText?: string;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: string): void;
}>();

const { ti } = useI18n();

const accountSelect = useTemplateRef<VAutocomplete>('accountSelect');

// A single level list: every account is one click away, grouped under its account category
const flatItems = computed<AccountOption[]>(() => {
    const options: AccountOption[] = [];

    for (const group of props.items) {
        if (!group.accounts || !group.accounts.length) {
            continue;
        }

        const categoryTitle = ti(group.name, true);
        options.push({ type: 'subheader', title: categoryTitle });

        for (const account of group.accounts) {
            options.push({ title: account.name, value: account.id, categoryTitle: categoryTitle, account: account });
        }
    }

    return options;
});

// searching matches the account name, or the category name (which shows all accounts of that category)
function filterItem(value: unknown, query: string, item?: { raw?: AccountOption }): boolean {
    const normalizedQuery = NormalizedText.normalizeForSearch(query ?? '');

    if (!normalizedQuery) {
        return true;
    }

    const raw = item?.raw;
    const title = NormalizedText.normalizeForSearch(raw?.title ?? String(value ?? ''));
    const categoryTitle = NormalizedText.normalizeForSearch(raw?.categoryTitle ?? '');

    return title.indexOf(normalizedQuery) >= 0 || categoryTitle.indexOf(normalizedQuery) >= 0;
}

function onValueUpdated(value: string | null): void {
    if (value) {
        emit('update:modelValue', value);
    }
}

function focus(): void {
    accountSelect.value?.focus();
}

defineExpose({ focus });
</script>

<style>
.grouped-account-select-menu .v-list-subheader {
    font-weight: 600;
}
</style>
