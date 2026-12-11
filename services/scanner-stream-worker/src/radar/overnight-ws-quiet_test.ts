import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE,
} from "../../../../supabase/functions/_shared/markets/equity-session-control.ts";
import { mergeRadarConfig } from "./config.ts";
import { createRadarSocket, type RadarWsHandle } from "./ws.ts";

const REALTIME = "wss://socket.massive.com/stocks";
const DEC7_OVERNIGHT_0200_ET = Date.parse("2026-12-08T07:00:00.000Z");

function socketConfig() {
  return mergeRadarConfig({
    reconnectBaseDelayMs: 1,
    reconnectMaxDelayMs: 1,
    reconnectJitter: 0,
  });
}

function connectNoAggregates(urls: string[]) {
  return (url: string, handlers: {
    onOpen: () => void;
    onMessage: (data: string) => void;
  }): RadarWsHandle => {
    urls.push(url);
    queueMicrotask(() => {
      handlers.onMessage(JSON.stringify({ ev: "status", status: "auth_success" }));
    });
    return { send: () => {}, close: () => {} };
  };
}

Deno.test("R07: activated overnight silence does not downgrade auto mode", async () => {
  const urls: string[] = [];
  const socket = createRadarSocket({
    feedMode: "auto",
    apiKey: "secret-key",
    config: socketConfig(),
    silentMarketMs: 15,
    nowMs: () => DEC7_OVERNIGHT_0200_ET,
    exceptions: () => [],
    tapeContext: {
      activation: {
        ownerAuthorized: true,
        exchangeEffectiveDate: CONFIRMED_EQUITY_23X5_EXCHANGE_EFFECTIVE_DATE,
        providerOvernightConfirmed: true,
      },
      overnightPipelineReady: true,
    },
    sleep: () => Promise.resolve(),
    connect: connectNoAggregates(urls),
    onEvent: () => {},
    onState: () => {},
    onReconnect: () => {},
    shouldRun: () => true,
  });
  socket.start();
  await new Promise((r) => setTimeout(r, 80));
  socket.stop();
  assertEquals(urls.every((u) => u === REALTIME), true);
  assertEquals(socket.activeEndpoint(), "realtime");
});