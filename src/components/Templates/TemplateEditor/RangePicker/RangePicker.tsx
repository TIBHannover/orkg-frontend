import { FC, useMemo } from 'react';
import { ActionMeta, SingleValue } from 'react-select';

import Autocomplete from '@/components/Autocomplete/Autocomplete';
import { OptionType } from '@/components/Autocomplete/types';
import EntityActions from '@/components/Templates/TemplateEditor/EntityActions/EntityActions';
import { toEntityOption } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { RANGE_DEFAULT_OPTIONS, rangeToRef, toRange } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { PropertyRange } from '@/components/Templates/TemplateEditor/helpers/types';
import usePendingClasses from '@/components/Templates/TemplateEditor/hooks/usePendingClasses';
import { ENTITIES } from '@/constants/graphSettings';

type RangePickerProps = {
    value: PropertyRange;
    onChange: (range: PropertyRange) => void;
    isDisabled?: boolean;
    inputId?: string;
    /** Show the copy-id / open-page buttons next to the field. */
    showActions?: boolean;
    autoFocus?: boolean;
    /** Render the react-select menu in a portal (needed inside the transformed canvas viewport). */
    menuPortalTarget?: HTMLElement | null;
    /** Called when the user asks for a new class, before its confirmation dialog opens: a popover hosting the picker closes itself. */
    onCreateStart?: () => void;
};

/** Picks the range of a property shape: a literal datatype, an existing class, or a class created or imported on Save. */
const RangePicker: FC<RangePickerProps> = ({
    value,
    onChange,
    isDisabled = false,
    inputId,
    showActions = true,
    autoFocus = false,
    menuPortalTarget,
    onCreateStart,
}) => {
    const ref = rangeToRef(value);
    const hasActions = showActions && !!ref?.id && !isTemporaryId(ref.id);
    const { options: pendingOptions, fromOption, fromExternal, requestClass } = usePendingClasses();
    const defaultOptions = useMemo(() => [...RANGE_DEFAULT_OPTIONS, ...pendingOptions], [pendingOptions]);

    const handleChange = async (selected: SingleValue<OptionType>, action: ActionMeta<OptionType>) => {
        if (selected && action.action === 'create-option') {
            onCreateStart?.();
            const newClass = await requestClass(selected.label);
            if (newClass) {
                onChange({ kind: 'class', class: newClass });
            }
            return;
        }
        // a class of an external ontology is not imported here: it stays pending and Save imports it
        const pendingClass = selected?.external ? fromExternal(selected) : fromOption(selected);
        if (selected?.external && !pendingClass) {
            return;
        }
        onChange(pendingClass ? { kind: 'class', class: pendingClass } : toRange(selected));
    };

    return (
        <div className="flex items-stretch min-w-0">
            <div className="min-w-0 flex-1">
                <Autocomplete
                    entityType={ENTITIES.CLASS}
                    placeholder={isDisabled ? 'No class' : 'Select or type to enter a class'}
                    onChange={handleChange}
                    value={ref ? toEntityOption(ref) : null}
                    openMenuOnFocus
                    allowCreate
                    isDisabled={isDisabled}
                    isClearable
                    defaultOptions={defaultOptions}
                    additionalOptions={pendingOptions}
                    size="sm"
                    enableExternalSources
                    deferExternalImport
                    inputId={inputId}
                    autoFocus={autoFocus}
                    menuPortalTarget={menuPortalTarget}
                    groupPosition={hasActions ? 'start' : undefined}
                />
            </div>
            {hasActions && <EntityActions entity={ref!} size="sm" ariaLabel="Range actions" />}
        </div>
    );
};

export default RangePicker;
