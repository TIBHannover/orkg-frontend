import { resourcesUrl } from '@/services/backend/resources';
import { statementsUrl } from '@/services/backend/statements';
import { thingsUrl } from '@/services/backend/things';

/** Caches a save on the new-template page makes stale: entities, their classes, and the statements that show them. `useSaveTemplates` drops the template lookups itself. */
const STALE_URLS = [thingsUrl, resourcesUrl, statementsUrl];

/** Kept on purpose: the analysis the open extract page is still showing. */
const KEPT_FETCHERS = ['loadExtractionSource'];

/** Whether a SWR key (`[params, serviceUrl, 'fetcherName']`) holds data a saved template may have changed. */
export const isStaleAfterSave = (key: unknown): boolean => Array.isArray(key) && STALE_URLS.includes(key[1]) && !KEPT_FETCHERS.includes(key[2]);
