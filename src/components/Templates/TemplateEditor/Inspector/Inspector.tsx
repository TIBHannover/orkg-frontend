import { Alert } from '@heroui/react';
import { FC, useRef } from 'react';

import { settleSelection } from '@/components/Templates/TemplateEditor/helpers/selectionNavigation';
import useInspectorWidth from '@/components/Templates/TemplateEditor/hooks/useInspectorWidth';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import CanvasSummary from '@/components/Templates/TemplateEditor/Inspector/CanvasSummary/CanvasSummary';
import InspectorHeader from '@/components/Templates/TemplateEditor/Inspector/InspectorHeader/InspectorHeader';
import InspectorResizeHandle from '@/components/Templates/TemplateEditor/Inspector/InspectorResizeHandle/InspectorResizeHandle';
import PropertyInspectorForm from '@/components/Templates/TemplateEditor/Inspector/PropertyInspectorForm/PropertyInspectorForm';
import TemplateInspectorForm from '@/components/Templates/TemplateEditor/Inspector/TemplateInspectorForm/TemplateInspectorForm';

type InspectorProps = {
    onClose: () => void;
};

/**
 * Right-hand panel: the outline of the canvas, or the full form for whatever is selected on it.
 * On a narrow screen it lies over the canvas instead of taking its width.
 */
const Inspector: FC<InspectorProps> = ({ onClose }) => {
    const { selection, templates, state } = useTemplateEditor();
    const { width, setWidth, resetWidth } = useInspectorWidth();
    const panelRef = useRef<HTMLElement>(null);

    // a refetched template may have lost the selected property: the panel falls back the way the store does on undo
    const shown = settleSelection(templates, selection);
    const templateId = shown && (shown.kind === 'template' ? shown.id : shown.templateId);
    const propertyKey = shown?.kind === 'property' ? shown.key : null;
    const saveError = templateId ? state.ui.saveErrors[templateId] : undefined;

    let content = <CanvasSummary />;
    if (templateId && propertyKey) {
        content = <PropertyInspectorForm templateId={templateId} propertyKey={propertyKey} />;
    } else if (templateId) {
        content = <TemplateInspectorForm templateId={templateId} />;
    }

    return (
        <aside
            ref={panelRef}
            style={{ width }}
            className="relative flex max-w-full shrink-0 flex-col border-l border-secondary bg-surface shadow-[-8px_0_16px_-12px_rgb(0_0_0/0.35)] max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-10 max-lg:shadow-lg"
            aria-label="Inspector"
            data-tour="inspector"
        >
            <InspectorResizeHandle panelRef={panelRef} width={width} onResize={setWidth} onReset={resetWidth} />
            <InspectorHeader templateId={templateId} propertyKey={propertyKey} onClose={onClose} />
            {/* keyed by what is shown, so the form starts fresh and scrolled to its top */}
            <div key={`${templateId}:${propertyKey}`} className="min-h-0 grow overflow-y-auto sm:text-sm [&_.react-select\_\_control]:min-h-9!">
                {saveError && (
                    <Alert status="danger" className="m-3 w-auto">
                        <Alert.Indicator />
                        <Alert.Content className="min-w-0 wrap-anywhere">
                            <Alert.Title>Could not save</Alert.Title>
                            <Alert.Description>{saveError}</Alert.Description>
                        </Alert.Content>
                    </Alert>
                )}
                {content}
            </div>
        </aside>
    );
};

export default Inspector;
