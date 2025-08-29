import { AppDataSource } from "../utils/data-source";
import { User, RoleEnumType } from "../entities/user.entity";
import { Repository, FindOptionsWhere } from "typeorm";

export class UserRepository {
  private repository: Repository<User>;

  constructor() {
    this.repository = AppDataSource.getRepository(User);
  }

  // Create user
  async create(userData: Partial<User>): Promise<User> {
    const user = this.repository.create(userData);
    return await this.repository.save(user);
  }

  // Find user by ID
  async findById(id: string): Promise<User | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ["tournaments"],
    });
  }

  // Find user by email
  async findByEmail(email: string): Promise<User | null> {
    return await this.repository.findOne({
      where: { email },
    });
  }

  // Find user by username
  async findByUsername(username: string): Promise<User | null> {
    return await this.repository.findOne({
      where: { username },
    });
  }

  // Find user by email or username
  async findByEmailOrUsername(emailOrUsername: string): Promise<User | null> {
    return await this.repository.findOne({
      where: [{ email: emailOrUsername }, { username: emailOrUsername }],
    });
  }

  // Find all users with pagination
  async findAll(
    page: number = 1,
    limit: number = 20,
    filters: Partial<User> = {}
  ): Promise<{ users: User[]; total: number; totalPages: number }> {
    const skip = (page - 1) * limit;

    const whereConditions: FindOptionsWhere<User> = {};
    if (filters.role) whereConditions.role = filters.role;
    if (filters.verified !== undefined)
      whereConditions.verified = filters.verified;

    const [users, total] = await this.repository.findAndCount({
      where: whereConditions,
      relations: ["tournaments"],
      order: { created_at: "DESC" },
      skip,
      take: limit,
    });

    return {
      users,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  // Update user
  async update(id: string, updateData: Partial<User>): Promise<User | null> {
    await this.repository.update(id, updateData);
    return await this.findById(id);
  }

  // Delete user
  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  // Check if user exists
  async exists(id: string): Promise<boolean> {
    const count = await this.repository.count({ where: { id } });
    return count > 0;
  }

  // Check if email exists
  async emailExists(email: string, excludeId?: string): Promise<boolean> {
    const whereConditions: FindOptionsWhere<User> = { email };
    if (excludeId) {
      whereConditions.id = { not: excludeId } as any;
    }

    const count = await this.repository.count({ where: whereConditions });
    return count > 0;
  }

  // Check if username exists
  async usernameExists(username: string, excludeId?: string): Promise<boolean> {
    const whereConditions: FindOptionsWhere<User> = { username };
    if (excludeId) {
      whereConditions.id = { not: excludeId } as any;
    }

    const count = await this.repository.count({ where: whereConditions });
    return count > 0;
  }

  // Update user role
  async updateRole(id: string, role: RoleEnumType): Promise<User | null> {
    await this.repository.update(id, { role });
    return await this.findById(id);
  }

  // Update user verification status
  async updateVerificationStatus(
    id: string,
    verified: boolean
  ): Promise<User | null> {
    await this.repository.update(id, { verified });
    return await this.findById(id);
  }

  // Update user password
  async updatePassword(
    id: string,
    hashedPassword: string
  ): Promise<User | null> {
    await this.repository.update(id, { password: hashedPassword });
    return await this.findById(id);
  }

  // Update user photo
  async updatePhoto(id: string, photo: string): Promise<User | null> {
    await this.repository.update(id, { photo });
    return await this.findById(id);
  }

  // Increment tournaments created count
  async incrementTournamentsCreated(id: string): Promise<User | null> {
    const user = await this.findById(id);
    if (!user) return null;

    await this.repository.update(id, {
      tournamentsCreated: user.tournamentsCreated + 1,
    });
    return await this.findById(id);
  }

  // Decrement tournaments created count
  async decrementTournamentsCreated(id: string): Promise<User | null> {
    const user = await this.findById(id);
    if (!user) return null;

    const newCount = Math.max(0, user.tournamentsCreated - 1);
    await this.repository.update(id, {
      tournamentsCreated: newCount,
    });
    return await this.findById(id);
  }

  // Get users by role
  async findByRole(role: RoleEnumType): Promise<User[]> {
    return await this.repository.find({
      where: { role },
      relations: ["tournaments"],
      order: { created_at: "DESC" },
    });
  }

  // Get admin users
  async getAdminUsers(): Promise<User[]> {
    return await this.findByRole(RoleEnumType.ADMIN);
  }

  // Get viewer users
  async getViewerUsers(): Promise<User[]> {
    return await this.findByRole(RoleEnumType.VIEWER);
  }

  // Get verified users
  async getVerifiedUsers(): Promise<User[]> {
    return await this.repository.find({
      where: { verified: true },
      relations: ["tournaments"],
      order: { created_at: "DESC" },
    });
  }

  // Get unverified users
  async getUnverifiedUsers(): Promise<User[]> {
    return await this.repository.find({
      where: { verified: false },
      relations: ["tournaments"],
      order: { created_at: "DESC" },
    });
  }

  // Get user statistics
  async getUserStats(id: string): Promise<{
    tournamentsCreated: number;
    totalMatches: number;
    totalPlayers: number;
  } | null> {
    const user = await this.repository.findOne({
      where: { id },
      relations: ["tournaments", "tournaments.matches", "tournaments.players"],
    });

    if (!user) return null;

    const totalMatches = user.tournaments.reduce(
      (sum, tournament) => sum + (tournament.matches?.length || 0),
      0
    );

    const totalPlayers = user.tournaments.reduce(
      (sum, tournament) => sum + (tournament.players?.length || 0),
      0
    );

    return {
      tournamentsCreated: user.tournamentsCreated,
      totalMatches,
      totalPlayers,
    };
  }

  // Search users by name, email, or username
  async searchUsers(query: string, limit: number = 10): Promise<User[]> {
    return await this.repository
      .createQueryBuilder("user")
      .where("user.name ILIKE :query", { query: `%${query}%` })
      .orWhere("user.email ILIKE :query", { query: `%${query}%` })
      .orWhere("user.username ILIKE :query", { query: `%${query}%` })
      .limit(limit)
      .getMany();
  }

  // Get recent users
  async getRecentUsers(limit: number = 10): Promise<User[]> {
    return await this.repository.find({
      order: { created_at: "DESC" },
      take: limit,
      relations: ["tournaments"],
    });
  }

  // Get most active users (by tournaments created)
  async getMostActiveUsers(limit: number = 10): Promise<User[]> {
    return await this.repository.find({
      order: { tournamentsCreated: "DESC" },
      take: limit,
      relations: ["tournaments"],
    });
  }

  // Bulk create users
  async bulkCreate(usersData: Partial<User>[]): Promise<User[]> {
    const users = this.repository.create(usersData);
    return await this.repository.save(users);
  }

  // Count users by role
  async countByRole(): Promise<{
    admin: number;
    viewer: number;
    total: number;
  }> {
    const [admin, viewer, total] = await Promise.all([
      this.repository.count({ where: { role: RoleEnumType.ADMIN } }),
      this.repository.count({ where: { role: RoleEnumType.VIEWER } }),
      this.repository.count(),
    ]);

    return { admin, viewer, total };
  }

  // Get user profile with statistics
  async getUserProfile(id: string): Promise<{
    user: User;
    stats: {
      tournamentsCreated: number;
      totalMatches: number;
      totalPlayers: number;
    };
  } | null> {
    const user = await this.repository.findOne({
      where: { id },
      relations: ["tournaments", "tournaments.matches", "tournaments.players"],
    });

    if (!user) return null;

    const stats = await this.getUserStats(id);
    if (!stats) return null;

    return { user, stats };
  }
}
