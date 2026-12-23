import { installTraversalInterceptor } from '@/lib/navigationGuard';

// Runs before the app hydrates, so before the Next.js router listens for Back/Forward: a page with unsaved
// work (the template editor) can then hold such a press back before the router acts on it.
installTraversalInterceptor();
