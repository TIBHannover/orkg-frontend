import { Alert, Chip } from '@heroui/react';
import Link from 'next/link';
import pluralize from 'pluralize';
import { FC } from 'react';

import type { EntityRef } from '@/components/Templates/TemplateEditor/helpers/types';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type NoProposalsAlertProps = {
    noun: string;
    /** The templates that already describe the analysed resource. */
    appliedTemplates: EntityRef[];
};

/** Why there is nothing to propose: every property is already described, or there is nothing to describe. */
const NoProposalsAlert: FC<NoProposalsAlertProps> = ({ noun, appliedTemplates }) =>
    appliedTemplates.length > 0 ? (
        <Alert status="success">
            <Alert.Indicator />
            <Alert.Content>
                <Alert.Title>Every property of this {noun} is already described by a template</Alert.Title>
                <Alert.Description className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span>Applied {pluralize('template', appliedTemplates.length)}:</span>
                    {appliedTemplates.map((template) => (
                        <Chip key={template.id} size="sm" variant="soft" color="success">
                            <Link href={reverse(ROUTES.TEMPLATE, { id: template.id })} target="_blank" rel="noreferrer" className="text-inherit">
                                {template.label}
                            </Link>
                        </Chip>
                    ))}
                </Alert.Description>
            </Alert.Content>
        </Alert>
    ) : (
        <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
                <Alert.Title>This {noun} has no properties to build a template from</Alert.Title>
                <Alert.Description>Describe it first: its properties and their values are what a template is made of.</Alert.Description>
            </Alert.Content>
        </Alert>
    );

export default NoProposalsAlert;
