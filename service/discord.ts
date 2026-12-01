import type { ContactForm } from "../src/validation/contact.schema";

export const notifyDiscord = async (payload: ContactForm): Promise<void> => {
  const res = await fetch("/api/discord", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true, // still sent if the visitor leaves the page
  });
  if (!res.ok) {
    throw new Error(`Discord notification failed (${res.status})`);
  }
};
