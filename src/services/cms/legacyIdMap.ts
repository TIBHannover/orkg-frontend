import { LegacyIdCollection } from '@/services/cms/types';

// Strapi 5 replaced the numeric entry ids of Strapi 4 with documentIds generated during the migration.
// Paste legacy-id-map.csv (CMS migration runbook, step 2.5) below the header line so links with old numbers keep resolving.
const LEGACY_ID_MAP_CSV = `collection,legacy_id,document_id
`;

const toKey = (collection: string, legacyId: string) => `${collection}/${legacyId}`;

const parseLegacyIdMap = (csv: string) => {
    const documentIdByLegacyId = new Map<string, string>();
    for (const line of csv.split('\n').slice(1)) {
        const [collection, legacyId, documentId] = line.split(',').map((cell) => cell.trim());
        if (collection && legacyId && documentId) {
            documentIdByLegacyId.set(toKey(collection, legacyId), documentId);
        }
    }
    return documentIdByLegacyId;
};

const documentIdByLegacyId = parseLegacyIdMap(LEGACY_ID_MAP_CSV);

export const getMappedDocumentId = (collection: LegacyIdCollection, legacyId: string) => documentIdByLegacyId.get(toKey(collection, legacyId));
