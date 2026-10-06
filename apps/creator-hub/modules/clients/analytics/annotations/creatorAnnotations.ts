import type { AnnotationsClient } from './annotations';

const creatorAnnotationsClient: AnnotationsClient = {
  getAnnotations: () => Promise.resolve([]),
  getCustomAlertAnnotation: () => Promise.resolve([]),
};

export default creatorAnnotationsClient;
