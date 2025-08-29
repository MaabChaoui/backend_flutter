import express from "express";
import { GroupController } from "../controllers/group.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import {
  validateGroups,
  validateStandings,
} from "../middleware/validation.middleware";
import { RoleEnumType } from "../entities/user.entity";

const router = express.Router();
const groupController = new GroupController();

// All routes require authentication
router.use(protect);

// Tournament-scoped group routes
router
  .route("/tournaments/:tournamentId/groups")
  .get(groupController.getGroupsByTournament)
  .post(
    // restrictTo("admin"),
    restrictTo(RoleEnumType.ADMIN),
    validateGroups,
    groupController.createGroupsForTournament
  );

// Group management operations (admin only)
router.post(
  "/tournaments/:tournamentId/groups/reset",
  //   restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  groupController.resetTournamentGroups
);

router.post(
  "/tournaments/:tournamentId/groups/recalculate-all",
  groupController.updateAllGroupStandings
);

// Group utilities
router.get(
  "/tournaments/:tournamentId/groups/exists",
  groupController.checkAllGroupsExist
);

router.get(
  "/tournaments/:tournamentId/groups/completed",
  groupController.isGroupStageCompleted
);

router.get(
  "/tournaments/:tournamentId/groups/stats",
  groupController.getGroupStats
);

// Specific group operations
router
  .route("/tournaments/:tournamentId/groups/:name")
  .get(groupController.getGroupByName);

// Group standings management
router
  .route("/tournaments/:tournamentId/groups/:name/standings")
  .get(groupController.getGroupStandingsWithDetails)
  .put(validateStandings, groupController.updateGroupStandings);

router.post(
  "/tournaments/:tournamentId/groups/:name/recalculate",
  groupController.recalculateGroupStandings
);

// Player position in group
router.get(
  "/tournaments/:tournamentId/groups/:name/players/:playerId/position",
  groupController.getPlayerPosition
);

// Tournament standings overview
router.get(
  "/tournaments/:tournamentId/standings",
  groupController.getAllGroupStandings
);

// Qualified players for knockouts
router.get(
  "/tournaments/:tournamentId/qualified",
  groupController.getAllQualifiedPlayers
);

// Individual group operations
router
  .route("/groups/:id")
  .delete(restrictTo(RoleEnumType.ADMIN), groupController.deleteGroup);
//   .delete(restrictTo('admin'), groupController.deleteGroup);

export default router;
