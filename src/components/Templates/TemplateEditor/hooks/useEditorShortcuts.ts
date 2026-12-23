import { RefObject, useEffect } from 'react';

import { stepSelection } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import useAutoLayout from '@/components/Templates/TemplateEditor/hooks/useAutoLayout';
import useEditorActions from '@/components/Templates/TemplateEditor/hooks/useEditorActions';
import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import useEditorHistory from '@/components/Templates/TemplateEditor/hooks/useEditorHistory';
import useEditorSelector from '@/components/Templates/TemplateEditor/hooks/useEditorSelector';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

export const SHORTCUTS: { keys: string[]; description: string; editOnly?: boolean }[] = [
    { keys: ['⌘/Ctrl', 'Z'], description: 'Undo', editOnly: true },
    { keys: ['⇧', '⌘/Ctrl', 'Z'], description: 'Redo', editOnly: true },
    { keys: ['⌘/Ctrl', 'S'], description: 'Save', editOnly: true },
    { keys: ['F'], description: 'Fit the diagram into view' },
    { keys: ['L'], description: 'Auto-layout the templates' },
    { keys: ['I'], description: 'Show or hide the inspector' },
    { keys: ['J'], description: 'Go to the next property (from a template: its first)' },
    { keys: ['K'], description: 'Go to the previous property (from the first: its template)' },
    { keys: ['Esc'], description: 'Deselect and close menus' },
];

const isTypingTarget = (target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) {
        return false;
    }
    // keystrokes inside a dialog belong to that dialog
    return (
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.getAttribute('role') === 'combobox' ||
        target.getAttribute('role') === 'textbox' ||
        !!target.closest('[role="dialog"]')
    );
};

const isInsideDialog = (target: EventTarget | null) => target instanceof Element && !!target.closest('[role="dialog"], [role="alertdialog"]');

type UseEditorShortcutsOptions = {
    /** When set, only keystrokes from inside this element count (a canvas embedded in a page must not own the page's keys). */
    scopeRef?: RefObject<HTMLElement | null>;
    /** The workspace shows the inspector, so the keys that open it and walk through its properties apply. */
    hasInspector?: boolean;
};

/**
 * Keyboard shortcuts of the diagram workspace. There is no delete key on purpose: removing a
 * property, a wire or a template goes through the row, the context menu or the inspector.
 * Listens on `window` so the canvas menus (document listeners) get to consume Esc first.
 */
const useEditorShortcuts = ({ scopeRef, hasInspector = false }: UseEditorShortcutsOptions = {}) => {
    const isEditMode = useEditorSelector(({ derived }) => derived.isEditMode);
    const store = useEditorStore();
    const { dispatch, select } = useEditorDispatch();
    const { undo, redo } = useEditorHistory();
    const { save } = useEditorActions();
    const { runLayout, fitAll } = useAutoLayout();

    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            if (event.defaultPrevented) {
                return;
            }
            if (scopeRef && !(event.target instanceof Node && scopeRef.current?.contains(event.target))) {
                return;
            }
            const mod = event.metaKey || event.ctrlKey;
            const key = event.key.toLowerCase();

            // saving has to work while a field is focused too, and the browser's "Save page" must never open over the editor
            if (mod && key === 's') {
                if (!isEditMode) return;
                event.preventDefault();
                // the save review is itself a dialog: a second Ctrl+S inside it must not open another one
                if (!isInsideDialog(event.target)) {
                    save();
                }
                return;
            }
            if (isTypingTarget(event.target)) {
                return;
            }

            if (mod && key === 'z') {
                if (!isEditMode) return;
                event.preventDefault();
                if (event.shiftKey) {
                    redo();
                } else {
                    undo();
                }
                return;
            }
            if (mod && key === 'y') {
                if (!isEditMode) return;
                event.preventDefault();
                redo();
                return;
            }
            if (mod || event.altKey) {
                return;
            }
            // the store is read when the key is pressed: the shortcuts do not re-render with the selection
            const { state } = store.getSnapshot();
            if (key === 'escape') {
                if (state.ui.selection) {
                    select(null);
                }
                return;
            }
            if (key === 'f') {
                event.preventDefault();
                fitAll();
                return;
            }
            if (key === 'l') {
                event.preventDefault();
                runLayout();
                return;
            }
            if (!hasInspector) {
                return;
            }
            if (key === 'i') {
                event.preventDefault();
                dispatch({ type: 'ui/setInspectorOpen', value: !state.ui.isInspectorOpen });
                return;
            }
            if (key === 'j' || key === 'k') {
                const next = stepSelection(state.templates, state.ui.selection, key === 'j' ? 1 : -1);
                if (next) {
                    event.preventDefault();
                    select(next);
                }
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [scopeRef, store, dispatch, select, isEditMode, hasInspector, undo, redo, save, fitAll, runLayout]);
};

export default useEditorShortcuts;
