import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { ComponentProps, ReactElement } from 'react';

import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import type { Template } from '@/services/backend/types';
import { render } from '@/testUtils';

type RenderWithEditorOptions = {
    rootId?: string;
    initialTemplates?: Template[];
    graphResolution?: 'eager' | 'manual';
    draftScope?: string;
    nuqsOptions?: Omit<ComponentProps<typeof NuqsTestingAdapter>, 'children'>;
};

/** Renders `ui` inside the app test wrapper and a TemplateEditorProvider. */
const renderWithEditor = (
    ui: ReactElement,
    { rootId = 'R40006', initialTemplates, graphResolution, draftScope, nuqsOptions }: RenderWithEditorOptions = {},
) =>
    render(
        <TemplateEditorProvider rootId={rootId} initialTemplates={initialTemplates} graphResolution={graphResolution} draftScope={draftScope}>
            {ui}
        </TemplateEditorProvider>,
        { nuqsOptions },
    );

export default renderWithEditor;
