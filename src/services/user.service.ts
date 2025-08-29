import config from 'config';
import { DeepPartial } from 'typeorm';
import { UserRepository } from '../repositories/user.repository';
import { User, RoleEnumType } from '../entities/user.entity';
import { CreateUserInput } from '../schemas/user.schema';
import AppError from '../utils/appError';
import redisClient from '../utils/connectRedis';
import { signJwt, verifyJwt } from '../utils/jwt';
import bcrypt from 'bcryptjs';

export class UserService {
  constructor(
    private userRepository: UserRepository
  ) {}

  // Create a new user
  async createUser(userData: DeepPartial<User>): Promise<User> {
    // Validate required fields
    if (!userData.email || userData.email.trim().length === 0) {
      throw new AppError('Email is required', 400);
    }

    if (!userData.username || userData.username.trim().length === 0) {
      throw new AppError('Username is required', 400);
    }

    if (!userData.name || userData.name.trim().length === 0) {
      throw new AppError('Name is required', 400);
    }

    if (!userData.password || userData.password.length < 8) {
      throw new AppError('Password must be at least 8 characters long', 400);
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
      throw new AppError('Invalid email format', 400);
    }

    // Check if email already exists
    const emailExists = await this.userRepository.emailExists(userData.email.toLowerCase());
    if (emailExists) {
      throw new AppError('Email already registered', 409);
    }

    // Check if username already exists
    const usernameExists = await this.userRepository.usernameExists(userData.username.toLowerCase());
    if (usernameExists) {
      throw new AppError('Username already taken', 409);
    }

    // Create user with default values
    const user = await this.userRepository.create({
      ...userData,
      email: userData.email.toLowerCase(),
      username: userData.username.toLowerCase(),
      name: userData.name.trim(),
      role: userData.role || RoleEnumType.VIEWER,
      verified: false,
      tournamentsCreated: 0,
    });

    return user;
  }

  // Find user by email
  async findUserByEmail(email: string): Promise<User | null> {
    if (!email || email.trim().length === 0) {
      throw new AppError('Email is required', 400);
    }

    return await this.userRepository.findByEmail(email.toLowerCase());
  }

  // Find user by ID
  async findUserById(userId: string): Promise<User | null> {
    if (!userId || userId.trim().length === 0) {
      throw new AppError('User ID is required', 400);
    }

    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    return user;
  }

  // Find user by username
  async findUserByUsername(username: string): Promise<User | null> {
    if (!username || username.trim().length === 0) {
      throw new AppError('Username is required', 400);
    }

    return await this.userRepository.findByUsername(username.toLowerCase());
  }

  // Find user by email or username (for login)
  async findUserByEmailOrUsername(emailOrUsername: string): Promise<User | null> {
    if (!emailOrUsername || emailOrUsername.trim().length === 0) {
      throw new AppError('Email or username is required', 400);
    }

    return await this.userRepository.findByEmailOrUsername(emailOrUsername.toLowerCase());
  }

  // Get all users with pagination
  async getAllUsers(
    page: number = 1,
    limit: number = 20,
    filters: Partial<User> = {}
  ): Promise<{
    users: User[];
    total: number;
    totalPages: number;
    currentPage: number;
  }> {
    if (page < 1) page = 1;
    if (limit < 1 || limit > 100) limit = 20;

    const result = await this.userRepository.findAll(page, limit, filters);

    return {
      ...result,
      currentPage: page,
    };
  }

  // Update user
  async updateUser(
    id: string,
    updateData: Partial<User>,
    requestingUserId: string
  ): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Users can only update themselves unless they're admin
    const requestingUser = await this.userRepository.findById(requestingUserId);
    if (!requestingUser) {
      throw new AppError('Requesting user not found', 404);
    }

    if (id !== requestingUserId && requestingUser.role !== RoleEnumType.ADMIN) {
      throw new AppError('You can only update your own profile', 403);
    }

    // Validate email if being updated
    if (updateData.email && updateData.email !== user.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(updateData.email)) {
        throw new AppError('Invalid email format', 400);
      }

      const emailExists = await this.userRepository.emailExists(updateData.email.toLowerCase(), id);
      if (emailExists) {
        throw new AppError('Email already registered', 409);
      }
    }

    // Validate username if being updated
    if (updateData.username && updateData.username !== user.username) {
      const usernameExists = await this.userRepository.usernameExists(updateData.username.toLowerCase(), id);
      if (usernameExists) {
        throw new AppError('Username already taken', 409);
      }
    }

    // Prevent role changes unless admin
    if (updateData.role && requestingUser.role !== RoleEnumType.ADMIN) {
      delete updateData.role;
    }

    // Prevent verification changes unless admin
    if (updateData.verified !== undefined && requestingUser.role !== RoleEnumType.ADMIN) {
      delete updateData.verified;
    }

    // Don't allow direct password updates through this method
    delete updateData.password;
    delete updateData.tournamentsCreated;

    const updatedUser = await this.userRepository.update(id, {
      ...updateData,
      email: updateData.email?.toLowerCase(),
      username: updateData.username?.toLowerCase(),
      name: updateData.name?.trim(),
    });

    if (!updatedUser) {
      throw new AppError('Failed to update user', 500);
    }

    return updatedUser;
  }

  // Delete user
  async deleteUser(id: string, requestingUserId: string): Promise<void> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Users can only delete themselves unless they're admin
    const requestingUser = await this.userRepository.findById(requestingUserId);
    if (!requestingUser) {
      throw new AppError('Requesting user not found', 404);
    }

    if (id !== requestingUserId && requestingUser.role !== RoleEnumType.ADMIN) {
      throw new AppError('You can only delete your own account', 403);
    }

    // Prevent deleting the last admin
    if (user.role === RoleEnumType.ADMIN) {
      const adminCount = await this.userRepository.countByRole();
      if (adminCount.admin <= 1) {
        throw new AppError('Cannot delete the last admin user', 400);
      }
    }

    const deleted = await this.userRepository.delete(id);
    if (!deleted) {
      throw new AppError('Failed to delete user', 500);
    }

    // Clear user session from Redis
    await redisClient.del(id);
  }

  // Update user password
  async updatePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
    requestingUserId: string
  ): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Users can only update their own password
    if (id !== requestingUserId) {
      throw new AppError('You can only update your own password', 403);
    }

    // Validate current password
    const isCurrentPasswordValid = await User.comparePasswords(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw new AppError('Current password is incorrect', 400);
    }

    // Validate new password
    if (!newPassword || newPassword.length < 8) {
      throw new AppError('New password must be at least 8 characters long', 400);
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    const updatedUser = await this.userRepository.updatePassword(id, hashedPassword);
    if (!updatedUser) {
      throw new AppError('Failed to update password', 500);
    }

    // Clear user session to force re-login
    await redisClient.del(id);

    return updatedUser;
  }

  // Update user role (admin only)
  async updateUserRole(
    id: string,
    role: RoleEnumType,
    requestingUserId: string
  ): Promise<User> {
    const requestingUser = await this.userRepository.findById(requestingUserId);
    if (!requestingUser || requestingUser.role !== RoleEnumType.ADMIN) {
      throw new AppError('Only administrators can update user roles', 403);
    }

    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Prevent removing admin role from the last admin
    if (user.role === RoleEnumType.ADMIN && role !== RoleEnumType.ADMIN) {
      const adminCount = await this.userRepository.countByRole();
      if (adminCount.admin <= 1) {
        throw new AppError('Cannot remove admin role from the last administrator', 400);
      }
    }

    const updatedUser = await this.userRepository.updateRole(id, role);
    if (!updatedUser) {
      throw new AppError('Failed to update user role', 500);
    }

    return updatedUser;
  }

  // Update verification status (admin only)
  async updateVerificationStatus(
    id: string,
    verified: boolean,
    requestingUserId: string
  ): Promise<User> {
    const requestingUser = await this.userRepository.findById(requestingUserId);
    if (!requestingUser || requestingUser.role !== RoleEnumType.ADMIN) {
      throw new AppError('Only administrators can update verification status', 403);
    }

    const updatedUser = await this.userRepository.updateVerificationStatus(id, verified);
    if (!updatedUser) {
      throw new AppError('Failed to update verification status', 500);
    }

    return updatedUser;
  }

  // Update user photo
  async updatePhoto(id: string, photoUrl: string, requestingUserId: string): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Users can only update their own photo
    if (id !== requestingUserId) {
      throw new AppError('You can only update your own photo', 403);
    }

    const updatedUser = await this.userRepository.updatePhoto(id, photoUrl);
    if (!updatedUser) {
      throw new AppError('Failed to update photo', 500);
    }

    return updatedUser;
  }

  // Get user statistics
  async getUserStats(id: string): Promise<{
    tournamentsCreated: number;
    totalMatches: number;
    totalPlayers: number;
  }> {
    const stats = await this.userRepository.getUserStats(id);
    if (!stats) {
      throw new AppError('User not found', 404);
    }

    return stats;
  }

  // Get user profile with statistics
  async getUserProfile(id: string): Promise<{
    user: User;
    stats: {
      tournamentsCreated: number;
      totalMatches: number;
      totalPlayers: number;
    };
  }> {
    const profile = await this.userRepository.getUserProfile(id);
    if (!profile) {
      throw new AppError('User not found', 404);
    }

    return profile;
  }

  // Search users
  async searchUsers(query: string, limit: number = 10): Promise<User[]> {
    if (!query || query.trim().length < 2) {
      throw new AppError('Search query must be at least 2 characters long', 400);
    }

    if (limit < 1 || limit > 50) limit = 10;

    return await this.userRepository.searchUsers(query.trim(), limit);
  }

  // Get users by role
  async getUsersByRole(role: RoleEnumType): Promise<User[]> {
    return await this.userRepository.findByRole(role);
  }

  // Get recent users
  async getRecentUsers(limit: number = 10): Promise<User[]> {
    if (limit < 1 || limit > 50) limit = 10;
    return await this.userRepository.getRecentUsers(limit);
  }

  // Get most active users
  async getMostActiveUsers(limit: number = 10): Promise<User[]> {
    if (limit < 1 || limit > 50) limit = 10;
    return await this.userRepository.getMostActiveUsers(limit);
  }

  // Increment tournaments created count
  async incrementTournamentsCreated(id: string): Promise<User> {
    const updatedUser = await this.userRepository.incrementTournamentsCreated(id);
    if (!updatedUser) {
      throw new AppError('Failed to update tournaments count', 500);
    }
    return updatedUser;
  }

  // Decrement tournaments created count
  async decrementTournamentsCreated(id: string): Promise<User> {
    const updatedUser = await this.userRepository.decrementTournamentsCreated(id);
    if (!updatedUser) {
      throw new AppError('Failed to update tournaments count', 500);
    }
    return updatedUser;
  }

  // Authentication helper methods
  async signTokens(user: User): Promise<{ access_token: string; refresh_token: string }> {
    // 1. Create Session in Redis
    await redisClient.set(user.id, JSON.stringify(user), {
      EX: config.get<number>('redisCacheExpiresIn') * 60,
    });

    // 2. Create Access and Refresh tokens
    const access_token = signJwt({ sub: user.id }, 'accessTokenPrivateKey', {
      expiresIn: `${config.get<number>('accessTokenExpiresIn')}m`,
    });

    const refresh_token = signJwt({ sub: user.id }, 'refreshTokenPrivateKey', {
      expiresIn: `${config.get<number>('refreshTokenExpiresIn')}m`,
    });

    return { access_token, refresh_token };
  }

  // Logout user
  async logout(userId: string): Promise<void> {
    await redisClient.del(userId);
  }

  // Validate user exists
  async userExists(id: string): Promise<boolean> {
    return await this.userRepository.exists(id);
  }

  // Get count by role
  async getCountByRole(): Promise<{
    admin: number;
    viewer: number;
    total: number;
  }> {
    return await this.userRepository.countByRole();
  }

  // Bulk create users (admin only)
  async bulkCreateUsers(
    usersData: DeepPartial<User>[],
    requestingUserId: string
  ): Promise<User[]> {
    const requestingUser = await this.userRepository.findById(requestingUserId);
    if (!requestingUser || requestingUser.role !== RoleEnumType.ADMIN) {
      throw new AppError('Only administrators can bulk create users', 403);
    }

    // Validate each user data
    for (const userData of usersData) {
      if (!userData.email || !userData.username || !userData.name || !userData.password) {
        throw new AppError('All users must have email, username, name, and password', 400);
      }

      // Check for duplicates within the batch
      const emails = usersData.map(u => u.email?.toLowerCase());
      const usernames = usersData.map(u => u.username?.toLowerCase());
      
      if (new Set(emails).size !== emails.length) {
        throw new AppError('Duplicate emails found in batch', 400);
      }
      
      if (new Set(usernames).size !== usernames.length) {
        throw new AppError('Duplicate usernames found in batch', 400);
      }
    }

    // Process each user with validation
    const validatedUsers = [];
    for (const userData of usersData) {
      // Check if email/username already exists
      const emailExists = await this.userRepository.emailExists(userData.email!.toLowerCase());
      if (emailExists) {
        throw new AppError(`Email ${userData.email} already registered`, 409);
      }

      const usernameExists = await this.userRepository.usernameExists(userData.username!.toLowerCase());
      if (usernameExists) {
        throw new AppError(`Username ${userData.username} already taken`, 409);
      }

      validatedUsers.push({
        ...userData,
        email: userData.email!.toLowerCase(),
        username: userData.username!.toLowerCase(),
        name: userData.name!.trim(),
        role: userData.role || RoleEnumType.VIEWER,
        verified: false,
        tournamentsCreated: 0,
      });
    }

    return await this.userRepository.bulkCreate(validatedUsers);
  }
}