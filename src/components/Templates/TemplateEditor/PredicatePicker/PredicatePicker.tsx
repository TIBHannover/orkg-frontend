import { FC, useMemo } from 'react';
import { ActionMeta, SingleValue } from 'react-select';

import Autocomplete from '@/components/Autocomplete/Autocomplete';
import { OptionType } from '@/components/Autocomplete/types';
import { findPendingByLabel, toEntityOption } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { toEntityRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import usePendingEntities from '@/components/Templates/TemplateEditor/hooks/usePendingEntities';
import defaultProperties from '@/constants/defaultProperties';
import { ENTITIES } from '@/constants/graphSettings';

type PredicatePickerProps = {
    value: EntityRef | null;
    onChange: (predicate: EntityRef) => void;
    /** Called with the typed label when the user wants a predicate that does not exist yet (and no pending one has that label). */
    onCreateRequest: (label: string) => void;
    onCancel?: () => void;
    isDisabled?: boolean;
    autoFocus?: boolean;
    inputId?: string;
    menuPortalTarget?: HTMLElement | null;
};

/** Picks the predicate (`sh:path`) of a property shape; the predicates still to be created on Save are offered as well. */
const PredicatePicker: FC<PredicatePickerProps> = ({
    value,
    onChange,
    onCreateRequest,
    onCancel,
    isDisabled = false,
    autoFocus = false,
    inputId,
    menuPortalTarget,
}) => {
    const pendingPredicates = usePendingEntities('predicate');
    const pendingOptions = useMemo(() => pendingPredicates.map(toEntityOption), [pendingPredicates]);
    const defaultOptions = useMemo(() => [...pendingOptions, ...defaultProperties], [pendingOptions]);

    return (
        <Autocomplete
            entityType={ENTITIES.PREDICATE}
            size="sm"
            placeholder="Select or type to enter a property"
            value={value ? toEntityOption(value) : null}
            onChange={(selected: SingleValue<OptionType>, { action }: ActionMeta<OptionType>) => {
                if (action === 'select-option' && selected) {
                    onChange(
                        pendingPredicates.find((entity) => entity.id === selected.id) ?? { ...toEntityRef(selected), _class: ENTITIES.PREDICATE },
                    );
                } else if (action === 'create-option' && selected) {
                    const known = findPendingByLabel(pendingPredicates, selected.label);
                    if (known) {
                        onChange(known);
                    } else {
                        onCreateRequest(selected.label);
                    }
                }
            }}
            onKeyDown={(event: React.KeyboardEvent) => {
                if (event.key === 'Escape') {
                    onCancel?.();
                }
            }}
            onBlur={onCancel}
            allowCreate
            autoFocus={autoFocus}
            openMenuOnFocus
            isDisabled={isDisabled}
            defaultOptions={defaultOptions}
            additionalOptions={pendingOptions}
            inputId={inputId}
            menuPortalTarget={menuPortalTarget}
        />
    );
};

export default PredicatePicker;
