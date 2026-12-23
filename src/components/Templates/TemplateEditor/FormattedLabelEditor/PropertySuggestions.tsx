import { faCheck, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/react';
import { FC } from 'react';

import type { PropertyPlaceholder } from '@/components/Templates/TemplateEditor/helpers/formattedLabel';

type PropertySuggestionsProps = {
    properties: PropertyPlaceholder[];
    /** Ids of the properties the format already uses. */
    usedIds: ReadonlySet<string>;
    /** What the user typed behind `{`; null while they are not searching. */
    query: string | null;
    /** Key of the property Enter inserts. */
    activeKey: string | null;
    /** Shown instead of the properties while the template has none to offer. */
    emptyMessage: string | null;
    onInsert: (property: PropertyPlaceholder) => void;
};

/** The properties a formatted label can be built from, attached under its field like a toolbar. */
const PropertySuggestions: FC<PropertySuggestionsProps> = ({ properties, usedIds, query, activeKey, emptyMessage, onInsert }) => (
    <div
        role="group"
        aria-label="Properties of the template"
        className="flex max-h-28 flex-wrap items-center gap-1.5 overflow-y-auto rounded-b-field border border-t-0 border-(--field-border) bg-surface-secondary px-2 py-1.5 text-xs"
    >
        {emptyMessage ? (
            <span className="text-muted">{emptyMessage}</span>
        ) : (
            <>
                <span className="text-muted">{query === null ? 'Insert' : 'Matching'}</span>
                {properties.map((property) => {
                    const isUsed = usedIds.has(property.id);
                    const isActive = property.key === activeKey;
                    return (
                        <button
                            key={property.key}
                            ref={isActive ? (element) => element?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                            type="button"
                            // keep the focus (and the caret) in the field while the chip is clicked
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => onInsert(property)}
                            title={isUsed ? `Insert ${property.label} again` : `Insert ${property.label}`}
                            data-active={isActive || undefined}
                            className={cn(
                                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-accent',
                                isUsed
                                    ? 'border-accent/40 bg-accent/10 text-accent-darker hover:bg-accent/20'
                                    : 'border-border bg-surface text-foreground hover:border-accent hover:text-accent-darker',
                                isActive && 'border-accent ring-2 ring-accent/40',
                            )}
                        >
                            <FontAwesomeIcon icon={isUsed ? faCheck : faPlus} className="text-[9px]" />
                            {property.label}
                        </button>
                    );
                })}
                {properties.length === 0 && <span className="text-muted">no property named “{query?.trim()}”</span>}
            </>
        )}
    </div>
);

export default PropertySuggestions;
