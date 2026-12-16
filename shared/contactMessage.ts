/** Tin nhắn từ trang Liên hệ: dùng chung cho form ở client và email gửi người làm app ở server. */
export const CONTACT_TOPICS = ["question", "feedback", "privacy", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export type ContactInput = {
  topic: ContactTopic;
  name: string;
  email: string;
  message: string;
};

export const CONTACT_NAME_MAX = 80;
export const CONTACT_MESSAGE_MAX = 2000;
export const CONTACT_MESSAGE_MIN = 10;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isContactEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 320 && EMAIL.test(email);
}

export function isContactReady(input: Pick<ContactInput, "email" | "message">): boolean {
  return isContactEmail(input.email) && input.message.trim().length >= CONTACT_MESSAGE_MIN;
}

export function buildContactSubject(input: Pick<ContactInput, "topic" | "name">): string {
  const name = input.name.trim().slice(0, CONTACT_NAME_MAX);
  return `[Liên hệ] [${input.topic}]${name ? ` ${name}` : ""}`;
}

export function buildContactText(input: ContactInput): string {
  return [
    `Chủ đề / Topic: ${input.topic}`,
    `Tên / Name: ${input.name.trim().slice(0, CONTACT_NAME_MAX) || "(không để lại)"}`,
    `Email: ${input.email.trim()}`,
    "",
    input.message.trim().slice(0, CONTACT_MESSAGE_MAX),
  ].join("\n");
}
