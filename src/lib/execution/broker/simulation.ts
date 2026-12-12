import type { BrokerAdapter } from "@/lib/execution/broker/broker-adapter";

export type BrokerExecutionSurface = "simulation" | "live";

export function brokerExecutionSurface(
  adapter: BrokerAdapter,
): BrokerExecutionSurface {
  return adapter.executionSurface;
}

export function isSimulatedBrokerAdapter(adapter: BrokerAdapter): boolean {
  return adapter.executionSurface === "simulation";
}

export function assertSimulatedBrokerForPaperMode(
  adapter: BrokerAdapter,
): void {
  if (!isSimulatedBrokerAdapter(adapter)) {
    throw new Error("NON_SIMULATION_BROKER_IN_PAPER_MODE");
  }
}