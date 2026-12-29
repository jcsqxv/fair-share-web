/**
 * Opens WhatsApp: a chat with a number, which it wants as digits alone, or the
 * choice of a chat without one. `text` is what is then ready to be sent.
 */
export function whatsAppUrl(number?: string | null, text?: string): string {
  const chat = `https://wa.me/${number?.replace(/\D/g, '') ?? ''}`
  return text ? `${chat}?text=${encodeURIComponent(text)}` : chat
}
