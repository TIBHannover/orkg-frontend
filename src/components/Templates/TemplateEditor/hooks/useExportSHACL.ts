import { toast } from '@heroui/react';
import { useCallback, useState } from 'react';

import { SHACL_FILE } from '@/components/Templates/Shacl/helpers/vocabulary';
import { loadTemplateClosure } from '@/components/Templates/TemplateEditor/helpers/templateClosure';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import { downloadTextFile } from '@/utilsTyped';

/** Exports the opened template together with every template its class ranges lead to, on the canvas or not, as SHACL. */
const useExportSHACL = () => {
    const [isConvertingToSHACL, setIsConvertingToSHACL] = useState(false);
    const store = useEditorStore();

    const exportSHACL = useCallback(async () => {
        setIsConvertingToSHACL(true);
        const { templates, rootId } = store.getSnapshot().state;
        try {
            const [{ convertTemplatesToShacl, serializeShacl }, drafts] = await Promise.all([
                // n3 is heavy: it is loaded when someone exports, not with the editor
                import('@/components/Templates/Shacl/helpers/shaclExport'),
                // the template page only resolves nested templates while its Diagram tab is open, and a canvas can have some collapsed
                loadTemplateClosure(Object.values(templates)),
            ]);
            const content = await serializeShacl(convertTemplatesToShacl(drafts));
            downloadTextFile(content, `template-${rootId}.${SHACL_FILE.extension}`, SHACL_FILE.mimeType);
        } catch (error) {
            console.error(error);
            toast.danger('Could not export the template as SHACL');
        } finally {
            setIsConvertingToSHACL(false);
        }
    }, [store]);

    return { exportSHACL, isConvertingToSHACL };
};

export default useExportSHACL;
