import { useCallback, useMemo } from 'react';

import type { OptionType } from '@/components/Autocomplete/types';
import ConfirmClass from '@/components/ConfirmationModal/ConfirmationModal';
import {
    createPendingRef,
    findPendingByLabel,
    pendingClassFromExternal,
    type PendingRef,
    toEntityOption,
} from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import usePendingEntities from '@/components/Templates/TemplateEditor/hooks/usePendingEntities';
import { ENTITIES } from '@/constants/graphSettings';

/**
 * The class pickers' side of pending classes: the ones already in the drafts as options, and asking
 * for a new one, which only collects the values of the confirmation dialog (created on Save).
 */
const usePendingClasses = () => {
    const pendingClasses = usePendingEntities('class');
    const options = useMemo(() => pendingClasses.map(toEntityOption), [pendingClasses]);

    /** The pending class an option stands for, if it is one. */
    const fromOption = useCallback(
        (option: Pick<OptionType, 'id'> | null | undefined): PendingRef | undefined => pendingClasses.find((entity) => entity.id === option?.id),
        [pendingClasses],
    );

    /** A pending class for the typed label: the one already in the drafts, or a new one once confirmed; null when cancelled. */
    const requestClass = useCallback(
        async (label: string): Promise<PendingRef | null> => {
            const known = findPendingByLabel(pendingClasses, label);
            if (known) {
                return known;
            }
            const values = await ConfirmClass({ label, defer: true, parentClassOptions: options });
            if (!values) {
                return null;
            }
            const reused = findPendingByLabel(pendingClasses, values.label);
            if (reused) {
                return reused;
            }
            const parentClass: EntityRef | null = values.parentClass
                ? (fromOption(values.parentClass) ?? { ...values.parentClass, _class: ENTITIES.CLASS })
                : null;
            return createPendingRef('class', { ...values, parentClass });
        },
        [pendingClasses, options, fromOption],
    );

    /** The pending class for an option of an external ontology (imported on Save); null when it cannot be imported. */
    const fromExternal = useCallback(
        (option: Pick<OptionType, 'label' | 'uri' | 'ontology'>): PendingRef | null => pendingClassFromExternal(pendingClasses, option),
        [pendingClasses],
    );

    return { options, fromOption, fromExternal, requestClass };
};

export default usePendingClasses;
