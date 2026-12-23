import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { FC, useState } from 'react';

import SmartPropertySuggestions from '@/components/SmartSuggestions/SmartPropertySuggestions';
import { toEntityRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import useCanvasCommands from '@/components/Templates/TemplateEditor/hooks/useCanvasCommands';
import useOverlayPortalTarget from '@/components/Templates/TemplateEditor/hooks/useOverlayPortalTarget';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import PredicatePicker from '@/components/Templates/TemplateEditor/PredicatePicker/PredicatePicker';
import { ENTITIES } from '@/constants/graphSettings';

type AddPropertyRowProps = {
    templateId: string;
    onCreatePredicateRequest: (label: string) => void;
};

const AddPropertyRow: FC<AddPropertyRowProps> = ({ templateId, onCreatePredicateRequest }) => {
    const { draft } = useTemplateDraft(templateId);
    const { addProperty } = useCanvasCommands();
    const [isOpen, setIsOpen] = useState(false);
    const { ref: portalRef, portalTarget } = useOverlayPortalTarget();

    const add = (path: { id: string; label: string }) => {
        addProperty(templateId, { path: { ...toEntityRef(path), _class: ENTITIES.PREDICATE } });
        setIsOpen(false);
    };

    return (
        <div ref={portalRef} className="nodrag nopan nowheel border-t border-dashed border-border px-2 py-1.5" data-tour="add-property">
            {isOpen ? (
                <PredicatePicker
                    value={null}
                    onChange={add}
                    onCreateRequest={(label) => {
                        onCreatePredicateRequest(label);
                        setIsOpen(false);
                    }}
                    onCancel={() => setIsOpen(false)}
                    autoFocus
                    menuPortalTarget={portalTarget}
                />
            ) : (
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        className="flex grow items-center gap-2 rounded px-1 py-0.5 text-left text-xs text-muted hover:bg-surface-secondary hover:text-foreground"
                        onClick={() => setIsOpen(true)}
                    >
                        <FontAwesomeIcon icon={faPlus} /> Add property
                    </button>
                    <SmartPropertySuggestions
                        properties={(draft?.properties ?? []).map((property) => property.path?.label ?? '').filter(Boolean)}
                        handleCreate={({ id, label }) => add({ id, label })}
                        // a suggestion that is not a property yet stays pending until Save, like one typed into the picker
                        onCreateRequest={onCreatePredicateRequest}
                        className="!h-6 !min-w-0 !px-1.5 text-xs"
                    />
                </div>
            )}
        </div>
    );
};

export default AddPropertyRow;
