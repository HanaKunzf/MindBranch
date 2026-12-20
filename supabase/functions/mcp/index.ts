// MCP server MindBranch: AI agent (Claude a další MCP klienti) čte a upravuje mapy uživatele.
// POST /functions/v1/mcp – JSON-RPC (Streamable HTTP, bez relací)
// GET  /functions/v1/mcp/.well-known/oauth-protected-resource – metadata pro OAuth (RFC 9728)
// Nasazení s verify_jwt = false: discovery jde bez tokenu, token si funkce ověřuje sama.
import { handleMcp } from '../_shared/mcp.ts';
import { mcpDeps } from '../_shared/mcpdeps.ts';

Deno.serve((req) => handleMcp(req, mcpDeps));
