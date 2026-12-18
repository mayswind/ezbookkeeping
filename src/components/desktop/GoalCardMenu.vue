<template>
    <v-menu location="bottom end">
        <template #activator="{ props: activatorProps }">
            <v-btn density="comfortable" color="default" variant="text" :icon="true"
                   :aria-label="`More actions for ${item.goal.name}`"
                   v-bind="activatorProps"
                   @click.stop @keydown.enter.stop @keydown.space.stop>
                <v-icon :icon="mdiDotsVertical" size="20"/>
            </v-btn>
        </template>
        <v-list density="compact">
            <v-list-item :prepend-icon="mdiPencilOutline" :title="tt('Edit')" @click="emit('edit', item)"/>
            <v-list-item class="text-error" :prepend-icon="mdiDeleteOutline" :title="tt('Delete')" @click="emit('delete', item)"/>
        </v-list>
    </v-menu>
</template>

<script setup lang="ts">
import { useI18n } from '@/locales/helpers.ts';
import type { GoalViewItem } from '@/views/desktop/goals/GoalPageBase.ts';

import {
    mdiDotsVertical,
    mdiPencilOutline,
    mdiDeleteOutline
} from '@mdi/js';

defineProps<{
    item: GoalViewItem;
}>();

const emit = defineEmits<{
    (e: 'edit', item: GoalViewItem): void;
    (e: 'delete', item: GoalViewItem): void;
}>();

const { tt } = useI18n();
</script>
