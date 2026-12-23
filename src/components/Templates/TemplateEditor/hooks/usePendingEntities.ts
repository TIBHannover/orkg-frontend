import { useContext, useMemo, useSyncExternalStore } from 'react';

import type { PendingKind, PendingRef } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { TemplateEditorStoreContext } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/context';

const NONE: PendingRef[] = [];
const subscribeToNothing = () => () => {};

/**
 * The pending classes or predicates of the drafts, so a picker offers them again instead of creating
 * a second one with the same label. Outside a TemplateEditorProvider (a picker reused elsewhere) there are none.
 */
const usePendingEntities = (kind: PendingKind): PendingRef[] => {
    const store = useContext(TemplateEditorStoreContext);
    const all = useSyncExternalStore(
        store?.subscribe ?? subscribeToNothing,
        () => store?.getSnapshot().derived.pendingEntities ?? NONE,
        () => store?.getSnapshot().derived.pendingEntities ?? NONE,
    );
    return useMemo(() => all.filter((entity) => entity.pending.kind === kind), [all, kind]);
};

export default usePendingEntities;
