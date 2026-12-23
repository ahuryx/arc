export const WIDGET_WIDTH = 300;
/** Matches the header in widget-shell.tsx (h-10). */
export const WIDGET_HEADER_HEIGHT = 40;
export const CONTROLLER_LABEL = 'controller';
export const SETTINGS_LABEL = 'settings';
export const NOTES_LABEL = 'notes';

/** Requests that only the controller window acts on. */
export const OPEN_SETTINGS_EVENT = 'open-settings';
export const OPEN_NOTES_EVENT = 'open-notes';
export const ARRANGE_EVENT = 'arrange';
export const QUIT_EVENT = 'quit';

const agent = navigator.userAgent;
export const IS_MAC = agent.includes('Mac');
export const IS_LINUX = agent.includes('Linux');
export const PLATFORM = (IS_MAC && 'mac') || (IS_LINUX && 'linux') || 'windows';
