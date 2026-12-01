<template>
    <f7-sheet ref="sheet" swipe-to-close swipe-handler=".swipe-handler"
              style="height: auto" :opened="show" @sheet:open="onSheetOpen" @sheet:closed="onSheetClosed">
        <f7-toolbar class="toolbar-with-swipe-handler">
            <div class="swipe-handler"></div>
            <div class="left">
                <f7-link sheet-close icon-f7="xmark" :aria-label="tt('Close')"></f7-link>
            </div>
            <f7-searchbar ref="searchbar" custom-searchs
                          :value="filterContent"
                          :placeholder="filterPlaceholder"
                          :disable-button="false"
                          v-if="enableFilter"
                          @input="filterContent = $event.target.value"
                          @focus="onSearchBarFocus">
            </f7-searchbar>
        </f7-toolbar>
        <f7-page-content class="margin-top">
            <div class="grouped-account-list-container">
                <f7-list dividers class="grouped-account-list no-margin-vertical" v-if="filteredGroups.length">
                    <f7-list-group :key="group.category" v-for="group in filteredGroups">
                        <f7-list-item group-title :title="ti(group.name, true)"></f7-list-item>
                        <f7-list-item link="#" no-chevron
                                      :class="{ 'grouped-account-item-selected': account.id === modelValue }"
                                      :title="account.name"
                                      :footer="account.displayBalance"
                                      :key="account.id"
                                      v-for="account in group.accounts"
                                      @click="onAccountClicked(account)">
                            <template #media>
                                <ItemIcon icon-type="account"
                                          :icon-id="account.icon"
                                          :color="account.color"></ItemIcon>
                            </template>
                            <template #after>
                                <f7-icon class="list-item-checked-icon" f7="checkmark_alt" v-if="account.id === modelValue"></f7-icon>
                            </template>
                        </f7-list-item>
                    </f7-list-group>
                </f7-list>
                <f7-list dividers class="no-margin-vertical" v-else>
                    <f7-list-item :title="filterNoItemsText"></f7-list-item>
                </f7-list>
            </div>
        </f7-page-content>
    </f7-sheet>
</template>

<script setup lang="ts">
import { ref, computed, useTemplateRef } from 'vue';
import type { Sheet, Searchbar } from 'framework7/types';

import { useI18n } from '@/locales/helpers.ts';

import { NormalizedText } from '@/core/text.ts';
import type { AccountWithDisplayBalance, CategorizedAccountWithDisplayBalance } from '@/models/account.ts';

import { type Framework7Dom, scrollSheetToTop } from '@/lib/ui/mobile.ts';

const props = defineProps<{
    modelValue: string;
    items: CategorizedAccountWithDisplayBalance[];
    enableFilter?: boolean;
    filterPlaceholder?: string;
    filterNoItemsText?: string;
    show: boolean;
}>();

const emit = defineEmits<{
    (e: 'update:modelValue', value: string): void;
    (e: 'update:show', value: boolean): void;
}>();

const { tt, ti } = useI18n();

const sheet = useTemplateRef<Sheet.Sheet>('sheet');
const searchbar = useTemplateRef<Searchbar.Searchbar>('searchbar');

const filterContent = ref<string>('');

// A single level list: every account is one tap away, grouped under its account category
const filteredGroups = computed<CategorizedAccountWithDisplayBalance[]>(() => {
    const normalizedFilterContent = NormalizedText.normalizeForSearch(filterContent.value ?? '');
    const groups: CategorizedAccountWithDisplayBalance[] = [];

    for (const group of props.items) {
        if (!group.accounts || !group.accounts.length) {
            continue;
        }

        if (!props.enableFilter || !normalizedFilterContent) {
            groups.push(group);
            continue;
        }

        if (NormalizedText.normalizeForSearch(ti(group.name, true)).indexOf(normalizedFilterContent) >= 0) {
            groups.push(group);
            continue;
        }

        const accounts = group.accounts.filter(account => NormalizedText.normalizeForSearch(account.name).indexOf(normalizedFilterContent) >= 0);

        if (accounts.length) {
            groups.push({ ...group, accounts: accounts });
        }
    }

    return groups;
});

function close(): void {
    emit('update:show', false);
}

function onAccountClicked(account: AccountWithDisplayBalance): void {
    emit('update:modelValue', account.id);
    close();
}

function onSearchBarFocus(): void {
    scrollSheetToTop(sheet.value?.$el as HTMLElement, window.innerHeight); // $el is not Framework7 Dom
}

function scrollToSelectedAccount(sheetEl: Element | undefined): void {
    if (!sheetEl) {
        return;
    }

    const container = sheetEl.querySelector<HTMLElement>('.grouped-account-list-container');
    const selected = sheetEl.querySelector<HTMLElement>('li.grouped-account-item-selected');

    if (!container || !selected) {
        return;
    }

    // list groups are positioned elements, so measure on screen instead of using offsetTop
    const containerRect = container.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    const target = container.scrollTop + (selectedRect.top - containerRect.top) - (container.clientHeight - selectedRect.height) / 2;

    container.scrollTop = Math.max(0, target);
}

function onSheetOpen(event: { $el: Framework7Dom }): void {
    scrollToSelectedAccount(event.$el[0]);
}

function onSheetClosed(): void {
    close();
    filterContent.value = '';
    searchbar.value?.clear();
}
</script>

<style>
.grouped-account-list-container {
    height: 310px;
    overflow-y: auto;
}

@media (max-height: 629px) {
    .grouped-account-list-container {
        height: 290px;
    }
}

/* list groups are nested lists, which Framework7 indents by default */
.grouped-account-list .list-group > ul {
    padding-inline-start: 0;
}
</style>
