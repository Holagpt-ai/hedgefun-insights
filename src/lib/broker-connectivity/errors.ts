/** Sanitized broker connectivity errors — no raw provider payloads (R09). */

export function sanitizeBrokerProviderError(error: unknown): {
  code: string;
  message: string;
} {
  if (error instanceof Error) {
    const code = error.name === "Error" ? "BROKER_PROVIDER_ERROR" : error.name;
    return { code, message: "Broker provider request failed." };
  }
  return { code: "BROKER_PROVIDER_ERROR", message: "Broker provider request failed." };
}