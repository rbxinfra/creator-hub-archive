export default (onReport: (arg: { name: string; value: number }) => void) => {
  if (window.performance) {
    window.addEventListener('load', () => {
      // Safari < 15 has no navigation entry.
      const entry = performance
        .getEntriesByType('navigation')
        .find(
          (navigationEntry): navigationEntry is PerformanceNavigationTiming =>
            navigationEntry.entryType === 'navigation',
        );
      if (entry) {
        onReport({ name: 'LT', value: entry.domComplete });
      }
    });
  }
};
