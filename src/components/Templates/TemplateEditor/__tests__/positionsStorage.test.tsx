import { beforeEach, describe, expect, it } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import useTemplateEditor from '@/components/Templates/TemplateEditor/hooks/useTemplateEditor';
import { TEMPLATE_EDITOR_POSITIONS_KEY } from '@/constants/localStorageKeys';
import { fireEvent, screen, waitFor } from '@/testUtils';

const KEY = `${TEMPLATE_EDITOR_POSITIONS_KEY}.${rootTemplate.id}`;

/** Stands in for the canvas: an automatic layout and a card put somewhere by hand. */
const Probe = () => {
    const { dispatch, state, rootId } = useTemplateEditor();
    return (
        <>
            <output data-testid="auto">{String(state.ui.isAutoArranged)}</output>
            <output data-testid="x">{state.ui.positions[rootId]?.x ?? ''}</output>
            <button type="button" onClick={() => dispatch({ type: 'ui/setPositions', positions: { [rootId]: { x: 1, y: 2 } }, isAutoLayout: true })}>
                auto layout
            </button>
            <button type="button" onClick={() => dispatch({ type: 'ui/setPositions', positions: { [rootId]: { x: 300, y: 40 } } })}>
                drag
            </button>
        </>
    );
};

const renderProbe = () => renderWithEditor(<Probe />, { rootId: rootTemplate.id, initialTemplates: [rootTemplate], graphResolution: 'manual' });

const stored = () => window.localStorage.getItem(KEY);
/** Longer than the debounce of the write. */
const settle = () =>
    new Promise((resolve) => {
        setTimeout(resolve, 400);
    });

describe('remembered canvas positions', () => {
    beforeEach(() => {
        window.localStorage.clear();
    });

    it('does not remember an automatic layout, so the next visit lays the diagram out again', async () => {
        const { unmount } = renderProbe();
        fireEvent.click(screen.getByRole('button', { name: 'auto layout' }));
        expect(screen.getByTestId('x')).toHaveTextContent('1');
        await settle();
        expect(stored()).toBeNull();
        unmount();

        renderProbe();
        expect(screen.getByTestId('auto')).toHaveTextContent('true');
        expect(screen.getByTestId('x')).toHaveTextContent('');
    });

    it('remembers an arrangement made by hand and opens with it', async () => {
        const { unmount } = renderProbe();
        fireEvent.click(screen.getByRole('button', { name: 'drag' }));
        await waitFor(() => expect(stored()).toBe(JSON.stringify({ [rootTemplate.id]: { x: 300, y: 40 } })));
        unmount();

        renderProbe();
        expect(screen.getByTestId('auto')).toHaveTextContent('false');
        expect(screen.getByTestId('x')).toHaveTextContent('300');
    });

    it('forgets the remembered arrangement once the diagram is laid out automatically again', async () => {
        renderProbe();
        fireEvent.click(screen.getByRole('button', { name: 'drag' }));
        await waitFor(() => expect(stored()).not.toBeNull());

        fireEvent.click(screen.getByRole('button', { name: 'auto layout' }));
        await waitFor(() => expect(stored()).toBeNull());
    });
});
