import { faArrowsUpDown, faDiagramProject, faMinus, faPen, faPlus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Chip } from '@heroui/react';
import pluralize from 'pluralize';
import { FC } from 'react';

import EntityKindBadge from '@/components/Templates/TemplateEditor/EntityKindBadge/EntityKindBadge';
import type { PropertyChange, TemplateChanges, ValueChange, WholePropertyChange } from '@/components/Templates/TemplateEditor/helpers/draftChanges';

export type SaveReviewItem = {
    changes: TemplateChanges;
    /** Non-blocking validation messages of the template, shown so the user can still go back. */
    warnings: string[];
};

type SaveReviewListProps = {
    items: SaveReviewItem[];
};

const NONE = <span className="italic text-muted">none</span>;

/** Old value struck through, new value emphasised; a new template only has new values. */
const ValueDiff: FC<{ change: ValueChange; showFrom: boolean }> = ({ change, showFrom }) => (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
        {showFrom && <del className="text-muted decoration-muted/60">{change.from ?? NONE}</del>}
        <ins className="font-medium no-underline">{change.to ?? NONE}</ins>
    </span>
);

/** Label / value pairs aligned in two columns; wraps the values on narrow screens. */
const ValueChangeGrid: FC<{ changes: ValueChange[]; showFrom: boolean; className?: string }> = ({ changes, showFrom, className = '' }) => (
    <dl className={`grid grid-cols-[minmax(6.5rem,max-content)_1fr] gap-x-3 gap-y-1 ${className}`}>
        {changes.map((change) => (
            <div key={change.field} className="contents">
                <dt className="text-muted">{change.field}</dt>
                <dd className="m-0 min-w-0 break-words">
                    <ValueDiff change={change} showFrom={showFrom} />
                </dd>
            </div>
        ))}
    </dl>
);

// the soft pairs are HeroUI's own (what its soft chips use), so they stay legible in both colour modes
const MARKER_META: Record<PropertyChange['kind'] | 'reordered', { icon: typeof faPlus; className: string; verb: string }> = {
    added: { icon: faPlus, className: 'bg-(--success-soft) text-(--success-soft-foreground)', verb: 'Added' },
    removed: { icon: faMinus, className: 'bg-(--danger-soft) text-(--danger-soft-foreground)', verb: 'Removed' },
    changed: { icon: faPen, className: 'bg-secondary/15 text-secondary-darker', verb: 'Changed' },
    reordered: { icon: faArrowsUpDown, className: 'bg-secondary/15 text-secondary-darker', verb: 'Reordered' },
};

const Marker: FC<{ kind: keyof typeof MARKER_META }> = ({ kind }) => {
    const { icon, className, verb } = MARKER_META[kind];
    return (
        <span
            className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md text-[10px] ${className}`}
            role="img"
            aria-label={verb}
            title={verb}
        >
            <FontAwesomeIcon icon={icon} />
        </span>
    );
};

/** A property that is added or removed as a whole: its name, what a canvas row shows (kind badge, type, cardinality), then its validation rules. */
const WholePropertyRow: FC<{ change: WholePropertyChange }> = ({ change }) => (
    <li className="flex items-start gap-2">
        <Marker kind={change.kind} />
        <div className="flex min-w-0 grow flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={`font-medium ${change.kind === 'removed' ? 'text-muted line-through decoration-muted/60' : ''}`}>{change.label}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                {change.rangeKind && <EntityKindBadge kind={change.rangeKind} />}
                {change.rangeLabel ?? <span className="italic">no value type</span>}
                <code className="font-mono">{change.cardinality}</code>
            </span>
            {change.validationRules && <span className="min-w-0 text-xs wrap-anywhere text-muted">{change.validationRules}</span>}
        </div>
    </li>
);

const PropertyChangeRow: FC<{ change: PropertyChange }> = ({ change }) =>
    change.kind === 'changed' ? (
        <li className="flex items-start gap-2">
            <Marker kind="changed" />
            <div className="min-w-0 grow">
                <div className="font-medium">{change.label}</div>
                <ValueChangeGrid changes={change.changes} showFrom className="mt-1" />
            </div>
        </li>
    ) : (
        <WholePropertyRow change={change} />
    );

const countChanges = (changes: TemplateChanges): string => {
    const count = changes.fields.length + changes.properties.length + (changes.isReordered ? 1 : 0);
    if (count === 0) {
        return 'no changes';
    }
    return pluralize('change', count, true);
};

const TemplateCard: FC<SaveReviewItem> = ({ changes, warnings }) => (
    <li className="overflow-hidden rounded-lg border border-border bg-surface" data-testid={`save-review-${changes.id}`}>
        <div className="flex items-center gap-2 border-b border-border bg-surface-secondary px-3 py-2">
            <FontAwesomeIcon icon={faDiagramProject} className="shrink-0 text-muted" />
            <span className="min-w-0 grow truncate font-semibold" title={changes.label}>
                {changes.label}
            </span>
            <Chip size="sm" variant="soft" color={changes.isNew ? 'success' : 'default'}>
                {changes.isNew ? 'New' : 'Updated'}
            </Chip>
            <span className="shrink-0 text-xs text-muted">{countChanges(changes)}</span>
        </div>

        {changes.isEmpty && <p className="m-0 px-3 py-2 italic text-muted">Nothing that is stored changes.</p>}

        {changes.newEntities.length > 0 && (
            <ul className="m-0 list-none space-y-1 border-b border-border p-0 px-3 py-2" data-testid={`save-review-entities-${changes.id}`}>
                {changes.newEntities.map((entity) => (
                    <li key={entity.id} className="flex items-start gap-2">
                        <Marker kind="added" />
                        <span className="min-w-0">
                            <span className="text-muted">{entity.kind === 'class' ? 'New class' : 'New property'}:</span>{' '}
                            <span className="font-medium">{entity.label}</span>
                            {entity.description && <span className="block text-xs text-muted">{entity.description}</span>}
                        </span>
                    </li>
                ))}
            </ul>
        )}

        {changes.fields.length > 0 && <ValueChangeGrid changes={changes.fields} showFrom={!changes.isNew} className="px-3 py-2" />}

        {(changes.properties.length > 0 || changes.isReordered) && (
            <div className={`px-3 py-2 ${changes.fields.length > 0 ? 'border-t border-border' : ''}`}>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Properties</div>
                <ul className="m-0 list-none space-y-1.5 p-0">
                    {changes.properties.map((change) => (
                        <PropertyChangeRow key={`${change.kind}-${change.key}`} change={change} />
                    ))}
                    {changes.isReordered && (
                        <li className="flex items-center gap-2 text-muted">
                            <Marker kind="reordered" /> Properties reordered
                        </li>
                    )}
                </ul>
            </div>
        )}

        {warnings.length > 0 && (
            <ul className="m-0 list-none space-y-1 border-t border-border bg-(--warning-soft) px-3 py-2 text-xs">
                {warnings.map((warning) => (
                    <li key={warning} className="flex items-start gap-2">
                        <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 shrink-0 text-(--warning-soft-foreground)" />
                        <span>{warning}</span>
                    </li>
                ))}
            </ul>
        )}
    </li>
);

/** The body of the "Save?" confirmation: per template, what the save is about to store. */
const SaveReviewList: FC<SaveReviewListProps> = ({ items }) => (
    <div className="text-sm" data-testid="save-review">
        <p className="mb-3 text-muted">Check what will be stored before saving.</p>
        <ul className="m-0 max-h-[60vh] list-none space-y-3 overflow-y-auto p-0 pr-1">
            {items.map((item) => (
                <TemplateCard key={item.changes.id} {...item} />
            ))}
        </ul>
    </div>
);

export default SaveReviewList;
