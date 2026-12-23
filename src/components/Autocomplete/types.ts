import { Thing } from '@/services/backend/things';
import type { EntityType, Node } from '@/services/backend/types';

export type AdditionalType = {
    page: number;
};

export type AutocompleteSource = 'ols-api' | 'orkg' | 'wikidata' | 'geonames';

export type Ontology = {
    id: string;
    label: string;
    // Used for badges
    shortLabel: string;
    uri?: string;
    description?: string;
    external: boolean;
    source: AutocompleteSource;
};

export type OntologyTerm = Ontology & {
    ontology: string;
    shortLabel: string;
    tooltipData: { property: string; value: string | null }[];
};

export type OptionType = Node & {
    __isNew__?: boolean;
    description?: string | null;
    isRecommended?: boolean;
    isFixed?: boolean;
    classes?: string[];
    tooltipData?: { property: string; value: string | null }[];
    // Statements to import
    statements?: { predicate: string; value: { label: string; _class?: string; datatype?: string } }[];
    // Used to generate the id while importing the option
    ontology?: string;
    _class?: EntityType | null;
    // The uri of the option (if it's external provide the url of the resource in the external service)
    uri?: string | null;
    // To indicate whether the option is loaded from orkg knowledge graph or some external service
    external?: boolean;
    source?: AutocompleteSource;
    hideLink?: boolean;
} & Omit<Partial<Thing>, 'id' | 'label'>;

export type ExternalServiceResponse = { options: OptionType[]; hasMore: boolean };

export type OptionsSettings = {
    entityType: EntityType;
    baseClass?: string;
    includeClasses?: string[];
    excludeClasses?: string[];
    enableExternalSources?: boolean;
    additionalOptions?: OptionType[];
};

export type AutocompleteProps = {
    allowCreate: boolean;
    defaultValueId?: string | string[];
    onOntologySelectorModalStatusChange?: (v: boolean) => void;
    onEffectiveBaseClassChange?: (effectiveBaseClass: string | undefined) => void;
    fixedOptions?: string[];
    /**
     * Hands an option of an external source to `onChange` as it is (`external: true`) instead of importing it
     * first. For callers that store nothing before their own save and import the option then.
     */
    deferExternalImport?: boolean;
} & OptionsSettings;
