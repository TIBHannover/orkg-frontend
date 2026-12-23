'use client';

import { faEllipsisV, faLock, faPen, faQuestionCircle, faSpinner } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Dropdown, Modal, Tooltip } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FC, useEffect, useRef, useState } from 'react';
import { InView } from 'react-intersection-observer';

import InternalServerError from '@/app/error';
import NotFound from '@/app/not-found';
import ExportCitation from '@/components/ExportCitation/ExportCitation';
import useAuthentication from '@/components/hooks/useAuthentication';
import useContributor from '@/components/hooks/useContributor';
import ItemMetadata from '@/components/ItemMetadata/ItemMetadata';
import RequireAuthentication from '@/components/RequireAuthentication/RequireAuthentication';
import { DIAGRAM_TAB, templateEditorHref } from '@/components/Templates/helpers/templateTabs';
import TabsContainer from '@/components/Templates/TabsContainer';
import useExportSHACL from '@/components/Templates/TemplateEditor/hooks/useExportSHACL';
import useTemplateDraft from '@/components/Templates/TemplateEditor/hooks/useTemplateDraft';
import useTemplateEditorStatus from '@/components/Templates/TemplateEditor/hooks/useTemplateEditorStatus';
import SystemTemplateBadge from '@/components/Templates/TemplateEditor/SystemTemplateBadge/SystemTemplateBadge';
import TemplateEditorHeaderBar from '@/components/Templates/TemplateEditorHeaderBar';
import TitleBar from '@/components/TitleBar/TitleBar';
import Container from '@/components/Ui/Structure/Container';
import { CLASSES } from '@/constants/graphSettings';
import ROUTES from '@/constants/routes';
import { reverse } from '@/lib/namedRoute';
import { Thing } from '@/services/backend/things';

/**
 * The template page used to host the editor itself (`?isEditMode=true`, `?diagram=true`): those
 * URLs now open the editor page, or the Diagram tab for a visitor who cannot edit.
 */
const useLegacyEditorUrls = (id: string) => {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { status } = useAuthentication();
    const wantsEditor = searchParams.get('isEditMode') === 'true';
    const wantsDiagram = searchParams.get('diagram') === 'true';
    const didRedirectRef = useRef(false);

    useEffect(() => {
        if (status === 'loading' || (!wantsEditor && !wantsDiagram) || didRedirectRef.current) {
            return;
        }
        didRedirectRef.current = true;
        if (wantsEditor && status === 'authenticated') {
            router.replace(templateEditorHref(id));
        } else if (wantsDiagram) {
            router.replace(reverse(ROUTES.TEMPLATE_TABS, { id, activeTab: DIAGRAM_TAB }));
        } else {
            router.replace(reverse(ROUTES.TEMPLATE, { id }));
        }
    }, [id, router, status, wantsDiagram, wantsEditor]);
};

type TemplatePageProps = {
    id: string;
};

/** What a template is, read-only. Editing happens on the editor page (`ROUTES.TEMPLATE_EDIT`). */
const TemplatePage: FC<TemplatePageProps> = ({ id }) => {
    const { draft, isLocked: isRootLocked } = useTemplateDraft();
    const { isLoadingRoot, hasFailed, statusCode } = useTemplateEditorStatus();
    const [showHeaderBar, setShowHeaderBar] = useState(false);
    const [showExportCitation, setShowExportCitation] = useState(false);

    const { exportSHACL, isConvertingToSHACL } = useExportSHACL();
    const label = draft?.label ?? '';
    const { contributor } = useContributor({ userId: draft?.createdBy ?? undefined });
    useLegacyEditorUrls(id);

    useEffect(() => {
        document.title = `${label ? `${label} - ` : ''}Template - ORKG`;
    }, [label]);

    if (!isLoadingRoot && hasFailed && statusCode === 500) {
        return <InternalServerError error={new Error('Loading template failed')} />;
    }

    if (!isLoadingRoot && hasFailed) {
        return <NotFound />;
    }

    return (
        <>
            <TitleBar
                titleAddition={
                    <Tooltip>
                        <Tooltip.Trigger>
                            <a
                                href="https://orkg.org/about/a79ho6l99lajhv3cl092dpb2/Templates"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex"
                            >
                                <FontAwesomeIcon icon={faQuestionCircle} className="text-secondary text-[22px] leading-none" />
                            </a>
                        </Tooltip.Trigger>
                        <Tooltip.Content showArrow>
                            <Tooltip.Arrow />
                            Open help center
                        </Tooltip.Content>
                    </Tooltip>
                }
                buttonGroup={
                    <>
                        <RequireAuthentication
                            isDisabled={isLoadingRoot || isRootLocked}
                            component={Button}
                            className="button--orkg-secondary !h-8"
                            size="sm"
                            href={templateEditorHref(id)}
                        >
                            <FontAwesomeIcon icon={isRootLocked ? faLock : faPen} /> Edit template
                        </RequireAuthentication>
                        <Dropdown>
                            <Button size="sm" className="button--orkg-secondary !h-8" isIconOnly aria-label="More options">
                                <FontAwesomeIcon icon={faEllipsisV} />
                            </Button>
                            <Dropdown.Popover placement="bottom end">
                                <Dropdown.Menu>
                                    <Dropdown.Item onAction={() => setShowExportCitation((v) => !v)} textValue="Export citation">
                                        Export citation
                                    </Dropdown.Item>
                                    <Dropdown.Item onAction={exportSHACL} textValue="Export as SHACL">
                                        {!isConvertingToSHACL ? 'Export as SHACL' : 'Exporting...'}
                                    </Dropdown.Item>
                                    <Dropdown.Item href={`${reverse(ROUTES.RESOURCE, { id })}?noRedirect`} textValue="View resource">
                                        View resource
                                    </Dropdown.Item>
                                </Dropdown.Menu>
                            </Dropdown.Popover>
                        </Dropdown>
                        <Modal.Backdrop isOpen={isConvertingToSHACL}>
                            <Modal.Container>
                                <Modal.Dialog>
                                    <Modal.Header>
                                        <Modal.Heading>Export as SHACL</Modal.Heading>
                                    </Modal.Header>
                                    <Modal.Body>
                                        <div className="text-center">
                                            <FontAwesomeIcon icon={faSpinner} spin className="text-muted" /> Loading
                                        </div>
                                    </Modal.Body>
                                </Modal.Dialog>
                            </Modal.Container>
                        </Modal.Backdrop>
                    </>
                }
            >
                Template
            </TitleBar>
            <InView as="div" initialInView={false} onChange={(inView) => setShowHeaderBar(!inView)}>
                <Container>
                    <div className="box flow-root rounded pt-6 pb-6 pl-6 pr-6">
                        <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2">
                            <h3 className="text-[1.3rem] font-bold leading-tight m-0 min-w-0 break-words">{label}</h3>
                            {isRootLocked && <SystemTemplateBadge />}
                        </div>
                        <ItemMetadata
                            item={
                                {
                                    id,
                                    label,
                                    createdBy: draft?.createdBy ?? null,
                                    createdAt: draft?.createdAt ?? null,
                                    organizations: draft?.organizations ?? [],
                                    observatories: draft?.observatories ?? [],
                                    extractionMethod: draft?.extractionMethod ?? 'UNKNOWN',
                                } as unknown as Thing
                            }
                            showCreatedAt
                            showCreatedBy
                            showProvenance
                            showExtractionMethod
                        />
                    </div>
                </Container>
            </InView>
            {showHeaderBar && <TemplateEditorHeaderBar />}
            <TabsContainer id={id} />
            {showExportCitation && (
                <ExportCitation
                    id={id}
                    title={label}
                    authors={[{ literal: contributor?.displayName ?? '' }]}
                    classId={CLASSES.NODE_SHAPE}
                    isOpen={showExportCitation}
                    toggle={() => setShowExportCitation((v) => !v)}
                />
            )}
        </>
    );
};

export default TemplatePage;
