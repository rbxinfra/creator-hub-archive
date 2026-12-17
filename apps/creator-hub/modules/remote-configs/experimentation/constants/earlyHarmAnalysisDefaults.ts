export const DEFAULT_EARLY_HARM_UPDATE_FREQUENCY_MINS = 5;
export const DEFAULT_EARLY_HARM_DURATION_HRS = 24;
// IXP's Early Harm Detection window. Used with `isEhdTabEnabled`, which turns on only after every
// experiment started under the 24-hour window is past 72 hours.
export const EARLY_HARM_WINDOW_HRS = 72;
// How long after an experiment starts its row in the experiment list opens the Early harm detection
// tab. After that, it opens Results.
export const EARLY_HARM_DEFAULT_TAB_HRS = 24;
