import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import Confirm from '@/components/Confirmation/Confirmation';
import useEditorStore from '@/components/Templates/TemplateEditor/hooks/useEditorStore';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import { selectIsDirty } from '@/components/Templates/TemplateEditor/TemplateEditorProvider/editorStore';
import { registerNavigationGuard, registerTraversalGuard } from '@/lib/navigationGuard';
import { isModifiedClickEvent } from '@/utilsTyped';

/** Only an editor that parks its drafts (`/templates/new`) may promise the changes are still there afterwards. */
const confirmLeave = (isPersisted: boolean) =>
    Confirm({
        title: isPersisted ? 'Leave the editor?' : 'Discard changes?',
        message: isPersisted
            ? 'You have unsaved changes. They are kept in this browser, so you can come back and pick them up later.'
            : 'You have unsaved changes. If you leave the editor now, your changes will be lost.',
        proceedLabel: isPersisted ? 'Leave' : 'Discard changes',
        cancelLabel: 'Keep editing',
    });

/** The in-app destination of a click, or null when the click leaves the page some other way (new tab, download, another site). */
const internalDestination = (event: MouseEvent): URL | null => {
    if (event.defaultPrevented || isModifiedClickEvent(event)) {
        return null;
    }
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement) || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) {
        return null;
    }
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) {
        return null;
    }
    const isSamePage = url.pathname === window.location.pathname && url.search === window.location.search;
    return isSamePage ? null : url;
};

/** The part of the Navigation API the guard uses; TypeScript's DOM library does not describe it yet. */
type NavigationApi = EventTarget & {
    currentEntry: { key: string } | null;
    traverseTo: (key: string) => { committed: Promise<unknown>; finished: Promise<unknown> };
};

/** How the guard takes a Back/Forward press back. `undo` returns the function that makes the same move again. */
type HistoryAnchor = {
    /** Whether a `popstate` is the guard's own way back onto the editor's entry. */
    isReturn: () => boolean;
    undo: () => () => void;
    dispose: () => void;
};

/**
 * Remembers the history entry the editor is on. With the Navigation API the entries have keys, so the
 * way back and the way on are absolute and a second press while the first is being undone cannot
 * confuse them. Without it the entries cannot be told apart and a Back is assumed.
 */
const createHistoryAnchor = (): HistoryAnchor => {
    const { navigation } = window as unknown as { navigation?: NavigationApi };
    if (navigation?.currentEntry) {
        let homeKey = navigation.currentEntry.key;
        const traverseTo = (key: string) => {
            // an interrupted traversal rejects both; the next `popstate` settles where the browser ended up
            const { committed, finished } = navigation.traverseTo(key);
            committed.catch(() => {});
            finished.catch(() => {});
        };
        // a push made while the editor stays open moves the editor onto a new entry (a replace keeps the key of its entry)
        const onEntryChange = (event: Event) => {
            if ((event as Event & { navigationType?: string }).navigationType === 'push' && navigation.currentEntry) {
                homeKey = navigation.currentEntry.key;
            }
        };
        navigation.addEventListener('currententrychange', onEntryChange);
        return {
            isReturn: () => navigation.currentEntry?.key === homeKey,
            undo: () => {
                const destinationKey = navigation.currentEntry?.key;
                traverseTo(homeKey);
                return () => {
                    if (destinationKey) {
                        traverseTo(destinationKey);
                    }
                };
            },
            dispose: () => navigation.removeEventListener('currententrychange', onEntryChange),
        };
    }
    let isUndoing = false;
    return {
        isReturn: () => {
            const wasUndoing = isUndoing;
            isUndoing = false;
            return wasUndoing;
        },
        undo: () => {
            isUndoing = true;
            window.history.go(1);
            return () => window.history.go(-1);
        },
        dispose: () => {},
    };
};

/**
 * Asks before the editor is left with unsaved drafts, whichever way the user leaves it inside the app.
 * `beforeunload` (`TemplateEditorProvider`) only covers reloads and other sites; here:
 *
 * - **A link**: the click is caught in the capture phase, before Next.js `Link` handles it, and replayed once the user agrees.
 * - **Back/Forward**: the browser has already moved when `popstate` fires and the move cannot be cancelled, so
 *   it is undone and made again once the user agrees. The Next.js router must not hear of the first move:
 *   the guard is handed the event by the interceptor of `navigationGuard`, which is on the window before the router.
 * - **A `router.push` by the layout** (the header search): that caller asks through `confirmNavigation`.
 */
const useLeaveGuard = () => {
    const store = useEditorStore();
    const { isPersisted } = useTemplateEditorStatus();
    const router = useRouter();

    useEffect(() => {
        const isDirty = () => selectIsDirty(store.getSnapshot());

        const onClick = (event: MouseEvent) => {
            if (!isDirty()) {
                return;
            }
            const destination = internalDestination(event);
            if (!destination) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            confirmLeave(isPersisted).then((confirmed) => {
                if (confirmed) {
                    router.push(`${destination.pathname}${destination.search}${destination.hash}`);
                }
            });
        };

        const anchor = createHistoryAnchor();
        // the user agreed to leave: the move made for them goes through to the router
        let isLeaving = false;
        let isAsking = false;

        const onPopState = (event: PopStateEvent) => {
            if (isLeaving) {
                isLeaving = false;
                return;
            }
            if (anchor.isReturn()) {
                event.stopImmediatePropagation();
                return;
            }
            if (!isDirty()) {
                return;
            }
            // keep the router out of it: for the app the editor never left
            event.stopImmediatePropagation();
            const leave = anchor.undo();
            if (isAsking) {
                return;
            }
            isAsking = true;
            confirmLeave(isPersisted).then((confirmed) => {
                isAsking = false;
                if (confirmed) {
                    isLeaving = true;
                    leave();
                }
            });
        };

        const unregisterNavigation = registerNavigationGuard(() => (isDirty() ? confirmLeave(isPersisted) : Promise.resolve(true)));
        const unregisterTraversal = registerTraversalGuard(onPopState);
        document.addEventListener('click', onClick, true);
        return () => {
            unregisterNavigation();
            unregisterTraversal();
            anchor.dispose();
            document.removeEventListener('click', onClick, true);
        };
    }, [store, router, isPersisted]);
};

export default useLeaveGuard;
