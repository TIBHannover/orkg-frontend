import { faListUl, faLock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip, Skeleton } from '@heroui/react';
import pluralize from 'pluralize';
import { FC } from 'react';

import useCountInstances from '@/components/Class/hooks/useCountInstances';
import EntityKindBadge from '@/components/Templates/TemplateEditor/EntityKindBadge/EntityKindBadge';
import type { Template } from '@/services/backend/types';

type TemplateResultItemProps = {
    template: Template;
    /** The template describes the class the property already points at. */
    isClassMatch?: boolean;
    /** Already on the canvas: shown, so a search for it is answered, but not offered again. */
    isOnCanvas?: boolean;
};

/** One template of the "existing template" dialog: what it describes, how large it is and how much it is used. */
const TemplateResultItem: FC<TemplateResultItemProps> = ({ template, isClassMatch = false, isOnCanvas = false }) => {
    const classLabel = template.targetClass?.label;
    const { countInstances, isLoading: isLoadingCount, error: countError } = useCountInstances(template.targetClass?.id);
    const properties = template.properties ?? [];
    const propertyNames = properties.map((property) => property.path?.label ?? property.label).filter(Boolean);

    return (
        <div className="flex w-full min-w-0 items-center gap-4 py-1">
            <div className="flex min-w-0 grow flex-col gap-0.5">
                <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground" title={template.label}>
                        {template.label}
                    </span>
                    {isClassMatch && (
                        <Chip size="sm" variant="soft" color="accent" className="shrink-0">
                            Class match
                        </Chip>
                    )}
                    {isOnCanvas && (
                        <Chip size="sm" variant="soft" className="shrink-0">
                            On the canvas
                        </Chip>
                    )}
                </div>
                {template.description && <p className="m-0 line-clamp-1 text-xs text-muted">{template.description}</p>}
                <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-secondary-darker">
                    {classLabel && (
                        <span className="flex min-w-0 items-center gap-1" title={`Describes the class ${classLabel}`}>
                            <EntityKindBadge kind="C" />
                            <span className="truncate">{classLabel}</span>
                        </span>
                    )}
                    <span className="shrink-0" title={propertyNames.join(', ') || undefined}>
                        <FontAwesomeIcon icon={faListUl} className="text-muted" /> {pluralize('property', properties.length, true)}
                    </span>
                    {template.isClosed && (
                        <span className="shrink-0" title="Strict: no properties beyond the ones the template defines">
                            <FontAwesomeIcon icon={faLock} className="text-muted" /> Strict
                        </span>
                    )}
                </div>
            </div>
            {!countError && (
                <div
                    className="flex w-16 shrink-0 flex-col items-end leading-tight"
                    title={
                        isLoadingCount
                            ? undefined
                            : `${countInstances.toLocaleString('en-US')} ${pluralize('resource', countInstances)} of the class ${classLabel ?? ''}, subclasses included`
                    }
                >
                    {isLoadingCount ? (
                        <Skeleton className="h-4 w-9 rounded" />
                    ) : (
                        <span className={`text-sm font-semibold tabular-nums ${countInstances > 0 ? 'text-foreground' : 'text-muted'}`}>
                            {countInstances.toLocaleString('en-US', { notation: 'compact' })}
                        </span>
                    )}
                    <span className="text-[11px] text-muted">{pluralize('instance', isLoadingCount ? 2 : countInstances)}</span>
                </div>
            )}
        </div>
    );
};

export default TemplateResultItem;
