<template>
    <div class="goal-plan-editor" :class="{ 'goal-plan-editor-loading': loading, 'goal-plan-editor-editing': showToolbar }"
         @focusin="focused = true" @focusout="onFocusOut">
        <div class="goal-plan-toolbar" role="toolbar" aria-label="Formatting" v-if="editor" v-show="showToolbar">
            <button type="button" class="goal-plan-tool"
                    :class="{ 'goal-plan-tool-active': tool.active?.() }"
                    :title="tool.title" :aria-label="tool.title" :aria-pressed="tool.active ? !!tool.active() : undefined"
                    :disabled="loading || (tool.enabled && !tool.enabled())"
                    :key="tool.title" v-for="tool in tools"
                    @mousedown.prevent
                    @click="tool.run()">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tool.icon"/></svg>
            </button>
            <span class="goal-plan-status" :class="{ 'goal-plan-status-error': status === 'error' || tooLong }" aria-live="polite">{{ statusText }}</span>
        </div>
        <editor-content class="goal-plan-content" :editor="editor"/>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';

import { useGoalsStore } from '@/stores/goal.ts';

import { GOAL_PLAN_MAX_LENGTH } from '@/models/goal.ts';

import {
    mdiFormatBold,
    mdiFormatItalic,
    mdiFormatStrikethrough,
    mdiFormatHeaderPound,
    mdiFormatListBulleted,
    mdiFormatListNumbered,
    mdiFormatListChecks,
    mdiFormatQuoteClose,
    mdiLinkVariant,
    mdiUndo,
    mdiRedo
} from '@mdi/js';

interface Tool {
    readonly title: string;
    readonly icon: string;
    readonly run: () => void;
    readonly active?: () => boolean;
    readonly enabled?: () => boolean;
}

type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

const SAVE_DELAY_MS = 800;
const SAFE_LINK_PATTERN = /^(https?:\/\/|mailto:)/i;

const emit = defineEmits<{
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (e: 'error', error: any): void;
}>();

const goalsStore = useGoalsStore();

const loading = ref<boolean>(true);
const focused = ref<boolean>(false);
const status = ref<SaveStatus>('idle');
const length = ref<number>(0);
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saving = false;
let saveAgain = false;
let lastSaved = '';

const tooLong = computed<boolean>(() => length.value > GOAL_PLAN_MAX_LENGTH);
// the toolbar only shows while editing, or when there is a save problem to see
const showToolbar = computed<boolean>(() => focused.value || status.value === 'error' || tooLong.value);
const statusText = computed<string>(() => {
    if (tooLong.value) {
        return `Too long: ${length.value} / ${GOAL_PLAN_MAX_LENGTH}`;
    } else if (status.value === 'pending' || status.value === 'saving') {
        return 'Saving…';
    } else if (status.value === 'saved') {
        return 'Saved';
    } else if (status.value === 'error') {
        return 'Not saved';
    }

    return '';
});

// registered before useEditor so it runs while the editor still exists (useEditor destroys it in its own onBeforeUnmount)
onBeforeUnmount(() => {
    flushSave();
});

const editor = useEditor({
    editable: false,
    extensions: [
        StarterKit.configure({
            heading: { levels: [1, 2, 3] },
            codeBlock: false,
            link: {
                openOnClick: false,
                autolink: true,
                defaultProtocol: 'https',
                protocols: ['http', 'https', 'mailto'],
                isAllowedUri: url => SAFE_LINK_PATTERN.test(url)
            }
        }),
        TaskList,
        TaskItem.configure({ nested: true }),
        Placeholder.configure({ placeholder: 'Why these goals, and how will you get there? Write your plan here…' }),
        Markdown
    ],
    onUpdate: ({ editor: instance, transaction }) => {
        if (loading.value || !transaction.docChanged) {
            return;
        }

        length.value = [...instance.getMarkdown()].length;
        scheduleSave();
    },
    onBlur: () => {
        flushSave();
    }
});

// keeps the toolbar while focus moves between the text and the toolbar buttons (e.g. with Tab)
function onFocusOut(event: FocusEvent): void {
    const wrapper = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;

    if (!next || !wrapper.contains(next)) {
        focused.value = false;
    }
}

function chain() {
    return editor.value!.chain().focus();
}

function isActive(name: string, attrs?: Record<string, unknown>): boolean {
    return !!editor.value?.isActive(name, attrs);
}

function toggleLink(): void {
    if (isActive('link')) {
        chain().extendMarkRange('link').unsetLink().run();
        return;
    }

    const input = window.prompt('Link address', 'https://');
    const url = input?.trim();

    if (!url || url === 'https://') {
        return;
    }

    const href = SAFE_LINK_PATTERN.test(url) ? url : `https://${url}`;
    chain().extendMarkRange('link').setLink({ href: href }).run();
}

const tools: Tool[] = [
    { title: 'Bold', icon: mdiFormatBold, run: () => chain().toggleBold().run(), active: () => isActive('bold') },
    { title: 'Italic', icon: mdiFormatItalic, run: () => chain().toggleItalic().run(), active: () => isActive('italic') },
    { title: 'Strikethrough', icon: mdiFormatStrikethrough, run: () => chain().toggleStrike().run(), active: () => isActive('strike') },
    { title: 'Heading', icon: mdiFormatHeaderPound, run: () => chain().toggleHeading({ level: 2 }).run(), active: () => isActive('heading') },
    { title: 'Bullet list', icon: mdiFormatListBulleted, run: () => chain().toggleBulletList().run(), active: () => isActive('bulletList') },
    { title: 'Numbered list', icon: mdiFormatListNumbered, run: () => chain().toggleOrderedList().run(), active: () => isActive('orderedList') },
    { title: 'Checklist', icon: mdiFormatListChecks, run: () => chain().toggleTaskList().run(), active: () => isActive('taskList') },
    { title: 'Quote', icon: mdiFormatQuoteClose, run: () => chain().toggleBlockquote().run(), active: () => isActive('blockquote') },
    { title: 'Link', icon: mdiLinkVariant, run: toggleLink, active: () => isActive('link') },
    { title: 'Undo', icon: mdiUndo, run: () => chain().undo().run(), enabled: () => !!editor.value?.can().undo() },
    { title: 'Redo', icon: mdiRedo, run: () => chain().redo().run(), enabled: () => !!editor.value?.can().redo() }
];

function currentMarkdown(): string {
    const instance = editor.value;

    if (!instance || instance.isEmpty) {
        return '';
    }

    return instance.getMarkdown().trim();
}

function scheduleSave(): void {
    if (saveTimer) {
        clearTimeout(saveTimer);
    }

    status.value = 'pending';
    saveTimer = setTimeout(() => {
        saveTimer = null;
        save();
    }, SAVE_DELAY_MS);
}

function flushSave(): void {
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
        save();
    }
}

function save(): void {
    if (loading.value || !editor.value) {
        return;
    }

    if (saving) {
        saveAgain = true;
        return;
    }

    const content = currentMarkdown();

    if ([...content].length > GOAL_PLAN_MAX_LENGTH) {
        status.value = 'error';
        return;
    }

    if (content === lastSaved) {
        status.value = status.value === 'pending' ? 'saved' : status.value;
        return;
    }

    saving = true;
    status.value = 'saving';

    goalsStore.saveGoalPlan({ content: content }).then(() => {
        lastSaved = content;
        status.value = 'saved';
    }).catch(error => {
        status.value = 'error';
        emit('error', error);
    }).finally(() => {
        saving = false;

        if (saveAgain) {
            saveAgain = false;
            save();
        }
    });
}

function setContent(content: string): void {
    lastSaved = content;
    length.value = [...content].length;
    editor.value?.commands.setContent(content, { contentType: 'markdown', emitUpdate: false });
}

// whether the editor holds text the server may not have yet, which a reload must never replace
function hasLocalEdits(): boolean {
    return status.value === 'pending' || status.value === 'saving' || status.value === 'error' || focused.value || !!editor.value?.isFocused;
}

function reload(force: boolean): void {
    if (force && hasLocalEdits()) {
        return;
    }

    loading.value = !goalsStore.goalPlanLoaded;
    const contentBeforeLoad = loading.value ? null : currentMarkdown();

    goalsStore.loadGoalPlan({ force: force }).then(content => {
        if (contentBeforeLoad !== null && (hasLocalEdits() || currentMarkdown() !== contentBeforeLoad)) {
            // the user started editing while the plan was loading
            return;
        }

        setContent(content);
        loading.value = false;
        editor.value?.setEditable(true, false);
    }).catch(error => {
        loading.value = false;
        emit('error', error);
    });
}

watch(editor, instance => {
    if (instance && goalsStore.goalPlanLoaded) {
        setContent(goalsStore.goalPlan);
        loading.value = false;
        instance.setEditable(true, false);
    }
});

defineExpose({
    reload
});

reload(false);
</script>

<style>
.goal-plan-editor {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.goal-plan-editor-loading .goal-plan-content {
    opacity: 0.5;
}

.goal-plan-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-bottom: 1px solid rgba(127, 127, 127, 0.18);
}

.goal-plan-tool {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    opacity: 0.7;
    cursor: pointer;
}

.goal-plan-tool svg {
    width: 20px;
    height: 20px;
    fill: currentColor;
}

.goal-plan-tool:hover:not(:disabled) {
    opacity: 1;
    background-color: rgba(127, 127, 127, 0.14);
}

.goal-plan-tool:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
}

.goal-plan-tool-active {
    opacity: 1;
    background-color: rgba(127, 127, 127, 0.22);
}

.goal-plan-tool:disabled {
    opacity: 0.3;
    cursor: default;
}

.goal-plan-status {
    margin-inline-start: auto;
    padding: 0 8px;
    font-size: 12px;
    opacity: 0.6;
    white-space: nowrap;
}

.goal-plan-status-error {
    opacity: 1;
    color: #d32f2f;
}

.goal-plan-content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
}

.goal-plan-content .tiptap {
    min-height: 140px;
    padding: 10px 14px;
    outline: none;
    line-height: 1.6;
    overflow-wrap: anywhere;
}

.goal-plan-content .tiptap > :first-child {
    margin-top: 0;
}

.goal-plan-content .tiptap > :last-child {
    margin-bottom: 0;
}

.goal-plan-content .tiptap p.is-editor-empty:first-child::before {
    content: attr(data-placeholder);
    float: left;
    height: 0;
    opacity: 0.5;
    pointer-events: none;
}

.goal-plan-content .tiptap h1,
.goal-plan-content .tiptap h2,
.goal-plan-content .tiptap h3 {
    margin: 12px 0 4px;
    line-height: 1.3;
}

.goal-plan-content .tiptap h1 {
    font-size: 1.35rem;
}

.goal-plan-content .tiptap h2 {
    font-size: 1.2rem;
}

.goal-plan-content .tiptap h3 {
    font-size: 1.05rem;
}

.goal-plan-content .tiptap p,
.goal-plan-content .tiptap ul,
.goal-plan-content .tiptap ol,
.goal-plan-content .tiptap blockquote {
    margin: 0 0 6px;
}

.goal-plan-content .tiptap ul,
.goal-plan-content .tiptap ol {
    padding-inline-start: 22px;
}

.goal-plan-content .tiptap li > p {
    margin: 0;
}

.goal-plan-content .tiptap ul[data-type="taskList"] {
    list-style: none;
    padding-inline-start: 2px;
}

.goal-plan-content .tiptap ul[data-type="taskList"] li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
}

.goal-plan-content .tiptap ul[data-type="taskList"] li > label {
    flex: 0 0 auto;
    margin-top: 2px;
    user-select: none;
}

.goal-plan-content .tiptap ul[data-type="taskList"] li > div {
    flex: 1 1 auto;
}

.goal-plan-content .tiptap ul[data-type="taskList"] li[data-checked="true"] > div {
    opacity: 0.6;
    text-decoration: line-through;
}

.goal-plan-content .tiptap blockquote {
    padding: 2px 12px;
    border-inline-start: 3px solid rgba(127, 127, 127, 0.4);
    opacity: 0.85;
}

.goal-plan-content .tiptap code {
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 0.9em;
    background-color: rgba(127, 127, 127, 0.15);
}

.goal-plan-content .tiptap hr {
    border: 0;
    border-top: 1px solid rgba(127, 127, 127, 0.3);
    margin: 12px 0;
}

.goal-plan-content .tiptap a {
    color: inherit;
    text-decoration: underline;
    cursor: text;
}
</style>
