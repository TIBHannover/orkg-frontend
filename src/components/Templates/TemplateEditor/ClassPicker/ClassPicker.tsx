import { FC } from 'react';
import { ActionMeta, SingleValue } from 'react-select';

import Autocomplete from '@/components/Autocomplete/Autocomplete';
import { OptionType } from '@/components/Autocomplete/types';
import EntityActions from '@/components/Templates/TemplateEditor/EntityActions/EntityActions';
import { toEntityOption } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { toEntityRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import usePendingClasses from '@/components/Templates/TemplateEditor/hooks/usePendingClasses';
import { ENTITIES } from '@/constants/graphSettings';

type ClassPickerProps = {
    value: EntityRef | null;
    /** Called with the picked class, or null once cleared. A new class is a pending ref: the editor creates it on Save. */
    onChange: (cls: EntityRef | null) => void;
    isClearable?: boolean;
    isDisabled?: boolean;
    inputId?: string;
    placeholder?: string;
    size?: 'sm';
    autoFocus?: boolean;
    onBlur?: () => void;
    /** Render the react-select menu in a portal (needed inside the transformed canvas viewport). */
    menuPortalTarget?: HTMLElement | null;
    /** Show the copy-id / open-page buttons next to the field. */
    showActions?: boolean;
};

/** Picks a class (the target class of a template, the class of a proposal): an existing one, or a new one created on Save. */
const ClassPicker: FC<ClassPickerProps> = ({
    value,
    onChange,
    isClearable = false,
    isDisabled = false,
    inputId,
    placeholder = 'Select or type to enter a class',
    size,
    autoFocus = false,
    onBlur,
    menuPortalTarget,
    showActions = false,
}) => {
    const { options: pendingOptions, fromOption, requestClass } = usePendingClasses();

    const handleChange = async (selected: SingleValue<OptionType>, { action }: ActionMeta<OptionType>) => {
        if (action === 'select-option' && selected) {
            onChange(fromOption(selected) ?? { ...toEntityRef(selected), _class: ENTITIES.CLASS });
        } else if (action === 'create-option' && selected) {
            const newClass = await requestClass(selected.label);
            if (newClass) {
                onChange(newClass);
            }
        } else if (action === 'clear') {
            onChange(null);
        }
    };

    const hasActions = showActions && !!value?.id && !isTemporaryId(value.id);

    return (
        <div className="flex min-w-0 items-stretch">
            <div className="min-w-0 flex-1">
                <Autocomplete
                    entityType={ENTITIES.CLASS}
                    placeholder={placeholder}
                    onChange={handleChange}
                    value={value ? toEntityOption(value) : null}
                    additionalOptions={pendingOptions}
                    openMenuOnFocus
                    allowCreate
                    isClearable={isClearable}
                    isDisabled={isDisabled}
                    size={size}
                    inputId={inputId}
                    autoFocus={autoFocus}
                    onBlur={onBlur}
                    menuPortalTarget={menuPortalTarget}
                    groupPosition={hasActions ? 'start' : undefined}
                />
            </div>
            {hasActions && <EntityActions entity={value!} size={size ?? 'md'} ariaLabel="Target class actions" />}
        </div>
    );
};

export default ClassPicker;
