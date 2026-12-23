import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';

/** `{P123}`: the id of a template property between braces; the backend puts the value of that property in its place. */
const PLACEHOLDER_PATTERN = /\{([^{}]+)\}/g;

export type FormatToken = { kind: 'text'; value: string; start: number } | { kind: 'placeholder'; id: string; label: string | null; start: number };

/** The properties a format can refer to (those with a predicate), each with its placeholder. */
export const propertyPlaceholders = (properties: PropertyShapeDraft[]) =>
    properties.flatMap((property) =>
        property.path ? [{ key: property.key, id: property.path.id, label: property.path.label, placeholder: `{${property.path.id}}` }] : [],
    );

export type PropertyPlaceholder = ReturnType<typeof propertyPlaceholders>[number];

/** The property a name between braces means, typed or pasted: its id, else its label, whatever the case and the spaces around it. */
export const findPlaceholderByName = (placeholders: PropertyPlaceholder[], name: string): PropertyPlaceholder | undefined => {
    const needle = name.trim().toLowerCase();
    if (!needle) {
        return undefined;
    }
    return (
        placeholders.find((placeholder) => placeholder.id.toLowerCase() === needle) ??
        placeholders.find((placeholder) => placeholder.label.trim().toLowerCase() === needle)
    );
};

/** The ids of every placeholder in the format, in order and with repetitions. */
export const placeholderIds = (format: string): string[] => [...format.matchAll(PLACEHOLDER_PATTERN)].map((match) => match[1]);

/** Split a format into literal text and placeholders; a placeholder's label is null when no property of the template has its id. */
export const parseFormattedLabel = (format: string, properties: PropertyShapeDraft[]): FormatToken[] => {
    const labels = new Map(propertyPlaceholders(properties).map((property) => [property.id, property.label]));
    const tokens: FormatToken[] = [];
    let last = 0;
    [...format.matchAll(PLACEHOLDER_PATTERN)].forEach((match) => {
        const start = match.index ?? 0;
        if (start > last) {
            tokens.push({ kind: 'text', value: format.slice(last, start), start: last });
        }
        tokens.push({ kind: 'placeholder', id: match[1], label: labels.get(match[1]) ?? null, start });
        last = start + match[0].length;
    });
    if (last < format.length) {
        tokens.push({ kind: 'text', value: format.slice(last), start: last });
    }
    return tokens;
};

// a letter, a digit or another placeholder right before / after the insertion point gets a separating space
const WORD_BEFORE = new RegExp('[\\p{L}\\p{N}}]$', 'u');
const WORD_AFTER = new RegExp('^[\\p{L}\\p{N}{]', 'u');

/** Put a placeholder in place of the selection and say where the caret belongs afterwards. */
export const insertPlaceholder = (
    value: string,
    placeholder: string,
    selectionStart: number,
    selectionEnd: number,
): { value: string; caret: number } => {
    const before = value.slice(0, selectionStart);
    const after = value.slice(selectionEnd);
    const trail = WORD_AFTER.test(after) ? ' ' : '';
    const inserted = `${WORD_BEFORE.test(before) ? ' ' : ''}${placeholder}${trail}`;
    // the caret lands behind the separator that follows the placeholder, whether it was added or already there
    const skip = !trail && after.startsWith(' ') ? 1 : 0;
    return { value: `${before}${inserted}${after}`, caret: before.length + inserted.length + skip };
};

/** What stands in for a placeholder that no property of the template answers to; readers are never shown the id. */
export const UNKNOWN_PROPERTY_LABEL = 'unknown property';

/** The format for a reader, property labels in place of ids: `{P5} {P6}` reads `{value} {unit}`. */
export const describeFormattedLabel = (format: string, properties: PropertyShapeDraft[]): string =>
    parseFormattedLabel(format, properties)
        .map((token) => (token.kind === 'text' ? token.value : `{${token.label ?? UNKNOWN_PROPERTY_LABEL}}`))
        .join('');

/** Point the placeholders at other ids (a predicate that was replaced, a temporary id that became a real one). */
export const renamePlaceholders = (format: string, idMap: Record<string, string>): string =>
    format.replace(PLACEHOLDER_PATTERN, (placeholder, id: string) => (Object.hasOwn(idMap, id) ? `{${idMap[id]}}` : placeholder));

/**
 * Text that comes from outside the field (a paste, a typed `{name}`) may name a property by its label:
 * turn those into the id the format stores. A placeholder that is already an id of the template is left alone.
 */
export const resolveLabelPlaceholders = (format: string, properties: PropertyShapeDraft[]): string => {
    const placeholders = propertyPlaceholders(properties);
    return format.replace(PLACEHOLDER_PATTERN, (placeholder, name: string) => findPlaceholderByName(placeholders, name)?.placeholder ?? placeholder);
};

/** Drop the placeholders no property answers to, along with the gap each one leaves behind. */
export const removeUnknownPlaceholders = (format: string, properties: PropertyShapeDraft[]): string => {
    const ids = new Set(propertyPlaceholders(properties).map((placeholder) => placeholder.id));
    const kept = format.replace(PLACEHOLDER_PATTERN, (placeholder, id: string) => (ids.has(id) ? placeholder : ''));
    return kept === format ? format : kept.replace(/ {2,}/g, ' ').trim();
};
