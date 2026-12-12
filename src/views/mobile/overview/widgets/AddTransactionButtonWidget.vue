<template>
    <f7-segmented round class="add-transaction-button-group margin-horizontal" v-if="showDropdownMenu && hasTransactionAddMenuItems">
        <f7-button round large fill :icon-f7="finalDefaultActionIcon" :text="finalDefaultActionText" :style="buttonStyle"
                   @click="executeDefaultAction" />
        <f7-button round large fill class="add-transaction-menu-button" icon-f7="chevron_down"
                   :style="buttonStyle"
                   :popover-open="`.add-transaction-button-widget-popover-menu-${widgetId}`"
                   :aria-label="tt('More')"/>
    </f7-segmented>

    <f7-segmented round class="add-transaction-button-group margin-horizontal" v-else-if="!showDropdownMenu || !hasTransactionAddMenuItems" >
        <f7-button round large fill :icon-f7="finalDefaultActionIcon" :text="finalDefaultActionText" :style="buttonStyle"
                   @click="executeDefaultAction" />
    </f7-segmented>

    <f7-popover class="add-transaction-button-widget-popover-menu" :class="`add-transaction-button-widget-popover-menu-${widgetId}`">
        <f7-list dividers>
            <f7-list-item key="AddTransaction" link="#" popover-close
                          :title="tt('Add Transaction')"
                          @click="emit('navigate', MobileOverviewWidgetNavigationType.Url, '/transaction/add')"
                          v-if="finalDefaultAction !== AddTransactionButtonDefaultAction.AddTransaction">
                <template #media>
                    <f7-icon f7="plus"></f7-icon>
                </template>
            </f7-list-item>
            <f7-list-item key="AIClipboardTextRecognition" link="#" no-chevron popover-close
                          :title="tt('AI Clipboard Text Recognition')"
                          @click="emit('navigate', MobileOverviewWidgetNavigationType.AIClipboardTextRecognition)"
                          v-if="isTransactionFromAITextRecognitionEnabled() && finalDefaultAction !== AddTransactionButtonDefaultAction.AIClipboardTextRecognition">
                <template #media>
                    <f7-icon f7="wand_stars"></f7-icon>
                </template>
            </f7-list-item>
            <f7-list-item key="AIImageRecognition" link="#" no-chevron popover-close
                          :title="tt('AI Image Recognition')"
                          @click="emit('navigate', MobileOverviewWidgetNavigationType.AIImageRecognition)"
                          v-if="isTransactionFromAIImageRecognitionEnabled() && finalDefaultAction !== AddTransactionButtonDefaultAction.AIImageRecognition">
                <template #media>
                    <f7-icon f7="wand_stars"></f7-icon>
                </template>
            </f7-list-item>
            <f7-list-item popover-close link="#" :key="template.id" :title="template.name"
                          @click="emit('navigate', MobileOverviewWidgetNavigationType.Url, '/transaction/add?templateId=' + template.id)"
                          v-for="template in allNormalTransactionTemplates">
                <template #media>
                    <f7-icon f7="doc_plaintext"></f7-icon>
                </template>
            </f7-list-item>
        </f7-list>
    </f7-popover>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useI18n } from '@/locales/helpers.ts';

import { useEnvironmentsStore } from '@/stores/environment.ts';
import { useTransactionTemplatesStore } from '@/stores/transactionTemplate.ts';

import type { ColorValue } from '@/core/color.ts';
import { MobileOverviewWidgetNavigationType, AddTransactionButtonDefaultAction } from '@/core/overview_layout.ts';

import { DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR } from '@/consts/color.ts';

import type { TransactionTemplate } from '@/models/transaction_template.ts';

import { getContrastTextColor } from '@/lib/color.ts';
import {
    isTransactionFromAITextRecognitionEnabled,
    isTransactionFromAIImageRecognitionEnabled
} from '@/lib/server_settings.ts';

const props = defineProps<{
    widgetId: string;
    title?: string;
    defaultAction?: AddTransactionButtonDefaultAction;
    showDropdownMenu: boolean;
    lightBackgroundColor?: ColorValue;
    darkBackgroundColor?: ColorValue;
}>();

const emit = defineEmits<{
    (e: 'navigate', type: MobileOverviewWidgetNavigationType, path?: string): void;
}>();

const { tt } = useI18n();

const environmentsStore = useEnvironmentsStore();
const transactionTemplatesStore = useTransactionTemplatesStore();

const allNormalTransactionTemplates = computed<TransactionTemplate[]>(() => transactionTemplatesStore.allVisibleNormalTemplates);

const finalDefaultAction = computed<AddTransactionButtonDefaultAction>(() => {
    if (props.defaultAction === AddTransactionButtonDefaultAction.AIClipboardTextRecognition && isTransactionFromAITextRecognitionEnabled()) {
        return AddTransactionButtonDefaultAction.AIClipboardTextRecognition;
    } else if (props.defaultAction === AddTransactionButtonDefaultAction.AIImageRecognition && isTransactionFromAIImageRecognitionEnabled()) {
        return AddTransactionButtonDefaultAction.AIImageRecognition;
    }

    return AddTransactionButtonDefaultAction.AddTransaction;
});

const finalDefaultActionIcon = computed<string>(() => finalDefaultAction.value === AddTransactionButtonDefaultAction.AddTransaction ? 'plus' : 'wand_stars');

const finalDefaultActionText = computed<string>(() => {
    if (props.title) {
        return props.title;
    }

    if (finalDefaultAction.value === AddTransactionButtonDefaultAction.AIClipboardTextRecognition) {
        return tt('AI Clipboard Text Recognition');
    } else if (finalDefaultAction.value === AddTransactionButtonDefaultAction.AIImageRecognition) {
        return tt('AI Image Recognition');
    }

    return tt('Add Transaction');
});

function executeDefaultAction(): void {
    if (finalDefaultAction.value === AddTransactionButtonDefaultAction.AIClipboardTextRecognition) {
        emit('navigate', MobileOverviewWidgetNavigationType.AIClipboardTextRecognition);
    } else if (finalDefaultAction.value === AddTransactionButtonDefaultAction.AIImageRecognition) {
        emit('navigate', MobileOverviewWidgetNavigationType.AIImageRecognition);
    } else {
        emit('navigate', MobileOverviewWidgetNavigationType.Url, '/transaction/add');
    }
}

const isDarkMode = computed<boolean>(() => environmentsStore.framework7DarkMode || false);
const backgroundColor = computed<ColorValue>(() => isDarkMode.value ?
    props.darkBackgroundColor ?? DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR :
    props.lightBackgroundColor ?? DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR);

const buttonStyle = computed<Record<string, string>>((): Record<string, string> => {
    if (backgroundColor.value === DEFAULT_MOBILE_ADD_TRANSACTION_BUTTON_BACKGROUND_COLOR) {
        return {};
    }

    return {
        '--f7-button-fill-bg-color': `#${backgroundColor.value}`,
        '--f7-button-fill-pressed-bg-color': `color-mix(in srgb, #${backgroundColor.value}, white 20%)`,
        '--f7-button-fill-text-color': `#${getContrastTextColor(backgroundColor.value)}`
    };
});

const hasTransactionAddMenuItems = computed<boolean>(() => isTransactionFromAITextRecognitionEnabled() || isTransactionFromAIImageRecognitionEnabled() || (allNormalTransactionTemplates.value && allNormalTransactionTemplates.value.length > 0));
</script>

<style>
.add-transaction-button-group .add-transaction-menu-button {
    flex: 0 0 var(--f7-button-large-height);
    width: var(--f7-button-large-height);
    border-left: 1px solid var(--f7-segmented-raised-divider-color);

    > .icon {
        padding-inline-end: 2px;
    }
}

.add-transaction-button-widget-popover-menu .popover-inner {
    max-height: 400px;
    overflow-y: auto;
}
</style>
