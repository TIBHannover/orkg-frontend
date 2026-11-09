import { useDataBrowserState } from '@/components/DataBrowser/context/DataBrowserContext';
import useEntity from '@/components/DataBrowser/hooks/useEntity';
import useHistory from '@/components/DataBrowser/hooks/useHistory';
import useAuthentication from '@/components/hooks/useAuthentication';
import useStatementCount from '@/components/hooks/useStatementCount';
import getContentTypeEditRestriction from '@/helpers/contentTypeEditing';

const useCanEdit = () => {
    const { config } = useDataBrowserState();
    const { entity } = useEntity();
    const { history } = useHistory();
    const { user } = useAuthentication();

    // only resources ever carried the deprecated `shared` property; only signed-in users can edit at all,
    // so the statement-count request is skipped entirely for anonymous visitors
    const isResource = entity?._class === 'resource';
    const { count, isLoading, error } = useStatementCount({ objectId: isResource ? entity.id : undefined }, { isEnabled: !!user });

    let canEdit = true;

    const isRootLevelBlocked = history.length <= 1 && !config.canEditSharedRootLevel;
    if (isResource && user && (history.length > 1 || isRootLevelBlocked)) {
        // block while the count is in flight, and on a failed fetch too — the hook no longer
        // retries, so a transient error must fail closed rather than silently allow editing
        if (isLoading || error || (count ?? 0) > 1) {
            canEdit = false;
        }
    }

    const editRestriction = getContentTypeEditRestriction(entity);
    if (editRestriction) {
        canEdit = false;
    }

    return { canEdit, editRestriction };
};

export default useCanEdit;
