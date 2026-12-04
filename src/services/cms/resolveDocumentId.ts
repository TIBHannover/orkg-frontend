import { getDocumentIdByNumericId } from '@/services/cms';
import { getMappedDocumentId } from '@/services/cms/legacyIdMap';
import { LegacyIdCollection } from '@/services/cms/types';

const LEGACY_ID_PATTERN = /^\d+$/;
const DOCUMENT_ID_PATTERN = /^[a-z0-9]+$/i;

const resolveDocumentId = async (collection: LegacyIdCollection, id: string): Promise<string | null> => {
    if (!LEGACY_ID_PATTERN.test(id)) {
        return DOCUMENT_ID_PATTERN.test(id) ? id : null;
    }
    return getMappedDocumentId(collection, id) ?? getDocumentIdByNumericId(collection, id);
};

export default resolveDocumentId;
