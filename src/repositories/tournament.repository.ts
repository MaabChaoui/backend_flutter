import { AppDataSource } from "../utils/data-source";
import { Match } from "../entities/match.entity";
import {
  Tournament,
  TournamentStatusEnumType,
  TournamentStageEnumType,
} from "../entities/tournament.entity";
import { User } from "../entities/user.entity";
import { Repository, FindOptionsWhere, FindManyOptions } from "typeorm";

export class TournamentRepository {
  private repository: Repository<Tournament>;

  constructor() {
    this.repository = AppDataSource.getRepository(Tournament);
  }

  // Create tournament
  async create(tournamentData: Partial<Tournament>): Promise<Tournament> {
    const tournament = this.repository.create(tournamentData);
    return await this.repository.save(tournament);
  }

  // Find tournament by ID with relations
  async findById(
    id: string,
    relations: string[] = []
  ): Promise<Tournament | null> {
    return await this.repository.findOne({
      where: { id },
      relations,
    });
  }

  // Find tournament by ID with all relations
  async findByIdWithRelations(id: string): Promise<Tournament | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ["createdBy", "players", "matches", "groups"],
    });
  }

  // Find all tournaments with pagination
  async findAll(
    page: number = 1,
    limit: number = 20,
    filters: Partial<Tournament> = {}
  ): Promise<{ tournaments: Tournament[]; total: number; totalPages: number }> {
    const skip = (page - 1) * limit;

    const whereConditions: FindOptionsWhere<Tournament> = {};
    if (filters.status) whereConditions.status = filters.status;
    if (filters.sport) whereConditions.sport = filters.sport;
    if (filters.created_by) whereConditions.created_by = filters.created_by;

    const [tournaments, total] = await this.repository.findAndCount({
      where: whereConditions,
      relations: ["createdBy"],
      order: { created_at: "DESC" },
      skip,
      take: limit,
    });

    return {
      tournaments,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  // Find tournaments by user
  async findByUser(userId: string): Promise<Tournament[]> {
    return await this.repository.find({
      where: { created_by: userId },
      relations: ["createdBy"],
      order: { created_at: "DESC" },
    });
  }

  // Update tournament
  async update(
    id: string,
    updateData: Partial<Tournament>
  ): Promise<Tournament | null> {
    await this.repository.update(id, updateData);
    return await this.findById(id);
  }

  // Delete tournament
  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  // Update tournament status
  async updateStatus(
    id: string,
    status: TournamentStatusEnumType
  ): Promise<Tournament | null> {
    await this.repository.update(id, { status });
    return await this.findById(id);
  }

  // Update tournament stage
  async updateStage(
    id: string,
    stage: TournamentStageEnumType
  ): Promise<Tournament | null> {
    await this.repository.update(id, { current_stage: stage });
    return await this.findById(id);
  }

  // Check if tournament exists
  async exists(id: string): Promise<boolean> {
    const count = await this.repository.count({ where: { id } });
    return count > 0;
  }

  // Get tournament statistics
  async getStats(id: string): Promise<{
    playersCount: number;
    matchesCount: number;
    completedMatches: number;
    groupsCount: number;
  } | null> {
    const tournament = await this.repository.findOne({
      where: { id },
      relations: ["players", "matches", "groups"],
    });

    if (!tournament) return null;

    const completedMatches = tournament.matches.filter(
      (match: Match) =>
        match.player1_score !== null && match.player2_score !== null
    ).length;

    return {
      playersCount: tournament.players.length,
      matchesCount: tournament.matches.length,
      completedMatches,
      groupsCount: tournament.groups.length,
    };
  }

  // Find tournaments by date range
  async findByDateRange(startDate: Date, endDate: Date): Promise<Tournament[]> {
    return await this.repository.find({
      where: {
        start_date: startDate,
        end_date: endDate,
      },
      relations: ["createdBy"],
      order: { start_date: "ASC" },
    });
  }

  // Get ongoing tournaments
  async getOngoingTournaments(): Promise<Tournament[]> {
    return await this.repository.find({
      where: { status: TournamentStatusEnumType.IN_PROGRESS },
      relations: ["createdBy"],
      order: { start_date: "ASC" },
    });
  }

  // Get upcoming tournaments
  async getUpcomingTournaments(): Promise<Tournament[]> {
    return await this.repository.find({
      where: { status: TournamentStatusEnumType.UPCOMING },
      relations: ["createdBy"],
      order: { start_date: "ASC" },
    });
  }
}
