import type { UnifiedLogger } from '@rbx/unified-logger';
import { CHAT_TAG, universeIdParameter } from '../../utils/chatAnalytics';

// Form-vitals form names. These feed the form-submission success-rate dashboards,
// so they must stay stable once shipped.
export const PRESET_CHAT_PUBLISH_FORM = 'publish_preset_chat';
export const PRESET_CHAT_SAVE_DRAFT_FORM = 'save_preset_chat_draft';

// Click-event names for discrete preset-chat actions.
export enum PresetChatEventName {
  RevertToDefault = 'presetChat.revertToDefault',
}

/** Logs a confirmed "revert to default" action. */
export const logPresetChatRevert = (client: UnifiedLogger, universeId: number | undefined) => {
  client.logClickEvent({
    eventName: PresetChatEventName.RevertToDefault,
    parameters: universeIdParameter(universeId),
    tags: [CHAT_TAG],
  });
};
