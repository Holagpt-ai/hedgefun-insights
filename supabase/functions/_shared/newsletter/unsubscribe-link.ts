export async function newsletterUnsubscribeHmacToken(
  email: string,
  secret: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(email.trim().toLowerCase()),
  );
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newsletterUnsubscribeUrl(email: string, token: string): string {
  return `https://stocksist.com/unsubscribe?email=${encodeURIComponent(email.trim().toLowerCase())}&token=${token}`;
}

export function injectRecipientUnsubscribeFooter(html: string, text: string, unsubscribeUrl: string): {
  html: string;
  text: string;
} {
  const htmlFooter =
    `<p style="font-size:12px;color:#94a3b8;margin-top:24px;">` +
    `<a href="${unsubscribeUrl}" style="color:#94a3b8;">Unsubscribe</a> from Market Bullets</p>`;
  const textFooter = `\n\nUnsubscribe: ${unsubscribeUrl}`;
  return {
    html: html.includes("</body>") ? html.replace("</body>", `${htmlFooter}</body>`) : html + htmlFooter,
    text: text + textFooter,
  };
}