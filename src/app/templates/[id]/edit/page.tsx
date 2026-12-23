'use client';

import ExistingTemplateEditor from '@/app/templates/[id]/edit/ExistingTemplateEditor';
import TemplateEditorPage from '@/components/Templates/TemplateEditor/TemplateEditorPage/TemplateEditorPage';
import TemplateEditorProvider from '@/components/Templates/TemplateEditor/TemplateEditorProvider/TemplateEditorProvider';
import useParams from '@/components/useParams/useParams';

const EditTemplate = () => {
    const { id } = useParams();

    return (
        <TemplateEditorPage>
            {/* keyed by the template id so opening another template starts from a fresh draft */}
            <TemplateEditorProvider key={id} rootId={id}>
                <ExistingTemplateEditor id={id} />
            </TemplateEditorProvider>
        </TemplateEditorPage>
    );
};

export default EditTemplate;
