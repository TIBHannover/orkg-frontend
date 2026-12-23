import { useRouter } from 'next/navigation';
import pluralize from 'pluralize';

import useEntity from '@/components/DataBrowser/hooks/useEntity';
import useHistory from '@/components/DataBrowser/hooks/useHistory';
import useSnapshotStatement from '@/components/DataBrowser/hooks/useSnapshotStatement';
import useTemplates from '@/components/DataBrowser/hooks/useTemplates';
import useAuthentication from '@/components/hooks/useAuthentication';
import { extractTemplateHref } from '@/components/Templates/helpers/templateTabs';
import { isSystemResource } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import ExtractTemplateTrigger, {
    COMPARISON_EXTRACT_TOOLTIP,
} from '@/components/Templates/TemplatesFromResource/ExtractTemplateTrigger/ExtractTemplateTrigger';
import { isComparisonClass } from '@/components/Templates/TemplatesFromResource/helpers/comparisonToExtractionInput';
import { findUncoveredPredicates, PredicateGroup } from '@/components/Templates/TemplatesFromResource/helpers/extractTemplateProposals';
import { ENTITIES } from '@/constants/graphSettings';

const LOADING_REASON = 'Statements and templates are still loading';
const NO_STATEMENTS_REASON = 'This resource has no statements';
const SYSTEM_RESOURCE_REASON = 'System resources cannot be used to extract a template';
const COVERED_REASON = 'These statements are already described by a template';

const uncoveredTooltip = (groups: PredicateGroup[]) => {
    const summary = `${pluralize('property', groups.length, true)} not described by a template yet`;
    const labels = groups.map((group) => group.path.label).filter((label) => label.length > 0);
    if (labels.length === 0 || labels.length > 6) {
        return summary;
    }
    return `${summary}: ${labels.join(', ')}`;
};

/**
 * Opens the extract page for the resource currently shown in the data browser.
 * Uses the statements and class templates already loaded for viewing; it does not fetch the subgraph.
 */
const ExtractTemplateButton = () => {
    const { user } = useAuthentication();
    const { isUsingSnapshot } = useSnapshotStatement();
    const { currentId } = useHistory();
    const { entity, statements, isLoadingStatements, isLoadingEntity } = useEntity();
    const { templates, isLoading: isLoadingTemplates } = useTemplates();
    const router = useRouter();

    if (!user || isUsingSnapshot || entity?._class !== ENTITIES.RESOURCE) {
        return null;
    }

    // a comparison's own statements are its metadata; the table is what the extract page reads
    const isComparisonResource = 'classes' in entity && isComparisonClass(entity.classes);

    const isLoading = isLoadingEntity || isLoadingStatements || isLoadingTemplates || statements === undefined;
    const isSystem = isSystemResource(currentId);
    const uncovered =
        !isComparisonResource && !isLoading && statements.length > 0 && !isSystem
            ? findUncoveredPredicates({ statements, templates, isRoot: true }).uncovered
            : [];

    let reason: string | null = null;
    if (!isComparisonResource) {
        if (isLoading) {
            reason = LOADING_REASON;
        } else if (statements.length === 0) {
            reason = NO_STATEMENTS_REASON;
        } else if (isSystem) {
            reason = SYSTEM_RESOURCE_REASON;
        } else if (uncovered.length === 0) {
            reason = COVERED_REASON;
        }
    }

    const tooltip = isComparisonResource ? COMPARISON_EXTRACT_TOOLTIP : (reason ?? uncoveredTooltip(uncovered));

    return (
        <ExtractTemplateTrigger
            tooltip={tooltip}
            isDisabled={reason !== null}
            onPress={() => router.push(extractTemplateHref(currentId))}
            size="sm"
            className="shrink-0 whitespace-nowrap"
        />
    );
};

export default ExtractTemplateButton;
