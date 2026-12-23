import { Accordion, Alert, Chip } from '@heroui/react';
import Link from 'next/link';
import pluralize from 'pluralize';
import { ComponentProps, FC, memo, ReactNode } from 'react';

import ShapeSummary from '@/app/templates/ImportSHACL/ShapeSummary/ShapeSummary';
import { type ResolvedShape, shapeStatus } from '@/components/Templates/Shacl/helpers/resolveShapes';
import OverviewPropertyTable from '@/components/Templates/Tabs/Overview/OverviewPropertyTable/OverviewPropertyTable';
import type { SaveOutcome } from '@/components/Templates/TemplateEditor/helpers/persistDrafts';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';

type ShapeReviewProps = {
    shape: ResolvedShape;
    /** The template the shape became, once it is imported. */
    imported?: SaveOutcome;
    /** Why the last import did not store it. */
    error?: string;
};

type Badge = { label: string; color: ComponentProps<typeof Chip>['color'] };

type Notice = { key: string; status: ComponentProps<typeof Alert>['status']; title?: string; body: ReactNode };

const badgeOf = ({ shape, imported, error }: ShapeReviewProps): Badge => {
    if (imported) {
        return { label: 'Imported', color: 'success' };
    }
    if (error) {
        return { label: 'Failed', color: 'danger' };
    }
    const status = shapeStatus(shape);
    if (status === 'existing') {
        return { label: 'Skipped', color: 'default' };
    }
    return status === 'invalid' ? { label: 'Cannot be imported', color: 'warning' } : { label: 'New', color: 'accent' };
};

/** One message as a sentence, several as a list. */
const messageList = (messages: string[]): ReactNode =>
    messages.length === 1 ? (
        messages[0]
    ) : (
        <ul className="m-0 list-disc pl-5">
            {messages.map((message) => (
                <li key={message}>{message}</li>
            ))}
        </ul>
    );

/** What there is to say about a shape: the outcome of its import first, then what stands in its way, then what it lost. */
const noticesOf = ({ shape, imported, error }: ShapeReviewProps): Notice[] => {
    const { draft, existingTemplate, problems, warnings } = shape;
    const notices: Notice[] = [];
    if (imported) {
        notices.push({
            key: 'imported',
            status: 'success',
            body: (
                <>
                    Imported as the template <Link href={reverse(ROUTES.TEMPLATE, { id: imported.id })}>{getTemplateLabel(draft)}</Link>.
                </>
            ),
        });
    }
    if (error) {
        notices.push({ key: 'error', status: 'danger', title: 'The template could not be created', body: error });
    }
    if (existingTemplate) {
        notices.push({
            key: 'existing',
            status: 'default',
            body: (
                <>
                    The class {draft.targetClass?.label} is already described by the template{' '}
                    <Link href={reverse(ROUTES.TEMPLATE, { id: existingTemplate.id })} target="_blank">
                        {existingTemplate.label}
                    </Link>
                    . A class has one template, so this shape is not imported.
                </>
            ),
        });
    } else if (problems.length > 0) {
        notices.push({ key: 'problems', status: 'warning', title: 'This shape cannot be imported as it is', body: messageList(problems) });
    }
    if (warnings.length > 0) {
        notices.push({ key: 'warnings', status: 'default', title: 'Not everything in this shape fits a template', body: messageList(warnings) });
    }
    return notices;
};

/** One shape of the file, for review before the import and with its outcome after it. Rendered inside an `Accordion`. */
const ShapeReview: FC<ShapeReviewProps> = ({ shape, imported, error }) => {
    const { draft } = shape;
    const badge = badgeOf({ shape, imported, error });

    return (
        <Accordion.Item id={draft.id}>
            <Accordion.Heading>
                <Accordion.Trigger className="bg-surface-secondary text-surface-secondary-foreground hover:bg-surface-tertiary data-[expanded]:bg-surface-tertiary px-4 py-3">
                    <div className="grow flex items-center gap-2 text-left">
                        <Chip color={badge.color} size="sm">
                            {badge.label}
                        </Chip>
                        <span className="grow font-medium">{getTemplateLabel(draft)}</span>
                        <Chip color="default" size="sm" variant="soft">
                            {pluralize('property', draft.properties.length, true)}
                        </Chip>
                    </div>
                    <Accordion.Indicator />
                </Accordion.Trigger>
            </Accordion.Heading>
            <Accordion.Panel>
                <Accordion.Body className="bg-surface text-surface-foreground p-4 flex flex-col gap-4">
                    {noticesOf({ shape, imported, error }).map(({ key, status, title, body }) => (
                        <Alert key={key} status={status}>
                            <Alert.Indicator />
                            <Alert.Content>
                                {title && <Alert.Title>{title}</Alert.Title>}
                                <Alert.Description>{body}</Alert.Description>
                            </Alert.Content>
                        </Alert>
                    ))}
                    <ShapeSummary draft={draft} />
                    {draft.properties.length > 0 && <OverviewPropertyTable properties={draft.properties} />}
                </Accordion.Body>
            </Accordion.Panel>
        </Accordion.Item>
    );
};

// the page renders again on every step of an import; a shape that did not change need not
export default memo(ShapeReview);
