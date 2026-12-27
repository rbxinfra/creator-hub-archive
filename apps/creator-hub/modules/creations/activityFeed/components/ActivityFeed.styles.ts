// Kept as a hook-shaped module because containers outside this migration
// (ActvityFeedContainer, ActivityFeedGridContainer, GroupActivityHistoryContainer)
// still consume `section` and `smallScreenMargin` through it.
const activityFeedClasses = {
  section: 'width-full height-full',
  smallScreenMargin: 'margin-left-small',
} as const;

const useActivityFeedStyles = () => ({ classes: activityFeedClasses });

export default useActivityFeedStyles;
