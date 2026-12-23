'use client';

import { useComparisonState } from '@/app/comparisons/[comparisonId]/ComparisonWithContext/ComparisonContextProvider/ComparisonContextProvider';
import useComparison from '@/components/Comparison/hooks/useComparison';
import useAuthentication from '@/components/hooks/useAuthentication';
import { extractTemplateHref } from '@/components/Templates/helpers/templateTabs';
import { countValuesPerColumn } from '@/components/Templates/TemplatesFromResource/helpers/comparisonToExtractionInput';

const LOADING_REASON = 'The comparison contents are still loading';
const NO_SOURCES_REASON = 'This comparison has no sources';
const NO_PATHS_REASON = 'No properties are selected';
const NO_VALUES_REASON = 'None of the selected properties has a value';

/** Shown in the select-properties modal until the changed selection is saved. */
export const UNSAVED_SELECTION_REASON = "Press Select first: the template is built from the comparison's selected properties";

/**
 * Where "Extract template" sends the user, and why it is disabled.
 * Hidden for guests and for a comparison embedded in another page.
 */
const useComparisonExtractTemplate = () => {
    const { user } = useAuthentication();
    const { isEmbedded } = useComparisonState();
    const { comparison, comparisonContents, isLoadingComparisonContents } = useComparison();

    const isVisible = !!user && !isEmbedded;
    const href = comparison ? extractTemplateHref(comparison.id) : '';

    let reason: string | null = null;
    if (isVisible) {
        const hasValues = comparisonContents ? countValuesPerColumn(comparisonContents).some((count) => count > 0) : false;
        if (!comparison || !comparisonContents || isLoadingComparisonContents) {
            reason = LOADING_REASON;
        } else if (comparison.sources.length === 0) {
            reason = NO_SOURCES_REASON;
        } else if (comparisonContents.selectedPaths.length === 0) {
            reason = NO_PATHS_REASON;
        } else if (!hasValues) {
            reason = NO_VALUES_REASON;
        }
    }

    return { isVisible, reason, href };
};

export default useComparisonExtractTemplate;
