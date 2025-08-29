import { Request, Response, NextFunction } from 'express';
import { UserService } from '../services/user.service';
import { UserRepository } from '../repositories/user.repository';
import { RoleEnumType } from '../entities/user.entity';
import AppError from '../utils/appError';

export class UserController {
  private userService: UserService;

  constructor() {
    const userRepository = new UserRepository();
    this.userService = new UserService(userRepository);
  }

  // Create a new user
  createUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userData = req.body;
      const user = await this.userService.createUser(userData);

      res.status(201).json({
        status: 'success',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all users with pagination
  getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      
      // Build filters from query params
      const filters: any = {};
      if (req.query.role) filters.role = req.query.role;
      if (req.query.verified !== undefined) filters.verified = req.query.verified === 'true';

      const result = await this.userService.getAllUsers(page, limit, filters);

      res.status(200).json({
        status: 'success',
        results: result.users.length,
        pagination: {
          currentPage: result.currentPage,
          totalPages: result.totalPages,
          total: result.total,
          hasNextPage: result.currentPage < result.totalPages,
          hasPrevPage: result.currentPage > 1,
        },
        data: {
          users: result.users,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get user by ID
  getUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const user = await this.userService.findUserById(id);

      res.status(200).json({
        status: 'success',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get current user profile
  getMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const profile = await this.userService.getUserProfile(userId);

      res.status(200).json({
        status: 'success',
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  };

  // Update user
  updateUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const requestingUserId = req.user?.id;
      
      if (!requestingUserId) {
        return next(new AppError('Authentication required', 401));
      }

      const updateData = req.body;
      const user = await this.userService.updateUser(id, updateData, requestingUserId);

      res.status(200).json({
        status: 'success',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update current user
  updateMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const updateData = req.body;
      const user = await this.userService.updateUser(userId, updateData, userId);

      res.status(200).json({
        status: 'success',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete user
  deleteUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const requestingUserId = req.user?.id;
      
      if (!requestingUserId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.userService.deleteUser(id, requestingUserId);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete current user account
  deleteMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.userService.deleteUser(userId, userId);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Update password
  updatePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return next(new AppError('Current password and new password are required', 400));
      }

      const user = await this.userService.updatePassword(
        userId,
        currentPassword,
        newPassword,
        userId
      );

      res.status(200).json({
        status: 'success',
        message: 'Password updated successfully',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update user role (admin only)
  updateUserRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { role } = req.body;
      const requestingUserId = req.user?.id;
      
      if (!requestingUserId) {
        return next(new AppError('Authentication required', 401));
      }

      if (!role || !Object.values(RoleEnumType).includes(role)) {
        return next(new AppError('Valid role is required', 400));
      }

      const user = await this.userService.updateUserRole(id, role, requestingUserId);

      res.status(200).json({
        status: 'success',
        message: 'User role updated successfully',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update verification status (admin only)
  updateVerificationStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { verified } = req.body;
      const requestingUserId = req.user?.id;
      
      if (!requestingUserId) {
        return next(new AppError('Authentication required', 401));
      }

      if (verified === undefined) {
        return next(new AppError('Verified status is required', 400));
      }

      const user = await this.userService.updateVerificationStatus(
        id,
        verified,
        requestingUserId
      );

      res.status(200).json({
        status: 'success',
        message: 'Verification status updated successfully',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update user photo
  updatePhoto = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const { photoUrl } = req.body;
      if (!photoUrl) {
        return next(new AppError('Photo URL is required', 400));
      }

      const user = await this.userService.updatePhoto(userId, photoUrl, userId);

      res.status(200).json({
        status: 'success',
        message: 'Photo updated successfully',
        data: {
          user,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get user statistics
  getUserStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const stats = await this.userService.getUserStats(id);

      res.status(200).json({
        status: 'success',
        data: {
          stats,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get current user statistics
  getMyStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const stats = await this.userService.getUserStats(userId);

      res.status(200).json({
        status: 'success',
        data: {
          stats,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Search users
  searchUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { q } = req.query;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!q) {
        return next(new AppError('Search query is required', 400));
      }

      const users = await this.userService.searchUsers(q as string, limit);

      res.status(200).json({
        status: 'success',
        results: users.length,
        data: {
          users,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get users by role
  getUsersByRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { role } = req.params;

      if (!Object.values(RoleEnumType).includes(role as RoleEnumType)) {
        return next(new AppError('Invalid role', 400));
      }

      const users = await this.userService.getUsersByRole(role as RoleEnumType);

      res.status(200).json({
        status: 'success',
        results: users.length,
        data: {
          users,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get recent users
  getRecentUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await this.userService.getRecentUsers(limit);

      res.status(200).json({
        status: 'success',
        results: users.length,
        data: {
          users,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get most active users
  getMostActiveUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const users = await this.userService.getMostActiveUsers(limit);

      res.status(200).json({
        status: 'success',
        results: users.length,
        data: {
          users,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get count by role
  getCountByRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const counts = await this.userService.getCountByRole();

      res.status(200).json({
        status: 'success',
        data: {
          counts,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Bulk create users (admin only)
  bulkCreateUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { users } = req.body;
      const requestingUserId = req.user?.id;
      
      if (!requestingUserId) {
        return next(new AppError('Authentication required', 401));
      }

      if (!users || !Array.isArray(users)) {
        return next(new AppError('Users array is required', 400));
      }

      const createdUsers = await this.userService.bulkCreateUsers(users, requestingUserId);

      res.status(201).json({
        status: 'success',
        results: createdUsers.length,
        message: `${createdUsers.length} users created successfully`,
        data: {
          users: createdUsers,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Logout user
  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.userService.logout(userId);

      res.status(200).json({
        status: 'success',
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  };
}