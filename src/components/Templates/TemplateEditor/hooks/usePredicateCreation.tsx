import { useCallback, useState } from 'react';

import ConfirmCreatePropertyModal from '@/components/DataBrowser/components/Footer/AddProperty/ConfirmCreatePropertyModal';
import { createPendingRef, findPendingByLabel } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import useCanvasCommands from '@/components/Templates/TemplateEditor/hooks/useCanvasCommands';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import usePendingEntities from '@/components/Templates/TemplateEditor/hooks/usePendingEntities';

type PendingPredicate = { label: string; key: string | null };

/**
 * Asking for a predicate a picker does not know yet: the confirmation dialog, then the property it
 * becomes the path of — the row `key` names, or a new row when the request carries no key. The
 * predicate is pending (only created on Save); a label already pending is reused without asking again.
 * Render `modal` next to the pickers.
 */
const usePredicateCreation = (templateId: string) => {
    const { dispatch } = useEditorStore();
    const { addProperty } = useCanvasCommands();
    const pendingPredicates = usePendingEntities('predicate');
    const [request, setRequest] = useState<PendingPredicate | null>(null);

    const applyPath = useCallback(
        (path: EntityRef, key: string | null) => {
            if (key) {
                dispatch({ type: 'property/update', templateId, key, patch: { path } });
            } else {
                addProperty(templateId, { path });
            }
        },
        [dispatch, addProperty, templateId],
    );

    const requestCreate = useCallback(
        (label: string, key: string | null = null) => {
            const known = findPendingByLabel(pendingPredicates, label);
            if (known) {
                applyPath(known, key);
            } else {
                setRequest({ label, key });
            }
        },
        [pendingPredicates, applyPath],
    );

    const modal = request && (
        <ConfirmCreatePropertyModal
            isOpen
            defer
            label={request.label}
            toggle={() => setRequest(null)}
            onCreate={(values) => {
                applyPath(createPendingRef('predicate', values), request.key);
                setRequest(null);
            }}
        />
    );

    return { requestCreate, modal };
};

export default usePredicateCreation;
