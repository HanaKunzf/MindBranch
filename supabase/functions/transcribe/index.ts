import { handleTranscribe } from '../_shared/handlers.ts';
import { deps } from '../_shared/deps.ts';
Deno.serve((req) => handleTranscribe(req, deps));
