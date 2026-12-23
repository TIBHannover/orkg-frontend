import { isDatatypeId, XSD_NAME_BY_DATATYPE_ID } from '@/components/Templates/TemplateEditor/helpers/rangeHelpers';
import { CLASSES } from '@/constants/graphSettings';

/** The namespaces of a SHACL file, by the prefix an export gives them. The ORKG ones are the same on every ORKG instance. */
export const NAMESPACES = {
    sh: 'http://www.w3.org/ns/shacl#',
    rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
    rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
    owl: 'http://www.w3.org/2002/07/owl#',
    xsd: 'http://www.w3.org/2001/XMLSchema#',
    orkgr: 'http://orkg.org/orkg/resource/',
    orkgc: 'http://orkg.org/orkg/class/',
    orkgp: 'http://orkg.org/orkg/predicate/',
} as const;

/** An export is Turtle; an import also reads the `.n3` files of earlier exports and N-Triples. */
export const SHACL_FILE = { extension: 'ttl', mimeType: 'text/turtle' } as const;

export const SHACL_ACCEPT = {
    'text/turtle': ['.ttl'],
    'text/n3': ['.n3'],
    'application/n-triples': ['.nt'],
};

/** XSD datatypes without an ORKG class of their own, read as the closest one. Never written. */
const XSD_ALIASES: Record<string, string> = {
    double: CLASSES.FLOAT,
};

const DATATYPE_ID_BY_XSD_IRI = new Map<string, string>([
    ...Object.entries(XSD_NAME_BY_DATATYPE_ID).map(([id, name]): [string, string] => [`${NAMESPACES.xsd}${name}`, id]),
    ...Object.entries(XSD_ALIASES).map(([name, id]): [string, string] => [`${NAMESPACES.xsd}${name}`, id]),
]);

/** The XSD IRI of an ORKG literal class, or null for a class that is no datatype. */
export const xsdIriOf = (datatypeId: string): string | null => {
    const name = XSD_NAME_BY_DATATYPE_ID[datatypeId];
    return name ? `${NAMESPACES.xsd}${name}` : null;
};

type OrkgEntityKind = 'class' | 'predicate' | 'resource';

/** An IRI may carry what is no valid percent-encoding; it is then read as it is written. */
const decode = (value: string): string => {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
};

const ORKG_IRI = /^https?:\/\/(?:[\w-]+\.)*orkg\.org\/orkg\/(class|predicate|resource)\/([^/#?]+)$/;

/** The ORKG id an IRI of the ORKG namespace carries, or null for any other IRI. */
export const orkgIdOf = (iri: string, kind: OrkgEntityKind): string | null => {
    const match = ORKG_IRI.exec(iri);
    return match && match[1] === kind ? decode(match[2]) : null;
};

/**
 * The ORKG literal class an IRI names: an XSD datatype, or the ORKG class of one (how exports named
 * datatypes before they were written as XSD).
 */
export const datatypeIdOf = (iri: string): string | null => {
    const byXsd = DATATYPE_ID_BY_XSD_IRI.get(iri);
    if (byXsd) {
        return byXsd;
    }
    const classId = orkgIdOf(iri, 'class');
    return classId && isDatatypeId(classId) ? classId : null;
};

/** What follows the last `#` or `/` of an IRI: the name a file without labels gives an entity. */
export const localName = (iri: string): string =>
    decode(
        iri
            .replace(/[#/]+$/, '')
            .split(/[#/]/)
            .pop() ?? iri,
    );
