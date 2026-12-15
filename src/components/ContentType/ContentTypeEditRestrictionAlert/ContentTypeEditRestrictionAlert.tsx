import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Alert } from '@heroui/react';
import Link from 'next/link';

import { ContentTypeEditRestriction } from '@/helpers/contentTypeEditing';

type ContentTypeEditRestrictionAlertProps = {
    restriction: ContentTypeEditRestriction;
    className?: string;
};

const ContentTypeEditRestrictionAlert = ({ restriction, className }: ContentTypeEditRestrictionAlertProps) => (
    <Alert status="warning" className={className}>
        <Alert.Indicator />
        <Alert.Content>
            <Alert.Title>This {restriction.typeLabel} cannot be edited here</Alert.Title>
            <Alert.Description>
                A {restriction.typeLabel} and its statements are managed{' '}
                {restriction.href ? 'on its dedicated page' : 'by the content type it belongs to'}.
                {restriction.href && (
                    <Link href={restriction.href} className="text-secondary underline inline-flex items-center gap-1 ms-1">
                        Go to the {restriction.typeLabel} page
                        <FontAwesomeIcon icon={faArrowRight} />
                    </Link>
                )}
            </Alert.Description>
        </Alert.Content>
    </Alert>
);

export default ContentTypeEditRestrictionAlert;
