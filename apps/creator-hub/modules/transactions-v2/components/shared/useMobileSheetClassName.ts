import { useSyncExternalStore } from 'react';
import styles from './TransactionSheet.module.css';

// Chrome and Firefox on iOS don't report their toolbars to WebKit, so their viewport units include
// the area under the status bar and top toolbar. Edge and Opera on iOS are assumed to match. Opera
// Touch uses OPT/ on Android too, so require an iPhone or iPod.
const TOOLBAR_UNAWARE_IOS_BROWSER = /(iPhone|iPod).*(CriOS|FxiOS|EdgiOS|OPT)\//;

const subscribe = () => () => {};
const getSnapshot = () => TOOLBAR_UNAWARE_IOS_BROWSER.test(navigator.userAgent);
const getServerSnapshot = () => false;

const useMobileSheetClassName = (): string =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    ? `${styles.mobileSheet} ${styles.toolbarAllowanceSheet}`
    : styles.mobileSheet;

export default useMobileSheetClassName;
