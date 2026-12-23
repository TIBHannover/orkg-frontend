'use client';

import { debounce, isEqual } from 'lodash';
import { FC, useEffect, useRef } from 'react';

import { clearDrafts, writeDrafts } from '@/components/Templates/TemplateEditor/helpers/draftStorage';
import type { TemplateDraft } from '@/components/Templates/TemplateEditor/helpers/types';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';

type DraftPersistenceProps = {
    /** Storage key of this editor; see `draftScope` on the provider. */
    scope: string;
    /** The drafts were restored from this scope, so they count as touched from the start. */
    isRestored: boolean;
};

/**
 * Parks the unsaved drafts of the surrounding editor in the browser. Rendered by the provider for a
 * `draftScope`, the way `GraphResolver` is: it subscribes to the store outside React, so a keystroke
 * in the inspector never re-renders the editor just to save.
 */
const DraftPersistence: FC<DraftPersistenceProps> = ({ scope, isRestored }) => {
    const store = useEditorStore();
    // the drafts the editor opened with; the reducer is immutable, so an untouched draft is still `===` this
    const pristine = useRef<Record<string, TemplateDraft> | null>(null);
    const hasEntry = useRef(isRestored);
    // declared before the effect below, so its cleanup has run when that one's does
    const isUnmounting = useRef(false);

    useEffect(() => {
        isUnmounting.current = false;
        return () => {
            isUnmounting.current = true;
        };
    }, []);

    useEffect(() => {
        if (pristine.current === null && !isRestored) {
            pristine.current = store.getSnapshot().state.templates;
        }
        const drop = () => {
            if (hasEntry.current) {
                hasEntry.current = false;
                clearDrafts(scope);
            }
        };
        const flush = debounce(() => {
            const { templates, baselines, rootId, ui } = store.getSnapshot().state;
            // untouched since the editor opened: revisiting must not greet the user with a banner about a blank template
            if (pristine.current && (templates === pristine.current || isEqual(templates, pristine.current))) {
                drop();
                return;
            }
            hasEntry.current = true;
            writeDrafts(scope, {
                rootId,
                templates,
                baselines,
                ui: {
                    positions: ui.positions,
                    isAutoArranged: ui.isAutoArranged,
                    expandedIds: ui.expandedIds,
                    collapsedClassIds: ui.collapsedClassIds,
                },
            });
        }, 300);

        const onChange = () => {
            // saved (or fully undone): drop the entry straight away — a redirect may unmount us before the timer fires
            if (store.getSnapshot().derived.dirtyIds.length === 0) {
                flush.cancel();
                drop();
                return;
            }
            flush();
        };
        const unsubscribe = store.subscribe(onChange);
        onChange();
        return () => {
            if (isUnmounting.current) {
                // leaving within the debounce: the leave dialog promised the changes are kept, so the pending write is made now
                flush.flush();
            } else {
                // Reset: the drafts it just threw away must not be parked again
                flush.cancel();
            }
            unsubscribe();
        };
    }, [scope, isRestored, store]);

    return null;
};

export default DraftPersistence;
