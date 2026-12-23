/**
 * Where a floating element (tooltip, popover) opened from `reference` must be portaled.
 *
 * Floating elements go to `document.body` by default. Inside a HeroUI modal or popover that is
 * the wrong place: React Aria makes everything outside the open overlay `inert`, so the floating
 * element ignores the pointer (its buttons cannot be clicked, hovering it closes it), and the
 * overlay outranks it, so it paints behind the overlay's own content (a react-select menu, for
 * instance). Portaling it into the surrounding `[role="dialog"]` keeps it interactive and on top.
 *
 * Outside any dialog this returns `undefined` so `FloatingPortal` falls back to `document.body`.
 * It must never return `null`: to floating-ui, `root={null}` means "no portal node at all", and
 * the floating element is not rendered (not even inline) — that is why every tooltip and popover
 * of the app silently disappeared while this returned `null` here.
 */
const overlayPortalRoot = (reference: Element | null | undefined): HTMLElement | undefined =>
    reference?.closest<HTMLElement>('[role="dialog"]') ?? undefined;

export default overlayPortalRoot;
