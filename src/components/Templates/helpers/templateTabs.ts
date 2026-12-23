import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

export const OVERVIEW_TAB = 'description';
export const DIAGRAM_TAB = 'diagram';
export const INSTANCES_TAB = 'instances';

/** The tab a URL segment opens: the former Description, Properties and Format tabs, like any unknown key, show the Overview. */
export const resolveTemplateTab = (tab: string | undefined) => (tab === INSTANCES_TAB || tab === DIAGRAM_TAB ? tab : OVERVIEW_TAB);

/** The full-page editor of a stored template. The editor page forces edit mode, so no `?isEditMode` is needed. */
export const templateEditorHref = (id: string) => reverse(ROUTES.TEMPLATE_EDIT, { id });

/** A new template seeded from the structure of `resourceId` (a resource or a comparison). */
export const extractTemplateHref = (resourceId: string) =>
    `${reverse(ROUTES.TEMPLATE_NEW)}?${new URLSearchParams({ extractFrom: resourceId }).toString()}`;
