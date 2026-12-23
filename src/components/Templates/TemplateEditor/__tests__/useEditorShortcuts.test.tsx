import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import useEditorShortcuts from '@/components/Templates/TemplateEditor/hooks/useEditorShortcuts';
import { fireEvent, screen } from '@/testUtils';

const { save, fitAll } = vi.hoisted(() => ({ save: vi.fn(), fitAll: vi.fn() }));

vi.mock('@/components/Templates/TemplateEditor/hooks/useEditorActions', () => ({ default: () => ({ save }) }));
// the layout needs a React Flow instance, which this page does not have
vi.mock('@/components/Templates/TemplateEditor/hooks/useAutoLayout', () => ({ default: () => ({ fitAll, runLayout: vi.fn() }) }));

const Workspace = () => {
    useEditorShortcuts();
    return (
        <>
            <button type="button">canvas</button>
            <input aria-label="Template label" />
            <div role="dialog">
                <input aria-label="Field of a dialog" />
            </div>
        </>
    );
};

const renderWorkspace = ({ isEditMode = true } = {}) =>
    renderWithEditor(<Workspace />, {
        rootId: 'R1',
        initialTemplates: [rootTemplate],
        graphResolution: 'manual',
        nuqsOptions: { searchParams: isEditMode ? '?isEditMode=true' : '' },
    });

/** Presses a key on `target`; resolves to whether the browser's own handling of the key was prevented. */
const press = (target: Element, init: KeyboardEventInit) => !fireEvent.keyDown(target, init);

describe('useEditorShortcuts', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('saves on Ctrl+S and Cmd+S from the canvas', () => {
        renderWorkspace();
        expect(press(screen.getByRole('button', { name: 'canvas' }), { key: 's', ctrlKey: true })).toBe(true);
        expect(press(screen.getByRole('button', { name: 'canvas' }), { key: 's', metaKey: true })).toBe(true);
        expect(save).toHaveBeenCalledTimes(2);
    });

    it('saves on Ctrl+S while a field has the focus, instead of leaving the key to the browser', () => {
        renderWorkspace();
        expect(press(screen.getByLabelText('Template label'), { key: 's', ctrlKey: true })).toBe(true);
        expect(save).toHaveBeenCalledOnce();
    });

    it('keeps the browser dialog away inside a dialog too, without starting a second save review', () => {
        renderWorkspace();
        expect(press(screen.getByLabelText('Field of a dialog'), { key: 's', ctrlKey: true })).toBe(true);
        expect(save).not.toHaveBeenCalled();
    });

    it('leaves the letter shortcuts to the field that is being typed in', () => {
        renderWorkspace();
        expect(press(screen.getByLabelText('Template label'), { key: 'f' })).toBe(false);
        expect(fitAll).not.toHaveBeenCalled();

        expect(press(screen.getByRole('button', { name: 'canvas' }), { key: 'f' })).toBe(true);
        expect(fitAll).toHaveBeenCalledOnce();
    });

    it('does not save, and leaves Ctrl+S alone, outside edit mode', () => {
        renderWorkspace({ isEditMode: false });
        expect(press(screen.getByRole('button', { name: 'canvas' }), { key: 's', ctrlKey: true })).toBe(false);
        expect(save).not.toHaveBeenCalled();
    });
});
