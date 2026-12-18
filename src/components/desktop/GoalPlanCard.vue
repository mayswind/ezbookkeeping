<template>
    <section class="goal-plan" aria-label="My plan">
        <goal-plan-editor ref="planEditor" @error="emit('error', $event)"/>
    </section>
</template>

<script setup lang="ts">
import GoalPlanEditor from '@/components/common/GoalPlanEditor.vue';

import { useTemplateRef } from 'vue';

type GoalPlanEditorType = InstanceType<typeof GoalPlanEditor>;

const emit = defineEmits<{
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (e: 'error', error: any): void;
}>();

const planEditor = useTemplateRef<GoalPlanEditorType>('planEditor');

function reload(force: boolean): void {
    planEditor.value?.reload(force);
}

defineExpose({
    reload
});
</script>

<style>
.goal-plan {
    overflow: hidden;
    border-radius: var(--ebk-radius-xl, 16px);
    background-color: rgb(var(--v-theme-surface));
    border: 1px solid rgba(var(--ebk-border), 0.1);
    box-shadow: var(--ebk-shadow-sm);
}

.goal-plan .goal-plan-content {
    max-height: 60vh;
}

.goal-plan .goal-plan-tool-active {
    color: rgb(var(--v-theme-primary));
    background-color: rgba(var(--v-theme-primary), 0.12);
}

.goal-plan .goal-plan-content .tiptap a {
    color: rgb(var(--v-theme-primary));
}

.goal-plan .goal-plan-content .tiptap ul[data-type="taskList"] input {
    accent-color: rgb(var(--v-theme-primary));
}
</style>
