import { partition } from 'lodash';

import {
    findPlaceholderByName,
    parseFormattedLabel,
    type PropertyPlaceholder,
    UNKNOWN_PROPERTY_LABEL,
} from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import type { PropertyShapeDraft } from '@/components/Templates/TemplateEditor/helpers/types';

/**
 * The formatted label as its text field shows it: each `{P…}` placeholder reads as the label of its property (a chip).
 * Offsets into that text are "display" offsets, offsets into the stored format are "raw" offsets.
 */
export type FormatSegment = {
    kind: 'text' | 'chip';
    text: string;
    start: number;
    end: number;
    rawStart: number;
    rawEnd: number;
    /** Chips only: false when no property of the template has the id of the placeholder. */
    isKnown?: boolean;
};

export type FormatDisplay = { text: string; segments: FormatSegment[] };

export type FieldSelection = { start: number; end: number };

// narrow no-break spaces: they pad a chip inside a plain textarea and can never be a line break
const CHIP_PAD = '\u202F';

export const toFormatDisplay = (format: string, properties: PropertyShapeDraft[]): FormatDisplay => {
    const segments: FormatSegment[] = [];
    let offset = 0;
    parseFormattedLabel(format, properties).forEach((token) => {
        const isChip = token.kind === 'placeholder';
        const text = isChip ? `${CHIP_PAD}${token.label || UNKNOWN_PROPERTY_LABEL}${CHIP_PAD}` : token.value;
        const rawLength = isChip ? token.id.length + 2 : token.value.length;
        segments.push({
            kind: isChip ? 'chip' : 'text',
            text,
            start: offset,
            end: offset + text.length,
            rawStart: token.start,
            rawEnd: token.start + rawLength,
            ...(isChip ? { isKnown: token.label !== null } : {}),
        });
        offset += text.length;
    });
    return { text: segments.map((segment) => segment.text).join(''), segments };
};

const chipAround = (display: FormatDisplay, offset: number) =>
    display.segments.find((segment) => segment.kind === 'chip' && segment.start < offset && offset < segment.end);

/** A chip is one position wide in the stored format: an offset inside it counts as its end. */
export const toRawOffset = (display: FormatDisplay, offset: number): number => {
    const segment = display.segments.find((candidate) => offset <= candidate.end);
    if (!segment) {
        return display.segments.at(-1)?.rawEnd ?? 0;
    }
    if (segment.kind === 'chip') {
        return offset <= segment.start ? segment.rawStart : segment.rawEnd;
    }
    return segment.rawStart + Math.max(0, offset - segment.start);
};

export const toRawSelection = (display: FormatDisplay, selection: FieldSelection): FieldSelection => ({
    start: toRawOffset(display, selection.start),
    end: toRawOffset(display, selection.end),
});

export const toDisplayOffset = (display: FormatDisplay, rawOffset: number): number => {
    const segment = display.segments.find((candidate) => rawOffset <= candidate.rawEnd);
    if (!segment) {
        return display.text.length;
    }
    if (segment.kind === 'chip') {
        return rawOffset <= segment.rawStart ? segment.start : segment.end;
    }
    return segment.start + Math.max(0, rawOffset - segment.rawStart);
};

const commonPrefixLength = (a: string, b: string) => {
    const max = Math.min(a.length, b.length);
    let length = 0;
    while (length < max && a[length] === b[length]) {
        length += 1;
    }
    return length;
};

const commonSuffixLength = (a: string, b: string, max: number) => {
    let length = 0;
    while (length < max && a[a.length - 1 - length] === b[b.length - 1 - length]) {
        length += 1;
    }
    return length;
};

/** Carry an edit of the field text over to the stored format. An edit that touches a chip removes it whole; text typed inside one lands behind it. */
export const applyFieldEdit = (
    format: string,
    display: FormatDisplay,
    nextText: string,
    /** Where the caret is after the edit: nothing behind it has changed, which tells the two ends of a run of equal characters apart. */
    caret: number,
): { value: string; caret: number } => {
    const previous = display.text;
    let tail = nextText.length - caret;
    if (tail < 0 || tail > previous.length || previous.slice(previous.length - tail) !== nextText.slice(caret)) {
        tail = commonSuffixLength(previous, nextText, Math.min(previous.length, nextText.length));
    }
    const head = Math.min(commonPrefixLength(previous, nextText), previous.length - tail, nextText.length - tail);
    const inserted = nextText.slice(head, nextText.length - tail).replace(/[\r\n]+/g, ' ');

    let from = head;
    let to = previous.length - tail;
    if (from === to) {
        from = chipAround(display, from)?.end ?? from;
        to = from;
    } else {
        display.segments.forEach((segment) => {
            if (segment.kind === 'chip' && segment.start < to && segment.end > from) {
                from = Math.min(from, segment.start);
                to = Math.max(to, segment.end);
            }
        });
    }
    const rawFrom = toRawOffset(display, from);
    return { value: `${format.slice(0, rawFrom)}${inserted}${format.slice(toRawOffset(display, to))}`, caret: rawFrom + inserted.length };
};

/**
 * Keep the caret out of the chips: an end that moved into one goes on to the edge it was heading for.
 * Without a previous selection (a click) the caret takes the nearest edge and a range grows over the chips it cuts.
 */
export const snapSelection = (display: FormatDisplay, next: FieldSelection, previous?: FieldSelection | null): FieldSelection => {
    const snap = (offset: number, before: number | undefined, outward: 'start' | 'end') => {
        const chip = chipAround(display, offset);
        if (!chip) {
            return offset;
        }
        if (before !== undefined && before !== offset) {
            return offset < before ? chip.start : chip.end;
        }
        if (next.start !== next.end) {
            return chip[outward];
        }
        return offset - chip.start < chip.end - offset ? chip.start : chip.end;
    };
    const start = snap(next.start, previous?.start, 'start');
    const end = next.start === next.end ? start : snap(next.end, previous?.end, 'end');
    return { start: Math.min(start, end), end: Math.max(start, end) };
};

const MAX_QUERY_LENGTH = 40;

/** The property the user is looking for: what follows the last `{` that is still open before the caret. `start` to `end` is what picking a property replaces. */
export const findPropertyQuery = (format: string, caret: number): (FieldSelection & { text: string }) | null => {
    const start = caret > 0 ? format.lastIndexOf('{', caret - 1) : -1;
    if (start === -1) {
        return null;
    }
    const text = format.slice(start + 1, caret);
    return text.length > MAX_QUERY_LENGTH || /[{}\r\n]/.test(text) ? null : { start, end: caret, text };
};

/** The properties a query finds, those whose label starts with it first. */
export const matchProperties = (placeholders: PropertyPlaceholder[], query: string): PropertyPlaceholder[] => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
        return placeholders;
    }
    const [leading, others] = partition(
        placeholders.filter((placeholder) => placeholder.label.toLowerCase().includes(needle)),
        (placeholder) => placeholder.label.toLowerCase().startsWith(needle),
    );
    return [...leading, ...others];
};

/** The one property a typed `{name}` means: the label it spells out, or the only one the query finds. */
export const resolveTypedProperty = (placeholders: PropertyPlaceholder[], query: string): PropertyPlaceholder | null => {
    if (!query.trim()) {
        return null;
    }
    const named = findPlaceholderByName(placeholders, query);
    if (named) {
        return named;
    }
    const matches = matchProperties(placeholders, query);
    return matches.length === 1 ? matches[0] : null;
};
