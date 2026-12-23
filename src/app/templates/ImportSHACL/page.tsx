'use client';

import { faQuestionCircle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Accordion, Alert, Button } from '@heroui/react';
import { countBy } from 'lodash';
import Link from 'next/link';
import pluralize from 'pluralize';
import { useEffect } from 'react';

import FileDropzone from '@/app/templates/ImportSHACL/FileDropzone/FileDropzone';
import ShapeReview from '@/app/templates/ImportSHACL/ShapeReview/ShapeReview';
import TemplateCard from '@/components/Cards/TemplateCard/TemplateCard';
import Tooltip from '@/components/FloatingUI/Tooltip';
import StepContainer from '@/components/StepContainer';
import { shapeStatus } from '@/components/Templates/Shacl/helpers/resolveShapes';
import useImportSHACL, { shapesToImport } from '@/components/Templates/Shacl/hooks/useImportSHACL';
import { collectPendingEntities } from '@/components/Templates/TemplateEditor/helpers/pendingEntities';
import { getTemplateLabel } from '@/components/Templates/TemplateEditor/helpers/toTemplateDraft';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import requireAuthentication from '@/requireAuthentication';

const HELP_URL = 'https://orkg.org/help-center/article/ym4v9ettnkxr5wminiyedzk6/Import_SHACL_shapes_in_ORKG';

const LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** What importing the remaining shapes creates, in a sentence. */
const describeImport = (templates: number, classes: number, properties: number): string =>
    `Importing creates ${LIST.format([
        pluralize('template', templates, true),
        ...(classes > 0 ? [pluralize('class', classes, true)] : []),
        ...(properties > 0 ? [pluralize('property', properties, true)] : []),
    ])}.`;

const ImportSHACL = () => {
    const { data, readError, isReading, isImporting, read, reset, importShapes } = useImportSHACL();

    useEffect(() => {
        document.title = 'Import SHACL - ORKG';
    }, []);

    const shapes = data?.shapes ?? [];
    const remaining = data ? shapesToImport(data) : [];
    const imported = shapes.flatMap((shape) => {
        const result = data?.imported[shape.draft.id];
        return result ? [{ shape, result }] : [];
    });
    const hasFailures = !!data && Object.keys(data.errors).length > 0;
    const counts = countBy(shapes, shapeStatus);
    const newEntities = countBy(collectPendingEntities(remaining.map((shape) => shape.draft)), (entity) => entity.pending.kind);

    return (
        <>
            <StepContainer
                active
                bottomLine
                step="1"
                title={
                    <>
                        Import SHACL
                        <Tooltip content="Open help center">
                            <span className="ml-4">
                                <a href={HELP_URL} target="_blank" rel="noopener noreferrer" aria-label="Open help center">
                                    <FontAwesomeIcon icon={faQuestionCircle} className="p-0 text-[22px] leading-none text-secondary" />
                                </a>
                            </span>
                        </Tooltip>
                    </>
                }
            >
                {data ? (
                    <div className="flex items-center gap-2">
                        <div className="grow">
                            File: <b>{data.fileName}</b>
                        </div>
                        <Button size="sm" variant="secondary" isDisabled={isImporting} onPress={reset}>
                            Choose another file
                        </Button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        {readError && (
                            <Alert status="danger">
                                <Alert.Indicator />
                                <Alert.Content>
                                    <Alert.Title>The file could not be read</Alert.Title>
                                    <Alert.Description>{readError}</Alert.Description>
                                </Alert.Content>
                            </Alert>
                        )}
                        <FileDropzone isReading={isReading} onFile={read} />
                    </div>
                )}
            </StepContainer>
            <StepContainer bottomLine step="2" topLine title="Review shapes" active={!!data}>
                {shapes.length === 0 ? (
                    <Alert status="accent">
                        <Alert.Indicator />
                        <Alert.Content>
                            <Alert.Title>The file holds no SHACL node shapes</Alert.Title>
                            <Alert.Description>A template is made from a node shape with a target class and property shapes.</Alert.Description>
                        </Alert.Content>
                    </Alert>
                ) : (
                    <div className="flex flex-col gap-4">
                        <p className="m-0 text-sm text-muted">
                            {pluralize('shape', shapes.length, true)}: {counts.new ?? 0} new
                            {counts.existing ? `, ${counts.existing} skipped (their class already has a template)` : ''}
                            {counts.invalid ? `, ${counts.invalid} that cannot be imported` : ''}.
                        </p>
                        <Accordion allowsMultipleExpanded defaultExpandedKeys={[shapes[0].draft.id]}>
                            <div className="flex flex-col gap-2">
                                {shapes.map((shape) => (
                                    <ShapeReview
                                        key={shape.draft.id}
                                        shape={shape}
                                        imported={data?.imported[shape.draft.id]}
                                        error={data?.errors[shape.draft.id]}
                                    />
                                ))}
                            </div>
                        </Accordion>
                        {remaining.length > 0 && (
                            <div className="flex flex-wrap items-center gap-3">
                                <Button variant="primary" isDisabled={isImporting} isPending={isImporting} onPress={importShapes}>
                                    {isImporting && 'Importing…'}
                                    {!isImporting && (hasFailures ? 'Try again' : `Import ${pluralize('template', remaining.length, true)}`)}
                                </Button>
                                <span className="text-sm text-muted">
                                    {describeImport(remaining.length, newEntities.class ?? 0, newEntities.predicate ?? 0)}
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </StepContainer>
            <StepContainer step="3" title="Imported templates" topLine active={imported.length > 0}>
                <ul className="m-0 flex list-none flex-col divide-y divide-border overflow-hidden rounded border border-border bg-surface p-0">
                    {imported.map(({ shape, result }) =>
                        result.saved ? (
                            <TemplateCard key={result.id} template={result.saved} />
                        ) : (
                            <li key={result.id} className="px-4 py-3">
                                <Link href={reverse(ROUTES.TEMPLATE, { id: result.id })}>{getTemplateLabel(shape.draft)}</Link>
                            </li>
                        ),
                    )}
                </ul>
            </StepContainer>
        </>
    );
};

export default requireAuthentication(ImportSHACL);
