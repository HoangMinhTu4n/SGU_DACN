export const FORCE_LOGOUT_REASON = "force-logout";

/** Sau force-logout session đã bị revoked: không gọi REST để gửi tin nhắn summary. */
export const shouldSendCallSummary = (reason?: string): boolean => reason !== FORCE_LOGOUT_REASON;
