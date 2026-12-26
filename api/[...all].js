// Vercel Function entry point. Exports the shared http.Server (Express app +
// Socket.IO attached) so Vercel can serve both REST and WebSocket traffic.
// The server only binds a port when src/index.js is run directly, so importing
// it here is side-effect free apart from starting the cached DB connection.
import server from "../Backend/src/index.js";

export default server;
