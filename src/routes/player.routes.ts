import express from "express";
import { PlayerController } from "../controllers/player.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import {
  validatePlayer,
  validatePlayerUpdate,
} from "../middleware/validation.middleware";
import { RoleEnumType } from "../entities/user.entity";

const router = express.Router();
const playerController = new PlayerController();

// All routes require authentication
router.use(protect);

// Tournament-scoped player routes
router
  .route("/tournaments/:tournamentId/players")
  .get(playerController.getPlayersByTournament)
  .post(restrictTo(RoleEnumType.ADMIN), validatePlayer, playerController.addPlayer);
//   .post(restrictTo("admin"), validatePlayer, playerController.addPlayer);

// Bulk operations for tournament players
router.post(
  "/tournaments/:tournamentId/players/bulk",
//   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  playerController.bulkCreatePlayers
);

// Group management for tournament
router.post(
  "/tournaments/:tournamentId/groups/generate",
//   restrictTo("admin"),
  restrictTo(RoleEnumType.ADMIN),
  playerController.generateRandomGroups
);

// Group-specific player routes
router.get(
  "/tournaments/:tournamentId/players/group/:group",
  playerController.getPlayersByGroup
);

// Standings routes
router.get(
  "/tournaments/:tournamentId/standings/group/:group",
  playerController.getGroupStandings
);

router.get(
  "/tournaments/:tournamentId/standings",
  playerController.getAllGroupStandings
);

// Qualified players for knockouts
router.get(
  "/tournaments/:tournamentId/qualified",
  playerController.getQualifiedPlayers
);

// Individual player operations
router
  .route("/players/:id")
  .get(playerController.getPlayer)
  .put(
    // restrictTo('admin'),
    restrictTo(RoleEnumType.ADMIN),
    validatePlayerUpdate,
    playerController.updatePlayer
  )
  .delete(restrictTo(RoleEnumType.ADMIN), playerController.deletePlayer);
//   .delete(restrictTo('admin'), playerController.deletePlayer);

// Player statistics
router.get("/players/:id/stats", playerController.getPlayerStats);

export default router;
