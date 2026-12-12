import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCommercialCheckout } from "../_shared/commercial/edge-handlers.ts";

/** Legacy entry — same provider-neutral handler as commercial-checkout (R08). */
serve(handleCommercialCheckout);