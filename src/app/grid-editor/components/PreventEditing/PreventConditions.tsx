import { faArrowRight, faExternalLinkAlt } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { env } from '@orkg/runtime-env';
import Link from 'next/link';

import { CLASSES } from '@/constants/graphSettings';
import getContentTypeEditRestriction from '@/helpers/contentTypeEditing';
import { Thing } from '@/services/backend/things';

export type PreventEditCase = {
    condition: (resource: Thing) => boolean;
    message: (resource: Thing) => React.ReactNode;
    warningOnEdit?: React.ReactNode;
};

const PREVENT_EDIT_CASES: PreventEditCase[] = [
    {
        condition: (entity: Thing) => env('NEXT_PUBLIC_PWC_USER_ID') === entity.createdBy,
        message: (entity: Thing) => (
            <>
                This resource was imported from an external source and our provenance feature is in active development, and due to that, this resource
                cannot be edited. Meanwhile, you can visit{' '}
                <a
                    href={entity.label ? `https://paperswithcode.com/search?q_meta=&q_type=&q=${entity.label}` : 'https://paperswithcode.com/'}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    paperswithcode <FontAwesomeIcon icon={faExternalLinkAlt} className="mr-1" />
                </a>{' '}
                website to suggest changes.
            </>
        ),
    },
    {
        condition: (entity: Thing) => 'classes' in entity && entity.classes.includes(CLASSES.RESEARCH_FIELD),
        message: (entity: Thing) => (
            <>
                This resource can not be edited. Please visit the{' '}
                <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://orkg.org/help-center/article/w71ls57hqezfuv1pqmdfi3pr/ORKG_Research_fields_taxonomy"
                >
                    ORKG help center
                </a>{' '}
                if you have any suggestions to improve the research fields taxonomy.
            </>
        ),
    },
    {
        condition: (entity: Thing) => !!getContentTypeEditRestriction(entity),
        message: (entity: Thing) => {
            const restriction = getContentTypeEditRestriction(entity);
            return (
                <>
                    This {restriction?.typeLabel} can not be edited here.{' '}
                    {restriction?.href ? (
                        <Link href={restriction.href} className="inline-flex items-center gap-1">
                            Go to the {restriction.typeLabel} page
                            <FontAwesomeIcon icon={faArrowRight} />
                        </Link>
                    ) : (
                        <>It is managed by the content type it belongs to.</>
                    )}
                </>
            );
        },
    },
    {
        condition: (entity: Thing) => 'classes' in entity && entity.classes.includes(CLASSES.LIST),
        message: (entity: Thing) => <>This resource can not be edited because it is a list.</>,
    },
];

const getPreventEditCase = (entity: Thing) => {
    for (const preventCase of PREVENT_EDIT_CASES) {
        const resultCondition = preventCase.condition(entity);
        if (resultCondition) {
            return preventCase;
        }
    }
    return null;
};

export default getPreventEditCase;
