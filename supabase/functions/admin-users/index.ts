import { handleAdmin } from '../_shared/handlers.ts';
import { deps } from '../_shared/deps.ts';
Deno.serve((req) => handleAdmin(req, deps));
