'use client';

import TemplatePage from '@/app/templates/[id]/[[...activeTab]]/TemplatePage/TemplatePage';
import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import useParams from '@/components/useParams/useParams';

const Template = () => {
    const { id } = useParams();

    // keyed by the template id so opening another template starts from a fresh draft;
    // nested templates are resolved by the Diagram tab's own resolver, only while it is open
    return (
        <TemplateEditorProvider key={id} rootId={id} graphResolution="manual">
            <TemplatePage id={id} />
        </TemplateEditorProvider>
    );
};

export default Template;
