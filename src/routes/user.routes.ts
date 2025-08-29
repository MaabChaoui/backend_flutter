import express from "express";
import { UserController } from "../controllers/user.controller";
import { protect, restrictTo } from "../middleware/auth.middleware";
import {
  validateUser,
  validateUserUpdate,
  validatePasswordUpdate,
  validateRoleUpdate,
  validateVerificationUpdate,
} from "../middleware/validation.middleware";
import { RoleEnumType } from "../entities/user.entity";

const router = express.Router();
const userController = new UserController();

// Public routes (no authentication required)
router.post("/", validateUser, userController.createUser);

// Protected routes (authentication required)
router.use(protect);

// Current user routes
router.get("/me", userController.getMe);
router.put("/me", validateUserUpdate, userController.updateMe);
router.delete("/me", userController.deleteMe);
router.get("/me/stats", userController.getMyStats);
router.put("/me/photo", userController.updatePhoto);
router.put(
  "/me/password",
  validatePasswordUpdate,
  userController.updatePassword
);
router.post("/logout", userController.logout);

// User discovery and search
router.get("/search", userController.searchUsers);
router.get("/recent", userController.getRecentUsers);
router.get("/active", userController.getMostActiveUsers);
router.get("/counts", userController.getCountByRole);

// Admin-only routes
router.use(restrictTo(RoleEnumType.ADMIN)); // All routes below require admin role
// router.use(restrictTo('admin')); // All routes below require admin role

// User management (admin only)
router.route("/").get(userController.getAllUsers);

router.post("/bulk", userController.bulkCreateUsers);

// User operations by role
router.get("/role/:role", userController.getUsersByRole);

// Individual user operations (admin only)
router
  .route("/:id")
  .get(userController.getUser)
  .put(validateUserUpdate, userController.updateUser)
  .delete(userController.deleteUser);

// Admin user management
router.put("/:id/role", validateRoleUpdate, userController.updateUserRole);
router.put(
  "/:id/verification",
  validateVerificationUpdate,
  userController.updateVerificationStatus
);

// User statistics
router.get("/:id/stats", userController.getUserStats);

export default router;
