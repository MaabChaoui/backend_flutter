require("dotenv").config();
import config from "config";
import express from "express";
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import tournamentRoutes from "./routes/tournament.routes";
import playerRoutes from "./routes/player.routes";
import matchRoutes from "./routes/match.routes";
import groupRoutes from "./routes/group.routes";
import { globalErrorHandler, notFound } from "./middleware/error.middleware";
// import { notFound } from './middleware/notFound.middleware';
import { rateLimiter } from "./middleware/other.middleware";
import cors from "cors";
// import { requestLogger } from './middleware/logger.middleware';

import { AppDataSource } from "./utils/data-source";
import validateEnv from "./utils/validateEnv";

// Initialize TypeORM connection first
AppDataSource.initialize()
  .then(async () => {
    console.log("Database connection established successfully");

    // VALIDATE ENV
    validateEnv();

    const app = express();

    // Global middleware
    app.use(express.json({ limit: "10mb" }));
    app.use(express.urlencoded({ extended: true, limit: "10mb" }));
    // app.use(cors);
    // app.use(requestLogger);
    app.use(rateLimiter);

    app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
      next();
    });
    
    // Health check endpoint
    app.get("/health", (req, res) => {
      res.status(200).json({
        status: "success",
        message: "Tournament Management API is running",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    });

    // API documentation endpoint
    app.get("/api", (req, res) => {
      res.status(200).json({
        status: "success",
        message: "Tournament Management API",
        version: "1.0.0",
        endpoints: {
          auth: "/api/v1/auth",
          users: "/api/v1/users",
          tournaments: "/api/v1/tournaments",
          players: "/api/v1/players",
          matches: "/api/v1/matches",
          groups: "/api/v1/groups",
        },
        documentation: {
          health: "GET /health",
          apiInfo: "GET /api",
        },
      });
    });

    // API Routes
    app.use("/api/v1/auth", authRoutes);
    app.use("/api/v1/users", userRoutes);
    app.use("/api/v1/tournaments", tournamentRoutes);
    app.use("/api/v1", playerRoutes); // Players are nested under tournaments
    app.use("/api/v1", matchRoutes); // Matches are nested under tournaments
    app.use("/api/v1", groupRoutes); // Groups are nested under tournaments

    // User tournament routes (convenience routes for current user)
    app.get("/api/v1/user/tournaments", tournamentRoutes);

    // 404 handler for undefined routes
    app.all('*', notFound);

    // Global error handling middleware
    app.use(globalErrorHandler);

    const port = config.get<number>("port");
    app.listen(port, () => {
      console.log(`Server started successfully on port: ${port}`);
    });
  })
  .catch((error) => {
    console.error("Error during Data Source initialization:", error);
    process.exit(1);
  });
