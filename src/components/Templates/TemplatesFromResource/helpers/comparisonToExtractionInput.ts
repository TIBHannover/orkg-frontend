import pluralize from 'pluralize';

import { isSystemClass, isSystemResource } from '@/components/Templates/TemplateEditor/helpers/systemTemplates';
import type { DescribedResource, ExtractionResult } from '@/components/Templates/TemplatesFromResource/helpers/types';
import { CLASSES, ENTITIES } from '@/constants/graphSettings';
import type { Comparison, ComparisonContents, ComparisonPath, Statement, Template, ThingReference } from '@/services/backend/types';

/** A comparison resource is extracted from its table, not from its own statements. */
export const COMPARISON_CLASS_IDS = new Set<string>([CLASSES.COMPARISON, CLASSES.COMPARISON_DRAFT, CLASSES.COMPARISON_PUBLISHED]);

export const isComparisonClass = (classes: readonly string[] | undefined): boolean => !!classes?.some((classId) => COMPARISON_CLASS_IDS.has(classId));

type Thing = Statement['object'];

type AnnotatedRow = {
    row: ComparisonContents['values'][string][number];
    /** The followed column's resource on the parent row. Null at the top and on rows that column does not fill. */
    preferredParent: Thing | null;
};

export type ComparisonExtractionMaps = {
    /** Resource id → the path (joined predicate ids) the resource was met at. The first path wins. */
    pathKeyByResourceId: Record<string, string>;
    /** Path key → every resource value at that path, from every column. */
    resourcesByPathKey: Record<string, DescribedResource[]>;
    /** One described resource per column that is a resource (the contribution when the column has one). */
    sources: DescribedResource[];
};

export type ComparisonProposalSource = {
    root: DescribedResource;
    statements: Statement[];
    /** Every class the class-context loader should look up, including "Resource". */
    classIds: string[];
    /** Deepest selected predicate path, so nested values are described. Capped at 10. The analysed resource is depth 0. */
    maxDepth: number;
} & ComparisonExtractionMaps;

const PATH_KEY_SEPARATOR = '/';

const isPredicatePath = (path: ComparisonPath): boolean => path.type === 'PREDICATE';

const describedResource = (id: string, label: string, classes: readonly string[] | undefined): DescribedResource => ({
    id,
    label,
    classes: [...(classes ?? [])],
});

const resourceFromReference = (reference: ThingReference | null | undefined): DescribedResource | null =>
    reference?._class === 'resource_ref' ? describedResource(reference.id, reference.label, reference.classes) : null;

/** The column's contribution when it has one, otherwise its title, when that is a resource. */
const sourceOfColumn = (contents: ComparisonContents, index: number): DescribedResource | null =>
    resourceFromReference(contents.subtitles[index]) ?? resourceFromReference(contents.titles[index]);

const toThing = (reference: ThingReference): Thing => {
    switch (reference._class) {
        case 'resource_ref':
            return { _class: ENTITIES.RESOURCE, id: reference.id, label: reference.label, classes: reference.classes ?? [] } as Thing;
        case 'literal_ref':
            return {
                _class: ENTITIES.LITERAL,
                id: reference.id ?? `lit-${reference.label}`,
                label: reference.label,
                datatype: reference.datatype,
            } as Thing;
        case 'class_ref':
            return { _class: ENTITIES.CLASS, id: reference.id, label: reference.label } as Thing;
        case 'predicate_ref':
            return { _class: ENTITIES.PREDICATE, id: reference.id, label: reference.label } as Thing;
        default: {
            const exhaustive: never = reference;
            return exhaustive;
        }
    }
};

const resourceThing = (reference: ThingReference | null | undefined): Thing | null =>
    reference?._class === 'resource_ref' ? toThing(reference) : null;

const columnCountOf = (contents: ComparisonContents): number => {
    let count = Math.max(contents.titles.length, contents.subtitles.length);
    const visit = (rows: AnnotatedRow['row'][] | undefined) => {
        rows?.forEach((row) => {
            count = Math.max(count, row.values.length);
            Object.values(row.children ?? {}).forEach(visit);
        });
    };
    Object.values(contents.values).forEach(visit);
    return count;
};

/**
 * Non-empty cells per column, over the selected predicate paths and their nesting.
 * Rosetta stone paths are left out: they are not part of the template.
 * A tie for the fullest column goes to the first one.
 */
export const countValuesPerColumn = (contents: ComparisonContents): number[] => {
    const counts = new Array<number>(columnCountOf(contents)).fill(0);
    const add = (rows: AnnotatedRow['row'][] | undefined) => {
        rows?.forEach((row) => {
            row.values.forEach((value, index) => {
                if (value) {
                    counts[index] = (counts[index] ?? 0) + 1;
                }
            });
        });
    };
    const walk = (paths: ComparisonPath[], rowsById: Record<string, AnnotatedRow['row'][] | undefined>) => {
        paths.forEach((path) => {
            if (!isPredicatePath(path)) {
                return;
            }
            const rows = rowsById[path.id] ?? [];
            add(rows);
            const childRows: Record<string, AnnotatedRow['row'][]> = {};
            rows.forEach((row) => {
                Object.entries(row.children ?? {}).forEach(([childId, children]) => {
                    (childRows[childId] ??= []).push(...children);
                });
            });
            walk(path.children ?? [], childRows);
        });
    };
    walk(contents.selectedPaths, contents.values);
    return counts;
};

/** The fullest column. A tie goes to the first column. */
export const richestColumnIndex = (counts: readonly number[]): number => {
    let best = 0;
    counts.forEach((count, index) => {
        if (count > counts[best]) {
            best = index;
        }
    });
    return best;
};

const chainLength = (paths: ComparisonPath[], depth = 1): number => {
    let max = 0;
    paths.forEach((path) => {
        if (!isPredicatePath(path)) {
            return;
        }
        max = Math.max(max, depth, chainLength(path.children ?? [], depth + 1));
    });
    return max;
};

const directCount = (rows: AnnotatedRow[], column: number): number => rows.reduce((sum, item) => sum + (item.row.values[column] ? 1 : 0), 0);

/** The column with the most cells on these rows. A tie goes to the first column. Null when every cell is empty. */
const fullestColumn = (rows: AnnotatedRow[], columnCount: number): number | null => {
    let best: number | null = null;
    let bestCount = 0;
    for (let column = 0; column < columnCount; column += 1) {
        const count = directCount(rows, column);
        if (count > bestCount) {
            best = column;
            bestCount = count;
        }
    }
    return best;
};

const firstParent = (rows: AnnotatedRow[]): Thing | null => rows.find((item) => item.preferredParent)?.preferredParent ?? null;

/**
 * The comparison table as the input `extractTemplateProposals` already understands.
 *
 * Only the selected predicate paths are kept. Ranges come from the column with the most values;
 * a path that column does not fill is taken from the fullest other column and attached to the
 * first value the preferred column has for the parent (the root, at the top). That other column
 * stays the preferred one for the path's subtree. Rosetta stone paths are skipped.
 */
export const comparisonToProposalSource = (contents: ComparisonContents, comparison: Pick<Comparison, 'id' | 'title'>): ComparisonProposalSource => {
    const counts = countValuesPerColumn(contents);
    const preferredColumn = richestColumnIndex(counts);
    const sources = counts.flatMap((_, index) => {
        const source = sourceOfColumn(contents, index);
        return source ? [source] : [];
    });
    const root = sourceOfColumn(contents, preferredColumn) ?? describedResource(comparison.id, comparison.title, []);
    const rootThing = { _class: ENTITIES.RESOURCE, id: root.id, label: root.label, classes: root.classes } as Thing;

    const classIds = new Set<string>([CLASSES.RESOURCE, ...root.classes]);
    const pathKeyByResourceId: Record<string, string> = {};
    const resourcesByPathKey: Record<string, DescribedResource[]> = {};
    const seenByPathKey: Record<string, Set<string>> = {};
    const statements: Statement[] = [];

    const remember = (pathKey: string, reference: ThingReference | null) => {
        const resource = resourceFromReference(reference);
        if (!resource) {
            return;
        }
        resource.classes.forEach((classId) => classIds.add(classId));
        const listed = (resourcesByPathKey[pathKey] ??= []);
        const seen = (seenByPathKey[pathKey] ??= new Set<string>());
        if (!seen.has(resource.id)) {
            seen.add(resource.id);
            listed.push(resource);
        }
        if (!(resource.id in pathKeyByResourceId)) {
            pathKeyByResourceId[resource.id] = pathKey;
        }
    };

    const walk = (paths: ComparisonPath[], rowsById: Record<string, AnnotatedRow[] | undefined>, followedColumn: number, pathIds: string[]) => {
        paths.forEach((path) => {
            if (!isPredicatePath(path)) {
                return;
            }
            const rows = rowsById[path.id] ?? [];
            const pathKey = [...pathIds, path.id].join(PATH_KEY_SEPARATOR);
            rows.forEach((item) => item.row.values.forEach((value) => remember(pathKey, value)));

            let column = followedColumn;
            if (directCount(rows, column) === 0) {
                const donor = fullestColumn(rows, counts.length);
                if (donor === null) {
                    return;
                }
                column = donor;
            }
            const fromDonor = column !== followedColumn;
            const donorSubject = pathIds.length === 0 ? rootThing : firstParent(rows);
            if (fromDonor && !donorSubject) {
                return;
            }

            rows.forEach((item) => {
                const value = item.row.values[column];
                if (!value) {
                    return;
                }
                let subject: Thing | null = item.preferredParent;
                if (pathIds.length === 0) {
                    subject = rootThing;
                } else if (fromDonor) {
                    subject = donorSubject;
                }
                if (!subject) {
                    return;
                }
                statements.push({
                    id: `cmp-${statements.length + 1}`,
                    subject,
                    predicate: { _class: ENTITIES.PREDICATE, id: path.id, label: path.label },
                    object: toThing(value),
                } as Statement);
            });

            const childRows: Record<string, AnnotatedRow[]> = {};
            rows.forEach((item) => {
                const parent = resourceThing(item.row.values[column]);
                Object.entries(item.row.children ?? {}).forEach(([childId, children]) => {
                    children.forEach((child) => {
                        (childRows[childId] ??= []).push({ row: child, preferredParent: parent });
                    });
                });
            });
            walk(path.children ?? [], childRows, column, [...pathIds, path.id]);
        });
    };

    const topRows: Record<string, AnnotatedRow[]> = {};
    Object.entries(contents.values).forEach(([pathId, rows]) => {
        topRows[pathId] = rows.map((row) => ({ row, preferredParent: null }));
    });
    walk(contents.selectedPaths, topRows, preferredColumn, []);
    sources.forEach((source) => source.classes.forEach((classId) => classIds.add(classId)));

    return {
        root,
        statements,
        classIds: [...classIds],
        maxDepth: Math.min(10, Math.max(0, chainLength(contents.selectedPaths) - 1)),
        pathKeyByResourceId,
        resourcesByPathKey,
        sources,
    };
};

const isEligibleNested = (resource: DescribedResource, templatesByClass: Record<string, Template | undefined>): boolean =>
    !isSystemResource(resource.id) &&
    !resource.classes.some((classId) => isSystemClass(classId)) &&
    !resource.classes.some((classId) => templatesByClass[classId]);

/**
 * Who receives the saved classes. The root template applies to every source. A nested template
 * applies to every resource at the same path, from every column, except values the extraction
 * itself would leave alone (a templated class, a system class, a system resource).
 */
export const expandResourcesByDraftId = (
    result: ExtractionResult,
    maps: ComparisonExtractionMaps,
    templatesByClass: Record<string, Template | undefined>,
): Record<string, DescribedResource[]> =>
    Object.fromEntries(
        result.proposals.map((proposal) => {
            if (proposal.depth === 0) {
                return [proposal.key, maps.sources.length > 0 ? maps.sources : proposal.resources];
            }
            const pathKeys = new Set(
                proposal.resources.flatMap((resource) => {
                    const pathKey = maps.pathKeyByResourceId[resource.id];
                    return pathKey ? [pathKey] : [];
                }),
            );
            const seen = new Set<string>();
            const resources = [...pathKeys].flatMap((pathKey) =>
                (maps.resourcesByPathKey[pathKey] ?? []).filter((resource) => {
                    if (seen.has(resource.id) || !isEligibleNested(resource, templatesByClass)) {
                        return false;
                    }
                    seen.add(resource.id);
                    return true;
                }),
            );
            return [proposal.key, resources.length > 0 ? resources : proposal.resources];
        }),
    );

/** The save-review checkbox for a comparison. The parenthetical is omitted when nothing is nested. */
export const comparisonApplyLabel = (sourceCount: number, nestedCount: number): string => {
    const sources = pluralize('source', sourceCount, true);
    if (nestedCount === 0) {
        return `Apply the templates to the ${sources} of this comparison`;
    }
    const nested = `${nestedCount} nested ${pluralize('resource', nestedCount)}`;
    return `Apply the templates to the ${sources} of this comparison (and ${nested})`;
};
