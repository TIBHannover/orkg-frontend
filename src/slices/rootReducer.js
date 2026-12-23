import { combineReducers } from '@reduxjs/toolkit';

import pdfAnnotation from '@/slices/pdfAnnotationSlice';
import viewPaper from '@/slices/viewPaperSlice';

// eslint-disable-next-line import/no-anonymous-default-export
export default (routerReducer) =>
    combineReducers({
        router: routerReducer,
        viewPaper,
        pdfAnnotation,
    });
