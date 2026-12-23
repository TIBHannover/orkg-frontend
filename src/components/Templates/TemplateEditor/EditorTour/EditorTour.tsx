'use client';

import { FC, useMemo } from 'react';
import type { Step } from 'react-joyride';

import useEditorDispatch from '@/components/Templates/TemplateEditor/hooks/useEditorDispatch';
import Tour from '@/components/Tour/Tour';

type EditorTourProps = {
    /** The tour runs (the first visit) once the canvas is ready. */
    run: boolean;
    /** Marks the tour as seen and stops it. */
    onStop: () => void;
};

/**
 * The guided tour of the template editor: the canvas, the wire, the inspector and saving. It
 * shows itself once on the first visit to a full-page editor and reopens from the toolbar's
 * "Take the tour" button. The Diagram tab shows no tour: it only views.
 */
const EditorTour: FC<EditorTourProps> = ({ run, onStop }) => {
    const { dispatch } = useEditorDispatch();

    const steps = useMemo<Step[]>(
        () => [
            {
                target: '[data-testid="template-workspace"]',
                placement: 'center',
                title: 'The template editor',
                content: (
                    <>
                        A <strong>template</strong> describes the structure of one kind of resource: which properties it has, what values they accept
                        and how many. Build it here on the canvas and in the inspector - nothing is stored until you press <strong>Save</strong>.
                    </>
                ),
            },
            {
                target: '[data-tour="template-node-root"]',
                placement: 'right',
                title: 'A template, as a card',
                content: (
                    <>
                        One card per template: its label and target class, then its properties with their type (L literal, C class, R resource) and
                        cardinality. Click a card or a row to select it, drag the header to arrange the canvas, right-click for more actions.
                    </>
                ),
            },
            {
                target: '[data-tour="add-property"]',
                placement: 'right',
                title: 'Add a property',
                content: (
                    <>
                        Add a property at the bottom of a card. Pick an existing property from the suggestions or type a new name - a property created
                        here is stored when you save.
                    </>
                ),
            },
            {
                // a fresh draft may have no class-range row yet: point at the card instead
                target: () => document.querySelector('[data-tour="property-handle"]') ?? document.querySelector('[data-tour="template-node-root"]'),
                placement: 'right',
                title: 'Wire up a nested template',
                content: (
                    <>
                        The dot at the right edge of a class-range row is a wire. Drag it onto <strong>empty canvas</strong> to create or link a
                        template for the values, or onto the <strong>left edge of another template</strong> to use that template as the type.
                    </>
                ),
            },
            {
                target: '[data-tour="inspector"]',
                placement: 'left',
                title: 'The inspector',
                content: (
                    <>
                        The inspector edits what is selected: the template's name, description, target class and research fields, or a property's
                        type, cardinality and constraints. With nothing selected it lists the templates on the canvas. The canvas and the inspector
                        show the same template: a change in one appears in the other.
                    </>
                ),
                before: () => {
                    dispatch({ type: 'ui/setInspectorOpen', value: true });
                    return Promise.resolve();
                },
            },
            {
                target: '[data-tour="history"]',
                placement: 'bottom',
                title: 'Undo and redo',
                content: (
                    <>
                        Step back and forth through the edits made since the last save, also with Ctrl+Z / ⌘Z and Ctrl+Shift+Z / ⇧⌘Z. Moving cards
                        around the canvas is not an edit, so it is not undone.
                    </>
                ),
            },
            {
                target: '[data-tour="problems"]',
                placement: 'bottom',
                title: 'Validation',
                content: <>Validation problems collect here - pick one to jump to the template or property it is about.</>,
            },
            {
                target: '[data-tour="save"]',
                placement: 'bottom',
                title: 'Save',
                content: (
                    <>
                        Save (Ctrl+S / ⌘S) first shows what will be stored, then writes it. The <strong>Back</strong> link leaves the editor and asks
                        first while changes are unsaved.
                    </>
                ),
            },
            {
                target: '[data-tour="tour-button"]',
                placement: 'bottom',
                title: 'That is the tour',
                content: <>Reopen this tour any time with this button.</>,
            },
        ],
        [dispatch],
    );

    return <Tour steps={steps} run={run} onStop={onStop} />;
};

export default EditorTour;
