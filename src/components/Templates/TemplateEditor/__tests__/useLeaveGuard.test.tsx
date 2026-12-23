import router from 'next-router-mock';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { rootTemplate } from '@/components/Templates/TemplateEditor/__tests__/fixtures';
import renderWithEditor from '@/components/Templates/TemplateEditor/__tests__/renderWithEditor';
import useLeaveGuard from '@/components/Templates/TemplateEditor/hooks/useLeaveGuard';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import { confirmNavigation, installTraversalInterceptor } from '@/lib/navigationGuard';
import { fireEvent, screen, waitFor } from '@/testUtils';

// as in the app (`instrumentation-client.ts`): on the window before any router listens there
installTraversalInterceptor();

const GuardedPage = () => {
    useLeaveGuard();
    const { update } = useTemplateDraft('R1');
    return (
        <div>
            <button type="button" onClick={() => update({ label: 'Renamed' })}>
                rename
            </button>
            {/* a plain anchor: Next.js Link goes through the same click */}
            <a href="/elsewhere">elsewhere</a>
            <a href="/other-tab" target="_blank">
                new tab
            </a>
        </div>
    );
};

const renderGuarded = (draftScope?: string) => {
    router.setCurrentUrl('/templates/R1/edit');
    renderWithEditor(<GuardedPage />, { rootId: 'R1', initialTemplates: [rootTemplate], draftScope });
};

describe('useLeaveGuard', () => {
    it('lets links through while nothing is unsaved', () => {
        renderGuarded();
        const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        screen.getByRole('link', { name: 'elsewhere' }).dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();
    });

    it('asks before an in-app link drops unsaved changes and follows it once confirmed', async () => {
        renderGuarded();
        fireEvent.click(screen.getByRole('button', { name: 'rename' }));

        fireEvent.click(screen.getByRole('link', { name: 'elsewhere' }));
        expect(await screen.findByText('Discard changes?')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
        await waitFor(() => expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument());
        expect(router.asPath).toBe('/templates/R1/edit');

        fireEvent.click(screen.getByRole('link', { name: 'elsewhere' }));
        fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
        await waitFor(() => expect(router.asPath).toBe('/elsewhere'));
    });

    it('promises the changes are kept when the editor parks its drafts', async () => {
        renderGuarded('new:blank');
        fireEvent.click(screen.getByRole('button', { name: 'rename' }));

        fireEvent.click(screen.getByRole('link', { name: 'elsewhere' }));
        expect(await screen.findByText('Leave the editor?')).toBeInTheDocument();
        expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();

        // the dialog has a root of its own: left open, it would hide the page of the next test
        fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
        await waitFor(() => expect(screen.queryByText('Leave the editor?')).not.toBeInTheDocument());
    });

    it('does not hold back a link that opens a new tab', () => {
        renderGuarded();
        fireEvent.click(screen.getByRole('button', { name: 'rename' }));

        const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        screen.getByRole('link', { name: 'new tab' }).dispatchEvent(event);
        expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();
    });

    describe('Back and Forward', () => {
        // Stands in for the Next.js router, which is on the window before the editor mounts. Capturing, so that
        // jsdom calls the listeners in the order they were added, the way Chromium does on the window
        const routerHeard = vi.fn();
        const listenAsRouter = () => window.addEventListener('popstate', routerHeard, true);

        const openEditorAfter = (previousPath: string) => {
            window.history.pushState({}, '', previousPath);
            window.history.pushState({}, '', '/templates/R1/edit');
            listenAsRouter();
            renderGuarded();
        };

        afterEach(() => {
            window.removeEventListener('popstate', routerHeard, true);
            routerHeard.mockClear();
        });

        it('lets a Back press through while nothing is unsaved', async () => {
            openEditorAfter('/templates');
            window.history.back();
            await waitFor(() => expect(routerHeard).toHaveBeenCalledOnce());
            expect(window.location.pathname).toBe('/templates');
            expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();
        });

        it('takes a Back press back and asks first, without the router hearing of it', async () => {
            openEditorAfter('/templates');
            fireEvent.click(screen.getByRole('button', { name: 'rename' }));

            window.history.back();
            expect(await screen.findByText('Discard changes?')).toBeInTheDocument();
            await waitFor(() => expect(window.location.pathname).toBe('/templates/R1/edit'));
            expect(routerHeard).not.toHaveBeenCalled();

            fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
            await waitFor(() => expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument());
            expect(window.location.pathname).toBe('/templates/R1/edit');
            expect(routerHeard).not.toHaveBeenCalled();
        });

        it('makes the Back press again once the user agrees, and then the router handles it', async () => {
            openEditorAfter('/templates');
            fireEvent.click(screen.getByRole('button', { name: 'rename' }));

            window.history.back();
            fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));

            await waitFor(() => expect(routerHeard).toHaveBeenCalledOnce());
            expect(window.location.pathname).toBe('/templates');
        });

        describe('with the Navigation API', () => {
            type Entry = { key: string };
            const navigation = {
                currentEntry: { key: 'editor' } as Entry,
                traverseTo: vi.fn((key: string) => {
                    void key;
                    return { committed: Promise.resolve(), finished: Promise.resolve() };
                }),
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            };
            /** The browser arriving on an entry: by a press of the user, or by a traversal the guard asked for. */
            const arriveOn = (key: string) => {
                navigation.currentEntry = { key };
                window.dispatchEvent(new PopStateEvent('popstate'));
            };

            afterEach(() => {
                delete (window as unknown as { navigation?: unknown }).navigation;
                navigation.currentEntry = { key: 'editor' };
                navigation.traverseTo.mockClear();
            });

            const renderOnEditorEntry = () => {
                (window as unknown as { navigation?: unknown }).navigation = navigation;
                listenAsRouter();
                renderGuarded();
                fireEvent.click(screen.getByRole('button', { name: 'rename' }));
            };

            it('returns to the entry of the editor, whichever way and however far the user went', async () => {
                renderOnEditorEntry();

                arriveOn('two-back');
                expect(navigation.traverseTo).toHaveBeenLastCalledWith('editor');
                expect(await screen.findByText('Discard changes?')).toBeInTheDocument();

                // a second press while the first is still being taken back: back to the editor again, one dialog
                arriveOn('three-back');
                expect(navigation.traverseTo).toHaveBeenCalledTimes(2);
                expect(navigation.traverseTo).toHaveBeenLastCalledWith('editor');
                arriveOn('editor');
                expect(screen.getAllByText('Discard changes?')).toHaveLength(1);
                expect(routerHeard).not.toHaveBeenCalled();

                // agreed: on to where the first press was going
                fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
                await waitFor(() => expect(navigation.traverseTo).toHaveBeenLastCalledWith('two-back'));
                arriveOn('two-back');
                expect(routerHeard).toHaveBeenCalledOnce();
            });
        });
    });

    describe('a navigation made in code', () => {
        it('is asked for while the editor has unsaved changes, and goes ahead otherwise', async () => {
            renderGuarded();
            await expect(confirmNavigation()).resolves.toBe(true);

            fireEvent.click(screen.getByRole('button', { name: 'rename' }));
            const stays = confirmNavigation();
            fireEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
            await expect(stays).resolves.toBe(false);

            const leaves = confirmNavigation();
            fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }));
            await expect(leaves).resolves.toBe(true);
        });

        it('is no longer asked for once the editor is gone', async () => {
            router.setCurrentUrl('/templates/R1/edit');
            const { unmount } = renderWithEditor(<GuardedPage />, { rootId: 'R1', initialTemplates: [rootTemplate] });
            fireEvent.click(screen.getByRole('button', { name: 'rename' }));
            unmount();
            await expect(confirmNavigation()).resolves.toBe(true);
        });
    });
});
