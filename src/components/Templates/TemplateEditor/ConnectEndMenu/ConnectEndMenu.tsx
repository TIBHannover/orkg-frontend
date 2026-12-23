import { faLink, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ListBox } from '@heroui/react';
import type { XYPosition } from '@xyflow/react';
import { FC } from 'react';

import CanvasMenu from '@/components/Templates/TemplateEditor/CanvasMenu/CanvasMenu';
import { linkedClass, rangeToRef } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import { useCanvasDialogs } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';

export type ConnectEndMenuState = {
    templateId: string;
    propertyKey: string;
    /** Position inside the canvas container (px). */
    x: number;
    y: number;
    /** The same point in flow coordinates, where a new template is placed. */
    flowPosition: XYPosition;
};

type ConnectEndMenuProps = {
    state: ConnectEndMenuState;
    onClose: () => void;
};

/** Shown when a wire is dropped on empty canvas: create or link the template the property should point at. */
const ConnectEndMenu: FC<ConnectEndMenuProps> = ({ state, onClose }) => {
    const { templates } = useTemplateEditor();
    const { openNewTemplateDialog, openExistingTemplateDialog } = useCanvasDialogs();
    const property = templates[state.templateId]?.properties.find((candidate) => candidate.key === state.propertyKey);

    if (!property) {
        return null;
    }

    // the class the property already points at, when it is not just "any resource": the dialogs start from it
    const classHint = linkedClass(property.range);

    const linkFrom = { templateId: state.templateId, key: state.propertyKey };

    const onAction = (key: React.Key) => {
        if (String(key) === 'new') {
            openNewTemplateDialog({ linkFrom, position: state.flowPosition, classHint });
        } else {
            openExistingTemplateDialog({ linkFrom, position: state.flowPosition, classHint });
        }
        onClose();
    };

    const currentRange = rangeToRef(property.range);

    return (
        <CanvasMenu
            x={state.x - 8}
            y={state.y - 8}
            heading={`${property.path?.label ?? 'Property'} ${currentRange ? `→ ${currentRange.label}` : ''}`}
            onClose={onClose}
            className="w-[280px]"
        >
            <ListBox aria-label="Connect property" onAction={onAction} autoFocus>
                <ListBox.Section>
                    <ListBox.Item id="new" textValue="Create a new template">
                        <FontAwesomeIcon icon={faPlus} className="mr-2 text-muted" />
                        {classHint ? `Create a template for ${classHint.label}` : 'Create a new template…'}
                    </ListBox.Item>
                    <ListBox.Item id="existing" textValue="Link an existing template">
                        <FontAwesomeIcon icon={faLink} className="mr-2 text-muted" />
                        Link an existing template…
                    </ListBox.Item>
                </ListBox.Section>
            </ListBox>
        </CanvasMenu>
    );
};

export default ConnectEndMenu;
