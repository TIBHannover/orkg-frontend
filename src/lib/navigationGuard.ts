/** Asks whether the page may be left; resolves to false to stay. */
export type NavigationGuard = () => Promise<boolean>;

/** Sees a Back/Forward press before the router does; `event.stopImmediatePropagation()` keeps the router out of it. */
export type TraversalGuard = (event: PopStateEvent) => void;

let navigationGuard: NavigationGuard | null = null;
let traversalGuard: TraversalGuard | null = null;
let isInterceptorInstalled = false;

/**
 * Puts the `popstate` listener that hands a Back/Forward press to the page's traversal guard on the window.
 * It has to be there before the Next.js router adds its own: Chromium calls the listeners of the window in
 * the order they were added, capturing or not, so a guard that registers itself when its page mounts would
 * always run after the router has started to leave the page. `src/instrumentation-client.ts` calls this
 * before the app hydrates. (Capturing as well, for the engines that do run capturing listeners first.)
 */
export const installTraversalInterceptor = () => {
    if (isInterceptorInstalled || typeof window === 'undefined') {
        return;
    }
    isInterceptorInstalled = true;
    window.addEventListener('popstate', (event) => traversalGuard?.(event), true);
};

/** Makes `guard` the one that sees Back/Forward presses first (one page at a time); returns the function that removes it. */
export const registerTraversalGuard = (guard: TraversalGuard): (() => void) => {
    // normally a no-op; without the instrumentation file the guard still works where capturing listeners run first
    installTraversalInterceptor();
    traversalGuard = guard;
    return () => {
        if (traversalGuard === guard) {
            traversalGuard = null;
        }
    };
};

/** Makes `guard` the one a navigation made in code has to pass (one page at a time); returns the function that removes it. */
export const registerNavigationGuard = (guard: NavigationGuard): (() => void) => {
    navigationGuard = guard;
    return () => {
        if (navigationGuard === guard) {
            navigationGuard = null;
        }
    };
};

/**
 * Whether a navigation made in code (`router.push`) may go ahead. A page with unsaved work catches link
 * clicks and Back/Forward itself, but it cannot see a `router.push` made by the layout around it (the header
 * search): that caller asks here first. Resolves to true when no page guards itself.
 */
export const confirmNavigation = (): Promise<boolean> => (navigationGuard ? navigationGuard() : Promise.resolve(true));
