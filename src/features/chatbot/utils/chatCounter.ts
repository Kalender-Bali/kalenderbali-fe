export const CHAT_MAX_MESSAGE_LENGTH = 500;
export const CHAT_COUNTER_WARNING_THRESHOLD = 10;

export type ChatCounterState = {
  length: number;
  remaining: number;
  visible: boolean;
  isOverLimit: boolean;
  tone: 'warning' | 'error';
  ariaLabel: string;
};

export function getChatCounterState(
  draft: string,
  maxLength = CHAT_MAX_MESSAGE_LENGTH,
  warningThreshold = CHAT_COUNTER_WARNING_THRESHOLD,
): ChatCounterState {
  const length = Array.from(draft).length;
  const remaining = maxLength - length;
  const isOverLimit = remaining < 0;
  return {
    length,
    remaining,
    visible: remaining <= warningThreshold,
    isOverLimit,
    tone: remaining <= 0 ? 'error' : 'warning',
    ariaLabel: isOverLimit
      ? `Melebihi batas ${Math.abs(remaining)} karakter`
      : `Sisa ${remaining} karakter`,
  };
}
