import { faExternalLinkAlt, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Card } from '@heroui/react';
import React, { useState } from 'react';
import { Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';

import RelatedPaperModal from '@/app/grid-editor/components/RelatedPapers/RelatedPaperModal';
import useRelatedPapers from '@/app/grid-editor/hooks/useRelatedPapers';
import { RelatedPaper } from '@/services/orkgAsk/types';

type RelatedPapersCarouselProps = {
    contributionIds: string[];
    handleAddContributions: (title: string) => void;
};

const RelatedPapersCarousel: React.FC<RelatedPapersCarouselProps> = ({ handleAddContributions, contributionIds }) => {
    const [isOpenRelatedPaperModal, setIsOpenRelatedPaperModal] = useState(false);
    const [currentRelatedPaper, setCurrentRelatedPaper] = useState<RelatedPaper>();

    const { relatedPapers, isLoading } = useRelatedPapers(contributionIds);

    if (isLoading || relatedPapers.length === 0) {
        return null;
    }

    return (
        <section className="py-4 mb-12">
            <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-4 mt-6">
                <h5 className="m-0">Add related papers</h5>
                <span className="text-sm text-muted">
                    Search supported by{' '}
                    <a href="https://ask.orkg.org/" target="_blank" rel="noreferrer" className="font-medium">
                        ORKG Ask
                    </a>
                </span>
            </header>

            <Swiper
                slidesPerView={1}
                spaceBetween={16}
                breakpoints={{
                    640: { slidesPerView: 2 },
                    1024: { slidesPerView: 3 },
                }}
                pagination={{ clickable: true }}
                navigation
                modules={[Pagination, Navigation]}
                className="orkgSwiper"
            >
                {relatedPapers.map((paper) => (
                    <SwiperSlide className="pb-10 h-auto" key={paper.id}>
                        <Card className="h-full min-h-[180px] flex flex-col gap-2 bg-smart text-white border-0">
                            <Card.Header className="gap-1">
                                <Card.Title className="text-sm font-semibold leading-snug line-clamp-2 text-white pr-2">{paper.title}</Card.Title>
                                {paper.year && <span className="text-xs text-white/75">{paper.year}</span>}
                            </Card.Header>
                            {paper._abstract && (
                                <Card.Content className="flex-1">
                                    <p className="text-xs leading-relaxed line-clamp-3 text-white/85">{paper._abstract}</p>
                                </Card.Content>
                            )}
                            <Card.Footer className="mt-auto flex items-center justify-between gap-2">
                                {paper._abstract ? (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="!bg-transparent !p-0 h-auto min-h-0 text-white/90 hover:text-white no-underline"
                                        onPress={() => {
                                            setCurrentRelatedPaper(paper);
                                            setIsOpenRelatedPaperModal(true);
                                        }}
                                    >
                                        <FontAwesomeIcon icon={faExternalLinkAlt} className="text-xs" />
                                        Read more
                                    </Button>
                                ) : (
                                    <span />
                                )}
                                <Button
                                    size="sm"
                                    className="!bg-smart-darker text-white hover:!brightness-110"
                                    onPress={() => handleAddContributions(paper.title)}
                                >
                                    <FontAwesomeIcon icon={faPlus} />
                                    Add
                                </Button>
                            </Card.Footer>
                        </Card>
                    </SwiperSlide>
                ))}
            </Swiper>

            {isOpenRelatedPaperModal && (
                <RelatedPaperModal
                    paper={currentRelatedPaper}
                    isOpen={isOpenRelatedPaperModal}
                    toggle={() => setIsOpenRelatedPaperModal((v) => !v)}
                />
            )}
        </section>
    );
};

export default RelatedPapersCarousel;
