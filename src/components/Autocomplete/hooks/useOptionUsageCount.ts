import { OptionType } from '@/components/Autocomplete/types';
import useCountInstances from '@/components/Class/hooks/useCountInstances';
import useStatementCount from '@/components/hooks/useStatementCount';
import { ENTITIES } from '@/constants/graphSettings';

export type OptionUsageCountKind = 'referred' | 'used' | 'instances';

/** No-network check so the caller can skip the count UI, and its request, for options that will never have one. */
export const isUsageCountEligible = (data: OptionType) =>
    !data.external &&
    !data.__isNew__ &&
    !data.hideLink &&
    (data._class === ENTITIES.RESOURCE || data._class === ENTITIES.PREDICATE || data._class === ENTITIES.CLASS);

/**
 * A resource is counted where it is the object, a predicate where it is the predicate,
 * and a class by its instances — the only count a class id has.
 */
const useOptionUsageCount = (data: OptionType) => {
    const isCountable = isUsageCountEligible(data);
    const isResource = isCountable && data._class === ENTITIES.RESOURCE;
    const isPredicate = isCountable && data._class === ENTITIES.PREDICATE;
    const isClass = isCountable && data._class === ENTITIES.CLASS;

    // All three hooks run every render; a null id means that hook fetches nothing.
    const resource = useStatementCount({ objectId: isResource ? data.id : undefined });
    const predicate = useStatementCount({ predicateId: isPredicate ? data.id : undefined });
    const klass = useCountInstances(isClass ? data.id : undefined);

    if (isResource) {
        return { kind: 'referred' as const, count: resource.count, isLoading: resource.isLoading };
    }
    if (isPredicate) {
        return { kind: 'used' as const, count: predicate.count, isLoading: predicate.isLoading };
    }
    if (isClass) {
        return { kind: 'instances' as const, count: klass.countInstances, isLoading: klass.isLoading };
    }
    return { kind: undefined, count: undefined, isLoading: false };
};

export default useOptionUsageCount;
