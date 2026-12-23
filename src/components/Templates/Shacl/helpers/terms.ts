import { Util } from 'n3';

import { NAMESPACES } from '@/components/Templates/Shacl/helpers/vocabulary';

/** The terms of each namespace: `sh('path')` is the node `sh:path`. They need n3, which `vocabulary` must stay free of. */
export const sh = Util.prefix(NAMESPACES.sh);
export const rdf = Util.prefix(NAMESPACES.rdf);
export const rdfs = Util.prefix(NAMESPACES.rdfs);
export const owl = Util.prefix(NAMESPACES.owl);
export const xsd = Util.prefix(NAMESPACES.xsd);
export const orkgr = Util.prefix(NAMESPACES.orkgr);
export const orkgc = Util.prefix(NAMESPACES.orkgc);
export const orkgp = Util.prefix(NAMESPACES.orkgp);
