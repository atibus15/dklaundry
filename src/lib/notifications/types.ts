/**
 * Notification channel abstraction. Email is implemented; SMS, Messenger or
 * Viber providers can be added by implementing this interface and
 * registering the channel in `channels.ts`.
 */
export interface OutgoingMessage {
  /** Channel-specific address: email address, mobile number, PSID… */
  to: string;
  subject: string;
  /** Long-form body (email). */
  text: string;
  html?: string;
  /** Short body for SMS / chat channels. */
  shortText: string;
}

export interface SendResult {
  status: "SENT" | "FAILED" | "SKIPPED";
  error?: string;
}

export interface NotificationChannel {
  /** Stable identifier stored in NotificationLog.channel, e.g. "email", "sms". */
  readonly id: string;
  /** Which customer contact field this channel uses. */
  readonly addressField: "email" | "mobile";
  /** Whether provider credentials are configured. */
  isConfigured(): boolean;
  send(message: OutgoingMessage): Promise<SendResult>;
}
