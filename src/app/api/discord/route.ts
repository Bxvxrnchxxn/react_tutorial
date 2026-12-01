import { NextResponse } from "next/server";
import { contactSchema } from "@/validation/contact.schema";

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

// Visitor input must show as plain text, not as Discord markdown or masked links.
const escapeMarkdown = (text: string) =>
  text.replace(/[\\*_`~|[\]<>#]/g, "\\$&");

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = contactSchema((key) => key).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid payload" }, { status: 400 });
  }

  const webhookUrl = process.env.DISCORD_WEBHOOK;
  if (!webhookUrl) {
    console.error("DISCORD_WEBHOOK is not set");
    return NextResponse.json({ message: "Not configured" }, { status: 500 });
  }

  const { message } = parsed.data;
  const name = truncate(parsed.data.name.replace(/\s+/g, " "), 100);
  const email = truncate(parsed.data.email, 254);
  // Discord links cannot use mailto:, so open a Gmail draft instead.
  const replyUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent("Re: Portfolio")}`;

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [
          {
            author: { name: "📬 ข้อความใหม่จาก Portfolio" },
            // In the description, not fields: field values are capped at 1024 characters.
            description: `**ชื่อผู้ส่ง**\n${escapeMarkdown(name)}\n\n**ข้อความ**\n${truncate(escapeMarkdown(message), 3400)}`,
            fields: [
              // Code block: one-click copy on Discord desktop.
              { name: "อีเมลผู้ส่ง", value: `\`\`\`\n${email}\n\`\`\`` },
              { name: "\u200b", value: `**[↩️ ตอบกลับทาง Gmail](${replyUrl})**` },
            ],
            color: 0x9333ea,
            footer: { text: "ส่งจากฟอร์ม Contact" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.error(`Discord webhook responded with ${res.status}`);
      return NextResponse.json({ message: "Discord error" }, { status: 502 });
    }
  } catch (error) {
    // Log only the error name: the message may contain the webhook URL.
    console.error(
      "Discord webhook request failed:",
      error instanceof Error ? error.name : "unknown error"
    );
    return NextResponse.json({ message: "Discord error" }, { status: 502 });
  }

  return new NextResponse(null, { status: 204 });
}
