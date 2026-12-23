import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn, TextArea } from '@heroui/react';
import { ChangeEvent, ClipboardEvent, FC, KeyboardEvent, useLayoutEffect, useRef, useState } from 'react';

import PropertySuggestions from '@/components/Templates/TemplateEditor/FormattedLabelEditor/PropertySuggestions';
import {
    describeFormattedLabel,
    insertPlaceholder,
    placeholderIds,
    type PropertyPlaceholder,
    propertyPlaceholders,
    removeUnknownPlaceholders,
    resolveLabelPlaceholders,
} from '@/components/Templates/TemplateEditor/helpers/formattedLabel';
import {
    applyFieldEdit,
    type FieldSelection,
    findPropertyQuery,
    matchProperties,
    resolveTypedProperty,
    snapSelection,
    toDisplayOffset,
    toFormatDisplay,
    toRawOffset,
    toRawSelection,
} from '@/components/Templates/TemplateEditor/helpers/formattedLabelField';
import { issuesForField } from '@/components/Templates/TemplateEditor/helpers/issueFields';
import useEditorHistory from '@/components/Templates/TemplateEditor/hooks/useEditorHistory';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';

type FormattedLabelEditorProps = {
    /** Defaults to the opened template. */
    templateId?: string;
    /** Id of the text field, for the label the caller renders. */
    inputId: string;
};

// the field and the layer that draws its chips must break their lines at the same places
const FIELD_TEXT = 'px-3 py-2 text-base leading-6 sm:text-sm whitespace-pre-wrap break-words';
const CHIP = 'rounded-sm py-0.5 ring-1 ring-inset box-decoration-clone';
const CHIP_TONE = {
    known: 'bg-accent/10 text-accent-darker ring-accent/30',
    unknown: 'bg-(--warning-soft) text-(--warning-soft-foreground) ring-(--warning-soft-foreground)/40',
};

/**
 * The format of a template's label, edited without ever showing a predicate id: each property is a chip named after it,
 * inserted from the bar under the field or by typing `{` and its name, and removed like a single character.
 */
const FormattedLabelEditor: FC<FormattedLabelEditorProps> = ({ templateId, inputId }) => {
    const { draft, templateId: id, update, issues, canEdit } = useTemplateDraft(templateId);
    const { undo, redo } = useEditorHistory();
    const fieldRef = useRef<HTMLTextAreaElement>(null);
    // offsets into the stored format: where the selection was last seen, and where the caret goes once an edit has rendered
    const selectionRef = useRef<FieldSelection | null>(null);
    const pendingCaretRef = useRef<number | null>(null);
    const isPointerRef = useRef(false);
    const [caret, setCaret] = useState<number | null>(null);
    const [dismissedQueryStart, setDismissedQueryStart] = useState<number | null>(null);
    const [highlight, setHighlight] = useState({ query: '', index: 0 });

    const value = draft?.formattedLabel ?? '';
    const properties = draft?.properties ?? [];
    const display = toFormatDisplay(value, properties);

    useLayoutEffect(() => {
        const field = fieldRef.current;
        const pending = pendingCaretRef.current;
        if (!field || pending === null) {
            return;
        }
        pendingCaretRef.current = null;
        const offset = toDisplayOffset(display, pending);
        // the selection first: focusing reports it
        field.setSelectionRange(offset, offset);
        field.focus();
    });

    if (!draft) {
        return null;
    }

    const placeholders = propertyPlaceholders(properties);
    const usedIds = new Set(placeholderIds(value));
    const formatIssues = issuesForField(issues, 'formattedLabel');
    const hintId = `${inputId}-hint`;

    const openQuery = canEdit && caret !== null ? findPropertyQuery(value, caret) : null;
    const query = openQuery && openQuery.start !== dismissedQueryStart ? openQuery : null;
    const matches = query ? matchProperties(placeholders, query.text) : placeholders;
    const highlighted = highlight.query === query?.text ? highlight.index : 0;
    const activeIndex = Math.min(highlighted, matches.length - 1);
    const activeProperty = query && matches.length > 0 ? matches[activeIndex] : null;

    const rememberSelection = (selection: FieldSelection, format: string) => {
        selectionRef.current = selection;
        const nextCaret = selection.start === selection.end ? selection.start : null;
        setCaret(nextCaret);
        if (nextCaret === null || !findPropertyQuery(format, nextCaret)) {
            setDismissedQueryStart(null);
        }
    };

    const moveCaret = (rawOffset: number, nextValue: string) => {
        pendingCaretRef.current = rawOffset;
        rememberSelection({ start: rawOffset, end: rawOffset }, nextValue);
    };

    const readSelection = (): FieldSelection => {
        const field = fieldRef.current;
        if (!field) {
            return { start: value.length, end: value.length };
        }
        return toRawSelection(display, snapSelection(display, { start: field.selectionStart, end: field.selectionEnd }));
    };

    // each of these is its own undo step, unlike a typing burst
    const replaceRange = (range: FieldSelection, text: string) => {
        const next = `${value.slice(0, range.start)}${text}${value.slice(range.end)}`;
        update({ formattedLabel: next });
        moveCaret(range.start + text.length, next);
    };

    const insert = (property: PropertyPlaceholder, range?: FieldSelection) => {
        // a remembered selection may predate an undo: bring it back onto a chip boundary of the format as it is now
        const settle = (offset: number) => toRawOffset(display, toDisplayOffset(display, Math.min(offset, value.length)));
        const at = range ?? selectionRef.current ?? { start: value.length, end: value.length };
        const next = insertPlaceholder(value, property.placeholder, settle(at.start), settle(at.end));
        update({ formattedLabel: next.value });
        moveCaret(next.caret, next.value);
    };

    const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        const edit = applyFieldEdit(value, display, event.target.value, event.target.selectionStart);
        update({ formattedLabel: edit.value }, { coalesceKey: `${id}:formattedLabel`, at: Date.now() });
        moveCaret(edit.caret, edit.value);
    };

    const handleSelect = () => {
        const field = fieldRef.current;
        // an edit that has not rendered yet decides where the caret goes: what the field reports until then is out of date
        if (!field || pendingCaretRef.current !== null) {
            return;
        }
        const seen = selectionRef.current;
        // a click lands where it lands; a key moves the caret on from where it was
        const previous =
            isPointerRef.current || !seen ? null : { start: toDisplayOffset(display, seen.start), end: toDisplayOffset(display, seen.end) };
        const current = { start: field.selectionStart, end: field.selectionEnd };
        const snapped = snapSelection(display, current, previous);
        if (snapped.start !== current.start || snapped.end !== current.end) {
            field.setSelectionRange(snapped.start, snapped.end, field.selectionDirection ?? undefined);
        }
        rememberSelection(toRawSelection(display, snapped), value);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        isPointerRef.current = false;
        if (event.nativeEvent.isComposing) {
            return;
        }
        const key = event.key.toLowerCase();
        if ((event.metaKey || event.ctrlKey) && (key === 'z' || key === 'y')) {
            // the browser's own undo cannot bring a chip back, the editor's can
            event.preventDefault();
            if (key === 'y' || event.shiftKey) {
                redo();
            } else {
                undo();
            }
            return;
        }
        if (query) {
            if (key === 'arrowdown' || key === 'arrowup') {
                if (matches.length > 0) {
                    event.preventDefault();
                    const step = key === 'arrowdown' ? 1 : -1;
                    setHighlight({ query: query.text, index: (activeIndex + step + matches.length) % matches.length });
                }
                return;
            }
            if ((key === 'enter' || key === 'tab') && !event.shiftKey && activeProperty) {
                event.preventDefault();
                insert(activeProperty, query);
                return;
            }
            if (key === '}') {
                const typed = resolveTypedProperty(placeholders, query.text);
                if (typed) {
                    event.preventDefault();
                    insert(typed, query);
                }
                return;
            }
            if (key === 'escape') {
                event.preventDefault();
                setDismissedQueryStart(query.start);
                return;
            }
        }
        if (key === 'enter') {
            event.preventDefault();
        }
    };

    // the clipboard carries the property names, never the ids; a paste turns the names back into properties
    const handleCopyOrCut = (event: ClipboardEvent<HTMLTextAreaElement>) => {
        const range = readSelection();
        if (range.start === range.end) {
            return;
        }
        event.preventDefault();
        event.clipboardData.setData('text/plain', describeFormattedLabel(value.slice(range.start, range.end), properties));
        if (event.type === 'cut') {
            replaceRange(range, '');
        }
    };

    const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
        event.preventDefault();
        const text = resolveLabelPlaceholders(event.clipboardData.getData('text/plain').replace(/[\r\n]+/g, ' '), properties);
        if (text) {
            replaceRange(readSelection(), text);
        }
    };

    let emptyMessage: string | null = null;
    if (placeholders.length === 0) {
        emptyMessage = `${properties.length === 0 ? 'Add properties first' : 'Choose a predicate for the properties first'}: the label is built from their values.`;
    }

    return (
        <div className="flex flex-col gap-2">
            <div className="flex flex-col">
                <div className="relative">
                    <TextArea
                        id={inputId}
                        ref={fieldRef}
                        value={display.text}
                        onChange={handleChange}
                        onSelect={handleSelect}
                        onFocus={handleSelect}
                        onBlur={() => setCaret(null)}
                        onKeyDown={handleKeyDown}
                        onPointerDown={() => {
                            isPointerRef.current = true;
                        }}
                        onCopy={handleCopyOrCut}
                        onCut={handleCopyOrCut}
                        onPaste={handlePaste}
                        onDragStart={(event) => event.preventDefault()}
                        disabled={!canEdit}
                        rows={1}
                        placeholder={canEdit ? 'Pick a property below, add text around it' : 'No formatted label'}
                        aria-label="Formatted label"
                        aria-describedby={canEdit ? hintId : undefined}
                        spellCheck={false}
                        autoComplete="off"
                        className={cn(
                            FIELD_TEXT,
                            // its own text is hidden, selected or not: only the caret and the selection show through the layer above
                            'absolute inset-0 size-full resize-none overflow-hidden text-transparent caret-field-foreground selection:bg-[color-mix(in_srgb,Highlight_40%,transparent)] selection:text-transparent',
                            canEdit && 'rounded-b-none',
                        )}
                    />
                    {/* what the user sees: the same text as the field above it, with the properties drawn as chips */}
                    <div
                        aria-hidden
                        data-testid="formatted-label-field"
                        className={cn(
                            FIELD_TEXT,
                            'pointer-events-none relative min-h-[38px] border border-transparent text-field-foreground',
                            !canEdit && 'opacity-(--disabled-opacity)',
                        )}
                        style={{ borderWidth: 'var(--border-width-field)' }}
                    >
                        {display.segments.map((segment) =>
                            segment.kind === 'chip' ? (
                                <span
                                    key={segment.start}
                                    data-chip={segment.isKnown ? 'known' : 'unknown'}
                                    className={cn(CHIP, CHIP_TONE[segment.isKnown ? 'known' : 'unknown'])}
                                >
                                    {segment.text}
                                </span>
                            ) : (
                                <span key={segment.start}>{segment.text}</span>
                            ),
                        )}
                    </div>
                </div>

                {canEdit && (
                    <PropertySuggestions
                        properties={matches}
                        usedIds={usedIds}
                        query={query ? query.text : null}
                        activeKey={activeProperty?.key ?? null}
                        emptyMessage={emptyMessage}
                        onInsert={(property) => insert(property, query ?? undefined)}
                    />
                )}
            </div>

            {canEdit && (
                <p id={hintId} className="m-0 text-xs text-muted">
                    {query
                        ? 'Enter inserts the highlighted property, ↑ ↓ choose another, Esc cancels.'
                        : 'Click a property to insert it, or type { to search for one. In the label, each property is replaced by its value.'}
                </p>
            )}
            {query && (
                <span role="status" className="sr-only">
                    {activeProperty ? `${matches.length} matching, ${activeProperty.label} highlighted` : 'No matching property'}
                </span>
            )}

            {formatIssues.map((issue) => (
                <p key={issue.code} className="m-0 flex items-start gap-1.5 text-xs text-warning">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="mt-0.5 shrink-0" />
                    <span>
                        {issue.message}
                        {issue.code === 'FORMAT_UNKNOWN_PLACEHOLDER' && canEdit && (
                            <>
                                {'. '}
                                <button
                                    type="button"
                                    className="underline hover:no-underline"
                                    onClick={() => update({ formattedLabel: removeUnknownPlaceholders(value, properties) })}
                                >
                                    Remove it from the label
                                </button>
                            </>
                        )}
                    </span>
                </p>
            ))}
        </div>
    );
};

export default FormattedLabelEditor;
