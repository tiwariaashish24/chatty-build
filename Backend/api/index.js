// Vercel Function entry point for the standalone backend deployment
// (project Root Directory = Backend). Exports the shared http.Server —
// Express app + Socket.IO attached — so Vercel serves REST and WebSocket
// traffic from one function. All /api/* requests are rewritten here by
// Backend/vercel.json while preserving the original URL path.
import server from "../src/index.js";

export default server;
