import type { Messages } from "@/content/messages";
import { format } from "@/lib/i18n/format";

// The visitor's invitation (design.md §13.86): a message in their own mail or WhatsApp
// app. Nothing is sent to the site. Pure.

export const EVENT_NAME_MOST = 40;

export function invitation(
  typed: string,
  contact: { email: string | null; whatsappNumber: string | null },
  words: Messages["community"]["invite"],
): { message: string; email: string | null; whatsapp: string | null } {
  const event = typed.trim() || words.someEvent;
  const message = format(words.message, { event });
  const subject = format(words.subject, { event });
  const digits = contact.whatsappNumber?.replace(/\D/g, "");
  return {
    message,
    email: contact.email
      ? `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
      : null,
    whatsapp: digits
      ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
      : null,
  };
}
