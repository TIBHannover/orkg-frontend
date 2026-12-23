import { NAMESPACES } from '@/components/Templates/Shacl/helpers/vocabulary';

/** The prefixes of an export, plus `ex:` for what lies outside the ORKG. */
export const PREFIXES = `${Object.entries({ ...NAMESPACES, ex: 'http://example.org/' })
    .map(([prefix, iri]) => `@prefix ${prefix}: <${iri}> .`)
    .join('\n')}\n`;
