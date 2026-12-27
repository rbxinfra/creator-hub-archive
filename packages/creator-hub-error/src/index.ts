import ModerationModalComponent from './components/ModerationModal/ModerationModal';
export { default as useMaintenanceObserver } from './hooks/useMaintenanceObserver';
export { default as LoadError } from './components/LoadError/LoadError';
export { default as LoadErrorWithTheme } from './components/LoadError/LoadErrorWithTheme';
export { default as AccessDeniedError } from './components/AccessDeniedError/AccessDeniedError';
export { default as AccessDeniedErrorWithTheme } from './components/AccessDeniedError/AccessDeniedErrorWithTheme';

/**
 * @deprecated Use `NotApprovedPageContainer` from `@rbx/not-approved-page-ui` instead.
 */
export const ModerationModal = ModerationModalComponent;
