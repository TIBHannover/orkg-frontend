import { faMagnifyingGlass, faPlus, faShapes, faSpinner, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, InputGroup, ListBox, Modal, Skeleton, TextField } from '@heroui/react';
import { uniqBy } from 'lodash';
import pluralize from 'pluralize';
import { FC, KeyboardEvent, useRef, useState } from 'react';
import { useDebounce } from 'react-use';
import useSWRInfinite from 'swr/infinite';

import TemplateResultItem from '@/components/Templates/TemplateEditor/ExistingTemplateDialog/TemplateResultItem/TemplateResultItem';
import { isTemporaryId } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import useTemplateForClass from '@/components/Templates/TemplateEditor/hooks/useTemplateForClass';
import { type LinkDialogOptions, useCanvasDialogs } from '@/components/Templates/TemplateEditor/TemplateWorkspace/CanvasDialogsContext';
import { MAX_LENGTH_INPUT } from '@/constants/misc';
import { getTemplates, templatesUrl } from '@/services/backend/templates';
import type { Template } from '@/services/backend/types';

const PAGE_SIZE = 20;
const SKELETON_ROWS = [0, 1, 2, 3];

type ExistingTemplateDialogProps = {
    options: LinkDialogOptions;
    onClose: () => void;
};

/** Brings an existing template onto the canvas, optionally as the type of the property it was opened from. */
const ExistingTemplateDialog: FC<ExistingTemplateDialogProps> = ({ options, onClose }) => {
    const { dispatch, templates } = useTemplateEditor();
    const { openNewTemplateDialog } = useCanvasDialogs();
    const [query, setQuery] = useState(options.classHint?.label ?? '');
    const [debouncedQuery, setDebouncedQuery] = useState(query);
    useDebounce(() => setDebouncedQuery(query), 300, [query]);
    const listRef = useRef<HTMLDivElement>(null);
    // the search starts from the name of the hinted class: typing replaces it
    const hasSelectedHint = useRef(!options.classHint);

    const search = debouncedQuery.trim();
    const {
        data: pages,
        isLoading,
        isValidating,
        size,
        setSize,
    } = useSWRInfinite(
        (page) => [{ q: search || undefined, page, size: PAGE_SIZE }, templatesUrl, 'getTemplates'] as const,
        ([params]) => getTemplates(params),
        { keepPreviousData: true, revalidateFirstPage: false },
    );

    // a class created on Save has no template yet: nothing to look up
    const hintClassId = options.classHint && !isTemporaryId(options.classHint.id) ? options.classHint.id : undefined;
    // the one template that describes the hinted class leads the list, whatever it is called
    const { template: classMatch } = useTemplateForClass(hintClassId);

    const found = (pages ?? []).flatMap((page) => page.content);
    const total = pages?.[0]?.page.totalElements ?? 0;
    const results: Template[] = uniqBy([...(classMatch ? [classMatch] : []), ...found], 'id');
    const onCanvasIds = results.filter((template) => templates[template.id]).map((template) => template.id);

    const isSearching = query !== debouncedQuery || isValidating;
    const isLoadingMore = size > (pages?.length ?? 0) && isValidating;
    const hasMore = found.length < total;

    const property = options.linkFrom
        ? templates[options.linkFrom.templateId]?.properties.find((candidate) => candidate.key === options.linkFrom?.key)
        : undefined;
    const propertyLabel = property?.path?.label;

    const pick = (template: Template) => {
        dispatch({ type: 'template/addExisting', template, position: options.position, linkFrom: options.linkFrom });
        onClose();
    };

    const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            const first = listRef.current?.querySelector<HTMLElement>('[role="option"]:not([aria-disabled="true"])');
            if (first) {
                event.preventDefault();
                first.focus();
            }
        }
    };

    return (
        <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()} isDismissable>
            <Modal.Container size="lg">
                <Modal.Dialog>
                    <Modal.Header>
                        <Modal.CloseTrigger />
                        <Modal.Heading>{options.linkFrom ? 'Link an existing template' : 'Add an existing template'}</Modal.Heading>
                        <p className="m-0 text-sm text-muted">
                            {options.linkFrom ? (
                                <>
                                    {propertyLabel ? (
                                        <>
                                            Values of <span className="font-medium text-foreground">{propertyLabel}</span>
                                        </>
                                    ) : (
                                        'Values of the property'
                                    )}{' '}
                                    will follow the template you pick.
                                </>
                            ) : (
                                'Pick a template to show it on the canvas.'
                            )}
                        </p>
                    </Modal.Header>
                    <Modal.Body className="flex flex-col gap-3">
                        <TextField fullWidth value={query} onChange={setQuery} aria-label="Search templates" autoFocus>
                            <InputGroup fullWidth>
                                <InputGroup.Prefix>
                                    <FontAwesomeIcon
                                        icon={isSearching ? faSpinner : faMagnifyingGlass}
                                        spin={isSearching}
                                        className="w-4 text-muted"
                                    />
                                </InputGroup.Prefix>
                                <InputGroup.Input
                                    placeholder="Search templates by name"
                                    maxLength={MAX_LENGTH_INPUT}
                                    onKeyDown={onSearchKeyDown}
                                    onFocus={(event) => {
                                        if (!hasSelectedHint.current) {
                                            hasSelectedHint.current = true;
                                            event.target.select();
                                        }
                                    }}
                                />
                                {query && (
                                    <InputGroup.Suffix className="pr-1">
                                        <Button isIconOnly size="sm" variant="ghost" aria-label="Clear the search" onPress={() => setQuery('')}>
                                            <FontAwesomeIcon icon={faXmark} />
                                        </Button>
                                    </InputGroup.Suffix>
                                )}
                            </InputGroup>
                        </TextField>
                        <div
                            ref={listRef}
                            // a fixed height: the dialog does not jump while the results change
                            className="h-[min(50vh,26rem)] overflow-y-auto rounded-lg border border-border bg-surface"
                            aria-busy={isSearching}
                        >
                            {!isLoading && results.length === 0 && (
                                <div className="flex h-full flex-col items-center justify-center gap-2 px-4 py-6 text-center">
                                    <FontAwesomeIcon icon={faShapes} className="text-2xl text-muted" />
                                    <div className="text-sm text-foreground">{search ? `No template is called “${search}”` : 'No templates yet'}</div>
                                    <Button size="sm" variant="secondary" onPress={() => openNewTemplateDialog(options)}>
                                        <FontAwesomeIcon icon={faPlus} /> Create a new template
                                    </Button>
                                </div>
                            )}
                            {results.length > 0 && (
                                <ListBox
                                    aria-label="Templates"
                                    className={`divide-y divide-border p-0 transition-opacity ${isSearching && !isLoadingMore ? 'opacity-60' : ''}`}
                                    disabledKeys={onCanvasIds}
                                    onAction={(key) => {
                                        const template = results.find((candidate) => candidate.id === key);
                                        if (template) {
                                            pick(template);
                                        }
                                    }}
                                >
                                    {results.map((template) => (
                                        <ListBox.Item
                                            key={template.id}
                                            id={template.id}
                                            textValue={template.label}
                                            // the list clips what leaves a row: the focus ring is drawn inside it
                                            className="rounded-none px-3 data-[focus-visible=true]:bg-surface-secondary data-[focus-visible=true]:ring-inset data-[hovered=true]:bg-surface-secondary"
                                        >
                                            <TemplateResultItem
                                                template={template}
                                                isClassMatch={template.id === classMatch?.id}
                                                isOnCanvas={onCanvasIds.includes(template.id)}
                                            />
                                        </ListBox.Item>
                                    ))}
                                </ListBox>
                            )}
                            {/* rows of an earlier search stay (dimmed) until the new ones arrive; without any, their place is held */}
                            {isLoading && found.length === 0 && (
                                <div
                                    className={`flex flex-col divide-y divide-border ${results.length > 0 ? 'border-t border-border' : ''}`}
                                    aria-label="Loading templates"
                                >
                                    {SKELETON_ROWS.map((row) => (
                                        <div key={row} className="flex items-center gap-4 px-3 py-3">
                                            <div className="flex grow flex-col gap-2">
                                                <Skeleton className="h-4 w-2/5 rounded" />
                                                <Skeleton className="h-3 w-3/5 rounded" />
                                            </div>
                                            <Skeleton className="h-7 w-12 rounded" />
                                        </div>
                                    ))}
                                </div>
                            )}
                            {results.length > 0 && hasMore && (
                                <div className="border-t border-border p-2 text-center">
                                    <Button size="sm" variant="ghost" isPending={isLoadingMore} onPress={() => setSize(size + 1)}>
                                        {isLoadingMore ? 'Loading…' : `Show more (${found.length} of ${total})`}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </Modal.Body>
                    <Modal.Footer className="items-center justify-between">
                        <span className="text-xs text-muted">{total > 0 && `${pluralize('template', total, true)} found`}</span>
                        <Button variant="ghost" onPress={onClose}>
                            Cancel
                        </Button>
                    </Modal.Footer>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
};

export default ExistingTemplateDialog;
