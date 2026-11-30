// @ts-check
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const helmet = /** @type {typeof import("helmet").default} */ (/** @type {unknown} */ (require("helmet")));
const cookieParser = require("cookie-parser");
const crypto = require("crypto");
const pinoHttp = /** @type {typeof import("pino-http").default} */ (/** @type {unknown} */ (require("pino-http")));
const { logger } = require("./utils/logger");
const { connectToDatabase, closeConnection } = require("./db/connection");
const { initializeCollection } = require("./models/UserConnection");
const {
  initializeCollection: initializeWorkspaceCollection,
} = require("./models/Workspace");
const {
  initializeCleanupIndexes,
  startCleanupCron,
} = require("./services/cleanupService");
const { requireAuth } = require("./middleware/auth");
const dashboardStore = require("./stores/dashboardStore");
const providerCredentialStore = require("./stores/providerCredentialStore");
const allowanceStore = require("./stores/allowanceStore");
const { originCheck } = require("./middleware/originCheck");
const { errorHandler } = require("./middleware/errorHandler");
const { generalLimiter, authLimiter, llmLimiter } = require("./middleware/rateLimiter");
const { cleanupPool, getPoolSize } = require("./services/userDbPool");


const authRoutes = require("./routes/auth");
const queryRoutes = require("./routes/query");
const voiceRoutes = require("./routes/voice");
const schemaRoutes = require("./routes/schema");
const dashboardRoutes = require("./routes/dashboard");
const connectionsRoutes = require("./routes/connections");
const workspaceRoutes = require("./routes/workspaces");
const scopeSuggestRoutes = require("./routes/scopeSuggest");
const sharedDashboardRoutes = require("./routes/sharedDashboard");
const providerSettingsRoutes = require("./routes/providerSettings");

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {

  if (!origin) return true;


  if (process.env.NODE_ENV !== "production") return true;


  return allowedOrigins.includes(origin);
}






if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}




const REQUEST_ID_PATTERN = /^[\w-]{1,64}$/;
app.use(
  pinoHttp({
    logger,
    genReqId(req, res) {
      const incoming = req.headers["x-request-id"];
      const id =
        typeof incoming === "string" && REQUEST_ID_PATTERN.test(incoming)
          ? incoming
          : crypto.randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },

    autoLogging: { ignore: (req) => req.url === "/api/health" },


    customProps: (req) =>
      req.connectionId ? { connectionId: req.connectionId } : {},

    serializers: {
      req: (req) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  }),
);




app.use(helmet());



app.use("/api/", originCheck);

app.use(
  cors({
    origin: function (origin, callback) {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("CORS origin not allowed"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"],
  }),
);

app.use(express.json({ limit: "5mb" }));
app.use(cookieParser());


app.use("/api/", generalLimiter);






app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/connections", authLimiter, connectionsRoutes);
app.use("/api/dashboard/shared", sharedDashboardRoutes);


app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    userDbPoolSize: getPoolSize(),
  });
});




app.use("/api/query", requireAuth, llmLimiter, queryRoutes);
app.use("/api/voice", requireAuth, llmLimiter, voiceRoutes);
app.use("/api/schema", requireAuth, schemaRoutes);
app.use("/api/dashboard", requireAuth, dashboardRoutes);
app.use("/api/workspaces", requireAuth, workspaceRoutes);
app.use("/api/scope", requireAuth, scopeSuggestRoutes);
app.use("/api/provider-settings", requireAuth, providerSettingsRoutes);




app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "not_found", message: "Endpoint not found" },
  });
});

app.use(errorHandler);




async function startServer() {
  try {
    await connectToDatabase();
    await initializeCollection();
    await initializeWorkspaceCollection();
    await initializeCleanupIndexes();
    await dashboardStore.initializeIndexes();
    await providerCredentialStore.initializeIndexes();
    await allowanceStore.initializeIndexes();
    startCleanupCron();

    const server = app.listen(PORT, () => {
      logger.info(
        { port: Number(PORT), env: process.env.NODE_ENV || "development" },
        `AtlasMind server listening on http://localhost:${PORT}`,
      );
    });



    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info("Shutting down gracefully");
      server.close();
      await cleanupPool();
      await closeConnection();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
