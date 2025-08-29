import { TournamentRepository } from "../repositories/tournament.repository";
import { PlayerRepository } from "../repositories/player.repository";
import { MatchRepository } from "../repositories/match.repository";
import {
  Tournament,
  TournamentStatusEnumType,
  TournamentStageEnumType,
} from "../entities/tournament.entity";
import AppError from "../utils/appError";
import { validateTournamentDates } from "../utils/validators";

export class TournamentService {
  constructor(
    private tournamentRepository: TournamentRepository,
    private playerRepository: PlayerRepository,
    private matchRepository: MatchRepository
  ) {}

  // Create a new tournament
  async createTournament(
    tournamentData: Partial<Tournament>,
    userId: string
  ): Promise<Tournament> {
    // Validate tournament data
    if (!tournamentData.name || tournamentData.name.trim().length === 0) {
      throw new AppError("Tournament name is required", 400);
    }

    if (tournamentData.name.length > 100) {
      throw new AppError("Tournament name cannot exceed 100 characters", 400);
    }

    if (!tournamentData.start_date || !tournamentData.end_date) {
      throw new AppError("Start date and end date are required", 400);
    }

    if (
      !validateTournamentDates(
        tournamentData.start_date,
        tournamentData.end_date
      )
    ) {
      throw new AppError("Start date must be before end date", 400);
    }

    // Set default values
    const tournament = await this.tournamentRepository.create({
      ...tournamentData,
      created_by: userId,
      status: TournamentStatusEnumType.UPCOMING,
      current_stage: TournamentStageEnumType.GROUP_STAGE,
    });

    return tournament;
  }

  // Get tournament by ID with all relations
  async getTournamentById(id: string): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findByIdWithRelations(
      id
    );

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    return tournament;
  }

  // Get all tournaments with pagination
  async getAllTournaments(
    page: number = 1,
    limit: number = 20,
    filters: Partial<Tournament> = {}
  ): Promise<{
    tournaments: Tournament[];
    total: number;
    totalPages: number;
    currentPage: number;
  }> {
    const result = await this.tournamentRepository.findAll(
      page,
      limit,
      filters
    );

    return {
      ...result,
      currentPage: page,
    };
  }

  // Get tournaments by user
  async getTournamentsByUser(userId: string): Promise<Tournament[]> {
    return await this.tournamentRepository.findByUser(userId);
  }

  // Update tournament
  async updateTournament(
    id: string,
    updateData: Partial<Tournament>,
    userId: string
  ): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    // Check if user is the creator
    if (tournament.created_by !== userId) {
      throw new AppError("You can only update tournaments you created", 403);
    }

    // Validate update restrictions
    if (tournament.status === TournamentStatusEnumType.COMPLETED) {
      throw new AppError("Cannot update completed tournaments", 400);
    }

    // Validate dates if they're being updated
    if (updateData.start_date || updateData.end_date) {
      const startDate = updateData.start_date || tournament.start_date;
      const endDate = updateData.end_date || tournament.end_date;

      if (!validateTournamentDates(startDate, endDate)) {
        throw new AppError("Start date must be before end date", 400);
      }
    }

    // Don't allow status changes through this method
    delete updateData.status;
    delete updateData.current_stage;

    const updatedTournament = await this.tournamentRepository.update(
      id,
      updateData
    );

    if (!updatedTournament) {
      throw new AppError("Failed to update tournament", 500);
    }

    return updatedTournament;
  }

  // Delete tournament
  async deleteTournament(id: string, userId: string): Promise<void> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    // Check if user is the creator
    if (tournament.created_by !== userId) {
      throw new AppError("You can only delete tournaments you created", 403);
    }

    // Check if tournament can be deleted
    if (tournament.status === TournamentStatusEnumType.IN_PROGRESS) {
      throw new AppError("Cannot delete tournament in progress", 400);
    }

    const deleted = await this.tournamentRepository.delete(id);

    if (!deleted) {
      throw new AppError("Failed to delete tournament", 500);
    }
  }

  // Start tournament (when groups are generated)
  async startTournament(id: string, userId: string): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError("You can only start tournaments you created", 403);
    }

    if (tournament.status !== TournamentStatusEnumType.UPCOMING) {
      throw new AppError("Tournament has already started or is completed", 400);
    }

    // Check if tournament has 16 players
    const playerCount = await this.playerRepository.countByTournament(id);
    if (playerCount !== 16) {
      throw new AppError(
        "Tournament must have exactly 16 players to start",
        400
      );
    }

    const updatedTournament = await this.tournamentRepository.updateStatus(
      id,
      TournamentStatusEnumType.IN_PROGRESS
    );

    return updatedTournament!;
  }

  // Complete tournament
  async completeTournament(id: string): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    if (tournament.status !== TournamentStatusEnumType.IN_PROGRESS) {
      throw new AppError("Tournament is not in progress", 400);
    }

    // Check if final match is completed
    const finalMatches = await this.matchRepository.findByType(
      id,
      "final" as any
    );
    if (finalMatches.length === 0 || !finalMatches[0].is_played) {
      throw new AppError(
        "Final match must be completed before tournament can be finished",
        400
      );
    }

    const updatedTournament = await this.tournamentRepository.updateStatus(
      id,
      TournamentStatusEnumType.COMPLETED
    );

    return updatedTournament!;
  }

  // Update tournament stage
  async updateTournamentStage(
    id: string,
    stage: TournamentStageEnumType
  ): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    if (tournament.status !== TournamentStatusEnumType.IN_PROGRESS) {
      throw new AppError("Tournament is not in progress", 400);
    }

    const updatedTournament = await this.tournamentRepository.updateStage(
      id,
      stage
    );

    return updatedTournament!;
  }

  // Get tournament statistics
  async getTournamentStats(id: string): Promise<{
    playersCount: number;
    matchesCount: number;
    completedMatches: number;
    groupsCount: number;
    matchStatsByType: any;
  }> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    const [basicStats, matchStats] = await Promise.all([
      this.tournamentRepository.getStats(id),
      this.matchRepository.getMatchStats(id),
    ]);

    if (!basicStats) {
      throw new AppError("Failed to get tournament statistics", 500);
    }

    return {
      ...basicStats,
      matchStatsByType: matchStats.byType,
    };
  }

  // Get ongoing tournaments
  async getOngoingTournaments(): Promise<Tournament[]> {
    return await this.tournamentRepository.getOngoingTournaments();
  }

  // Get upcoming tournaments
  async getUpcomingTournaments(): Promise<Tournament[]> {
    return await this.tournamentRepository.getUpcomingTournaments();
  }

  // Get tournaments by date range
  async getTournamentsByDateRange(
    startDate: Date,
    endDate: Date
  ): Promise<Tournament[]> {
    return await this.tournamentRepository.findByDateRange(startDate, endDate);
  }

  // Upload tournament banner
  async uploadBanner(
    id: string,
    bannerUrl: string,
    userId: string
  ): Promise<Tournament> {
    const tournament = await this.tournamentRepository.findById(id);

    if (!tournament) {
      throw new AppError("Tournament not found", 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError("You can only update tournaments you created", 403);
    }

    const updatedTournament = await this.tournamentRepository.update(id, {
      banner_image_url: bannerUrl,
    });

    return updatedTournament!;
  }

  // Check if tournament exists
  async tournamentExists(id: string): Promise<boolean> {
    return await this.tournamentRepository.exists(id);
  }

  // Validate tournament ownership
  async validateTournamentOwnership(
    id: string,
    userId: string
  ): Promise<boolean> {
    const tournament = await this.tournamentRepository.findById(id);
    return tournament?.created_by === userId;
  }
}
