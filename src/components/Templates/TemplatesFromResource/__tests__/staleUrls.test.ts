import { describe, expect, it } from 'vitest';

import { isStaleAfterSave } from '@/components/Templates/TemplatesFromResource/staleUrls';
import { classesUrl } from '@/services/backend/classes';
import { resourcesUrl } from '@/services/backend/resources';
import { statementsUrl } from '@/services/backend/statements';
import { templatesUrl } from '@/services/backend/templates';
import { thingsUrl } from '@/services/backend/things';

describe('isStaleAfterSave', () => {
    it('matches the lookups a saved template can change', () => {
        expect(isStaleAfterSave(['R1', resourcesUrl, 'getResource'])).toBe(true);
        expect(isStaleAfterSave(['R1', thingsUrl, 'getThing'])).toBe(true);
        expect(isStaleAfterSave([{ subjectId: 'R1' }, statementsUrl, 'getStatements'])).toBe(true);
    });

    it('keeps the analysis the extract page still shows', () => {
        expect(isStaleAfterSave([{ id: 'R1', maxDepth: 3 }, statementsUrl, 'loadExtractionSource'])).toBe(false);
    });

    it('leaves the template caches to the save itself', () => {
        expect(isStaleAfterSave([{ targetClass: 'C1', size: 1 }, templatesUrl, 'getTemplates'])).toBe(false);
        expect(isStaleAfterSave(['R1', templatesUrl, 'getTemplate'])).toBe(false);
    });

    it('ignores other caches and keys that are not tuples', () => {
        expect(isStaleAfterSave(['C1', classesUrl, 'getClassById'])).toBe(false);
        expect(isStaleAfterSave('some-string-key')).toBe(false);
        expect(isStaleAfterSave(null)).toBe(false);
    });
});
