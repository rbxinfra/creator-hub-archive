import * as Sentry from '@sentry/nextjs';
import type { ResponseError } from '@rbx/clients-core';
import getServiceNameFromUrl from './utils/getServiceNameFromUrl';

function isResponseError(exception: unknown): exception is ResponseError {
  if (
    typeof exception !== 'object' ||
    exception === null ||
    !('name' in exception) ||
    exception.name !== 'ResponseError' ||
    !('response' in exception)
  ) {
    return false;
  }

  const { response } = exception;
  return (
    typeof response === 'object' &&
    response !== null &&
    'url' in response &&
    typeof response.url === 'string'
  );
}

export type InitClientOptions = Omit<
  Parameters<typeof Sentry.init>[number],
  'denyUrls' | 'beforeSend'
>;

export default function initClient({
  ignoreErrors = [],
  integrations = [],
  ...options
}: InitClientOptions): void {
  if (process.env.NODE_ENV === 'development') {
    return;
  }

  Sentry.init({
    sampleRate: 0.5,
    sendDefaultPii: true,
    ...options,
    // integrations can be an array or a function, so we need to handle both cases
    integrations: Array.isArray(integrations)
      ? [...integrations, Sentry.featureFlagsIntegration()]
      : (defaultIntegrations) => {
          return [...integrations(defaultIntegrations), Sentry.featureFlagsIntegration()];
        },
    denyUrls: [
      // NOTE(jcountryman, 02/28/23): Explicitly removing errors from chrome extensions
      /extensions\//i,
      /^chrome(-extensions?)?:\/\//i,
    ],
    ignoreErrors: [
      ...ignoreErrors,
      // Ignore since this is triggered from Universal App's webview
      'window.Roblox.Hybrid',
      // Ignore since this is expected error to prevent route changes
      'route change was aborted',
      // Ignore CSP errors
      "Refused to evaluate a string as JavaScript because 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive:",
      // Error thrown to intercept NextJS routes
      'Blocking route change for unsaved changes',
      "Failed to execute 'querySelectorAll' on 'Document': 'div:has(> iframe[id='198230182308109283091823098102938908128390'])' is not a valid selector.",
      // Ignore erros from unknown sneaky tracking service
      "Failed to execute 'send' on 'XMLHttpRequest': Failed to load 'https://searchaggr-dra.dt.dbankcloud.com/search/api/v1/webtranslation_detect'.",
      // NextJS potentially attempts to reload when client side page navigation
      // fails. It is an open issue with NextJS since 11/2022
      // https://github.com/vercel/next.js/issues/43088#issuecomment-1403108553
      'Invariant: attempted to hard navigate to the same URL',
      // API errors should be captured on serverside. This is additionally
      // aggregated in superset via https://superset.prod.dic.rbx.com/superset/dashboard/1800/
      'Failed to fetch',
      'Load failed',
      'انتهت مهلة الطلب',
      // Caused when users cancel and stop a page load.
      // https://stackoverflow.com/a/60860369
      'cancelado',
      'cancelled',
      'مُلغى',
      // Caused by a regression in iOS Edge 114 on iOS 16.5.1
      // https://github.com/getsentry/sentry-javascript/issues/8444
      "Can't find variable: msDiscoverChatAvailable",
      // CSP blocks WebAssembly compilation in browsers/extensions that don't
      // allow wasm-unsafe-eval. Not actionable - we can't relax CSP for this.
      // https://roblox-w6.sentry.io/issues/7291848275/
      // https://roblox-w6.sentry.io/issues/7360963936/
      /Refused to create a WebAssembly object/,
      // DOM Event objects passed to console.error() by image onerror handlers;
      // captured by captureConsoleIntegration but contain no useful info.
      /^\[object \w+\]$/,
    ],
    beforeSend: (event, hint) => {
      // NOTE(jcountryman, 03/16/2023): See
      // https://github.com/getsentry/sentry-javascript/pull/3842
      // and https://github.com/getsentry/sentry-javascript/issues/3147.
      // Anonymous  values are ignored by `allowUrls` and `denyUrls`
      // if they're in the last frame. However, if they are in all frames, this
      // error should be dropped (i.e. likely a web extension or browser issues
      // instead)
      const [value] = event.exception?.values ?? [];
      const { frames } = value?.stacktrace ?? {};
      if (
        frames?.every(
          (frame) =>
            !frame.filename ||
            frame.filename === '<anonymous>' ||
            frame.filename === '[native code]',
        )
      ) {
        return null;
      }

      // NOTE(jcountryman, 10/23/2023): See
      // https://github.com/getsentry/sentry-javascript/issues/8501
      // Errors with url for stacktraces are caused by inlined scripts that
      // conflict with the deobfuscation and resolution of the stack traces.
      // These are likely from web extension or Google GTM since we do not
      // recommend inline scripts for JSX.
      if (
        frames?.every(
          (frame) =>
            !frame.filename ||
            !frame.filename.endsWith('.js') ||
            frame.filename.startsWith('./node_modules/@sentry/browser'),
        )
      ) {
        return null;
      }

      const exception = hint.originalException;
      const modifiedEvent = event;
      if (
        typeof HTMLScriptElement !== 'undefined' &&
        exception instanceof Event &&
        exception.type === 'error' &&
        exception.target instanceof HTMLScriptElement &&
        exception.target.getAttribute('src')
      ) {
        try {
          const url = new URL(exception.target.src);
          if (url.protocol === 'https:' || url.protocol === 'http:') {
            modifiedEvent.contexts = {
              ...modifiedEvent.contexts,
              script_load_error: {
                ...modifiedEvent.contexts?.script_load_error,
                src: `${url.origin}${url.pathname}`,
              },
            };
          }
        } catch {
          // Keep the original event if the script URL is invalid.
        }
      }

      if (isResponseError(exception)) {
        const status = exception.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          return null;
        }
        const serviceName = getServiceNameFromUrl(exception.response.url);
        if (serviceName !== null) {
          modifiedEvent.fingerprint = ['{{ default }}', serviceName];
        }
      }

      return modifiedEvent;
    },
  });
}
