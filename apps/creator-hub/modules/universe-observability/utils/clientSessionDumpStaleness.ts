// A dump still on screen from an earlier second is dimmed rather than replaced, so the chart stays
// readable while it waits but plainly no longer describes the second the timeline is on. Foundation
// has no opacity tokens, so the dim level is an arbitrary value.
export const STALE_DUMP_CLASS_NAME = 'opacity-[0.5] transition-opacity';
export const FRESH_DUMP_CLASS_NAME = 'transition-opacity';
