import express from "express";
import { TournamentController } from "../controllers/tournament.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import {
  validateTournament,
  validateTournamentUpdate,
} from "../middleware/validation.middleware";
import { RoleEnumType } from "../entities/user.entity";

const router = express.Router();
const tournamentController = new TournamentController();

// Public routes (no authentication required)
router.get("/ongoing", tournamentController.getOngoingTournaments);
router.get("/upcoming", tournamentController.getUpcomingTournaments);
router.get("/range", tournamentController.getTournamentsByDateRange);

// Protected routes (authentication required)
router.use(protect); // All routes below require authentication

// Tournament CRUD operations
router.route("/").get(tournamentController.getAllTournaments).post(
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  validateTournament,
  tournamentController.createTournament
);

router
  .route("/:id")
  .get(tournamentController.getTournament)
  .put(
    // restrictTo('admin'),
    restrictTo(RoleEnumType.ADMIN),
    validateTournamentUpdate,
    tournamentController.updateTournament
  )
  .delete(
    restrictTo(RoleEnumType.ADMIN),
    tournamentController.deleteTournament
  );
//   .delete(restrictTo("admin"), tournamentController.deleteTournament);

// Tournament management operations
router.post(
  "/:id/start",
  //   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  tournamentController.startTournament
);
router.post("/:id/complete", tournamentController.completeTournament);
router.put("/:id/stage", tournamentController.updateTournamentStage);
router.post(
  "/:id/banner",
  //   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  tournamentController.uploadBanner
);

// Tournament flow operations
router.post(
  "/:id/groups/generate",
  //   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  tournamentController.generateGroups
);
router.post("/:id/matches/groups", tournamentController.generateGroupMatches);
router.post(
  "/:id/matches/knockouts",
  tournamentController.generateKnockoutMatches
);

// Data retrieval
router.get("/:id/stats", tournamentController.getTournamentStats);
router.get("/:id/bracket", tournamentController.getTournamentBracket);
router.get("/:id/standings", tournamentController.getAllGroupStandings);

// Utility endpoints
router.get("/:id/exists", tournamentController.checkTournamentExists);
router.get(
  "/:id/ownership",
  //   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  tournamentController.validateOwnership
);

export default router;
