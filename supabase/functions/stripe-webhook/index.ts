import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCommercialWebhook } from "../_shared/commercial/edge-handlers.ts";

serve(handleCommercialWebhook);