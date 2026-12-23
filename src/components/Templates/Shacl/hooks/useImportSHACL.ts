import { toast } from '@heroui/react';
import { useCallback, useState } from 'react';
import { useSWRConfig } from 'swr';

import useAuthentication from '@/components/hooks/useAuthentication';
import useMembership from '@/components/hooks/useMembership';
import { importDrafts } from '@/components/Templates/Shacl/helpers/importDrafts';
import { type ResolvedShape, resolveShapes, shapeStatus } from '@/components/Templates/Shacl/helpers/resolveShapes';
import shaclLookups from '@/components/Templates/Shacl/helpers/shaclLookups';
import { refreshTemplateLists, type SaveOutcome } from '@/components/Templates/TemplateEditor/helpers/persistDrafts';
import { getBackendErrorMessage } from '@/services/backend/problemDetails';

type ShaclImport = {
    fileName: string;
    shapes: ResolvedShape[];
    /** Draft id → the template the shape became. */
    imported: Record<string, SaveOutcome>;
    /** Draft id → why the last attempt did not store the shape. */
    errors: Record<string, string>;
};

/** The shapes an import still has to store: the new ones, minus those a previous attempt stored. */
export const shapesToImport = ({ shapes, imported }: Pick<ShaclImport, 'shapes' | 'imported'>): ResolvedShape[] =>
    shapes.filter((shape) => shapeStatus(shape) === 'new' && !imported[shape.draft.id]);

/**
 * A SHACL file on its way to templates: `read` parses it and matches it against the ORKG for review,
 * `importShapes` stores the shapes that are new. Shapes that fail stay in the list with their
 * error, and a second `importShapes` only sends those.
 */
const useImportSHACL = () => {
    const { isCurationAllowed } = useAuthentication();
    const { observatoryId, organizationId } = useMembership();
    const { mutate } = useSWRConfig();
    const [data, setData] = useState<ShaclImport | null>(null);
    const [readError, setReadError] = useState<string | null>(null);
    const [isReading, setIsReading] = useState(false);
    const [isImporting, setIsImporting] = useState(false);

    /** One file at a time: the page takes no other file while one is read. */
    const read = useCallback(
        async (file: File) => {
            setIsReading(true);
            setReadError(null);
            try {
                // n3 is heavy: it is loaded when a file is dropped, not with the page
                const [{ parseShacl }, text] = await Promise.all([import('@/components/Templates/Shacl/helpers/parseShacl'), file.text()]);
                const shapes = await resolveShapes(parseShacl(text), shaclLookups, { isCurationAllowed });
                setData({ fileName: file.name, shapes, imported: {}, errors: {} });
            } catch (error) {
                console.error(error);
                setReadError(await getBackendErrorMessage(error, 'The file could not be read'));
            } finally {
                setIsReading(false);
            }
        },
        [isCurationAllowed],
    );

    const reset = useCallback(() => setData(null), []);

    const importShapes = useCallback(async () => {
        if (!data || isImporting) {
            return;
        }
        const drafts = shapesToImport(data).map(({ draft }) => ({
            ...draft,
            observatories: observatoryId ? [observatoryId] : [],
            organizations: organizationId ? [organizationId] : [],
        }));
        if (drafts.length === 0) {
            return;
        }
        setIsImporting(true);
        try {
            const run = await importDrafts(drafts);
            const stored = new Map(run.drafts.map((draft) => [draft.id, draft]));
            setData(
                (current) =>
                    current && {
                        ...current,
                        shapes: current.shapes.map((shape) => {
                            const draft = stored.get(shape.draft.id);
                            return draft ? { ...shape, draft } : shape;
                        }),
                        imported: { ...current.imported, ...run.imported },
                        errors: run.errors,
                    },
            );
            run.warnings.forEach((warning) => toast.warning(warning));
            const importedCount = Object.keys(run.imported).length;
            const failedCount = Object.keys(run.errors).length;
            if (importedCount > 0) {
                refreshTemplateLists(mutate);
            }
            if (failedCount > 0) {
                toast.danger(
                    importedCount > 0
                        ? `Imported ${importedCount}, but ${failedCount} could not be imported`
                        : `${failedCount === 1 ? 'The template' : `${failedCount} templates`} could not be imported`,
                );
            } else {
                toast.success(importedCount === 1 ? 'Template imported' : `${importedCount} templates imported`);
            }
        } catch (error) {
            console.error(error);
            toast.danger('The templates could not be imported');
        } finally {
            setIsImporting(false);
        }
    }, [data, isImporting, mutate, observatoryId, organizationId]);

    return { data, readError, isReading, isImporting, read, reset, importShapes };
};

export default useImportSHACL;
