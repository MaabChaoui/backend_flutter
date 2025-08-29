import { PlayerRepository } from '../repositories/player.repository';
import { TournamentRepository } from '../repositories/tournament.repository';
import { Player, GroupEnumType } from '../entities/player.entity';
import { TournamentStatusEnumType, TournamentStageEnumType } from '../entities/tournament.entity';
import AppError from '../utils/appError';

export class PlayerService {
  constructor(
    private playerRepository: PlayerRepository,
    private tournamentRepository: TournamentRepository
  ) {}

  // Add a new player to tournament
  async addPlayer(
    tournamentId: string,
    playerData: Partial<Player>,
    userId: string
  ): Promise<Player> {
    // Validate tournament exists and user has permission
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError('You can only add players to tournaments you created', 403);
    }

    // Check if tournament allows player modifications
    if (tournament.status === TournamentStatusEnumType.COMPLETED) {
      throw new AppError('Cannot add players to completed tournaments', 400);
    }

    if (tournament.current_stage !== TournamentStageEnumType.GROUP_STAGE) {
      throw new AppError('Cannot add players after group stage has started', 400);
    }

    // Validate player data
    if (!playerData.name || playerData.name.trim().length === 0) {
      throw new AppError('Player name is required', 400);
    }

    if (playerData.name.length > 50) {
      throw new AppError('Player name cannot exceed 50 characters', 400);
    }

    // Check if tournament is full
    const playerCount = await this.playerRepository.countByTournament(tournamentId);
    if (playerCount >= 16) {
      throw new AppError('Tournament is full (16 players maximum)', 400);
    }

    // Check if name is available
    const nameAvailable = await this.playerRepository.isNameAvailable(
      tournamentId,
      playerData.name.trim()
    );
    if (!nameAvailable) {
      throw new AppError('Player name already exists in this tournament', 400);
    }

    // Get next available player number
    let playerNumber = playerData.number;
    if (!playerNumber) {
      playerNumber = await this.playerRepository.getNextPlayerNumber(tournamentId);
    } else {
      // Validate custom number
      if (playerNumber < 1 || playerNumber > 16) {
        throw new AppError('Player number must be between 1 and 16', 400);
      }

      const numberAvailable = await this.playerRepository.isNumberAvailable(
        tournamentId,
        playerNumber
      );
      if (!numberAvailable) {
        throw new AppError('Player number already taken', 400);
      }
    }

    // Create player with default stats
    const player = await this.playerRepository.create({
      ...playerData,
      tournament_id: tournamentId,
      name: playerData.name.trim(),
      number: playerNumber,
      matches_played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goals_for: 0,
      goals_against: 0,
      points: 0,
    });

    return player;
  }

  // Get all players in a tournament
  async getPlayersByTournament(tournamentId: string): Promise<Player[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.playerRepository.findByTournament(tournamentId);
  }

  // Get player by ID
  async getPlayerById(id: string): Promise<Player> {
    const player = await this.playerRepository.findById(id);
    if (!player) {
      throw new AppError('Player not found', 404);
    }

    return player;
  }

  // Update player
  async updatePlayer(
    id: string,
    updateData: Partial<Player>,
    userId: string
  ): Promise<Player> {
    const player = await this.playerRepository.findById(id);
    if (!player) {
      throw new AppError('Player not found', 404);
    }

    // Check tournament ownership
    const tournament = await this.tournamentRepository.findById(player.tournament_id);
    if (!tournament || tournament.created_by !== userId) {
      throw new AppError('You can only update players in tournaments you created', 403);
    }

    // Check if tournament allows player modifications
    if (tournament.status === TournamentStatusEnumType.COMPLETED) {
      throw new AppError('Cannot update players in completed tournaments', 400);
    }

    if (tournament.current_stage !== TournamentStageEnumType.GROUP_STAGE) {
      throw new AppError('Cannot update players after group stage has started', 400);
    }

    // Validate name if being updated
    if (updateData.name && updateData.name.trim() !== player.name) {
      if (updateData.name.length > 50) {
        throw new AppError('Player name cannot exceed 50 characters', 400);
      }

      const nameAvailable = await this.playerRepository.isNameAvailable(
        player.tournament_id,
        updateData.name.trim(),
        id
      );
      if (!nameAvailable) {
        throw new AppError('Player name already exists in this tournament', 400);
      }
    }

    // Validate number if being updated
    if (updateData.number && updateData.number !== player.number) {
      if (updateData.number < 1 || updateData.number > 16) {
        throw new AppError('Player number must be between 1 and 16', 400);
      }

      const numberAvailable = await this.playerRepository.isNumberAvailable(
        player.tournament_id,
        updateData.number
      );
      if (!numberAvailable) {
        throw new AppError('Player number already taken', 400);
      }
    }

    // Don't allow direct stats updates through this method
    const { matches_played, wins, draws, losses, goals_for, goals_against, points, ...safeUpdateData } = updateData;

    const updatedPlayer = await this.playerRepository.update(id, {
      ...safeUpdateData,
      name: updateData.name?.trim(),
    });

    if (!updatedPlayer) {
      throw new AppError('Failed to update player', 500);
    }

    return updatedPlayer;
  }

  // Delete player
  async deletePlayer(id: string, userId: string): Promise<void> {
    const player = await this.playerRepository.findById(id);
    if (!player) {
      throw new AppError('Player not found', 404);
    }

    // Check tournament ownership
    const tournament = await this.tournamentRepository.findById(player.tournament_id);
    if (!tournament || tournament.created_by !== userId) {
      throw new AppError('You can only delete players from tournaments you created', 403);
    }

    // Check if tournament allows player modifications
    if (tournament.status === TournamentStatusEnumType.COMPLETED) {
      throw new AppError('Cannot delete players from completed tournaments', 400);
    }

    if (tournament.current_stage !== TournamentStageEnumType.GROUP_STAGE) {
      throw new AppError('Cannot delete players after group stage has started', 400);
    }

    const deleted = await this.playerRepository.delete(id);
    if (!deleted) {
      throw new AppError('Failed to delete player', 500);
    }
  }

  // Get players by group
  async getPlayersByGroup(tournamentId: string, group: GroupEnumType): Promise<Player[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.playerRepository.findByGroup(tournamentId, group);
  }

  // Get group standings
  async getGroupStandings(tournamentId: string, group: GroupEnumType): Promise<Player[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.playerRepository.getGroupStandings(tournamentId, group);
  }

  // Get all group standings
  async getAllGroupStandings(tournamentId: string): Promise<{
    [key in GroupEnumType]: Player[];
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const [groupA, groupB, groupC, groupD] = await Promise.all([
      this.playerRepository.getGroupStandings(tournamentId, GroupEnumType.A),
      this.playerRepository.getGroupStandings(tournamentId, GroupEnumType.B),
      this.playerRepository.getGroupStandings(tournamentId, GroupEnumType.C),
      this.playerRepository.getGroupStandings(tournamentId, GroupEnumType.D),
    ]);

    return {
      [GroupEnumType.A]: groupA,
      [GroupEnumType.B]: groupB,
      [GroupEnumType.C]: groupC,
      [GroupEnumType.D]: groupD,
    };
  }

  // Generate random groups
  async generateRandomGroups(tournamentId: string, userId: string): Promise<{
    [key in GroupEnumType]: Player[];
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError('You can only generate groups for tournaments you created', 403);
    }

    if (tournament.status !== TournamentStatusEnumType.UPCOMING) {
      throw new AppError('Groups can only be generated for upcoming tournaments', 400);
    }

    // Check if tournament has exactly 16 players
    const players = await this.playerRepository.findByTournament(tournamentId);
    if (players.length !== 16) {
      throw new AppError('Tournament must have exactly 16 players to generate groups', 400);
    }

    // Reset player stats
    await this.playerRepository.resetStatsForTournament(tournamentId);

    // Shuffle players randomly
    const shuffledPlayers = [...players].sort(() => Math.random() - 0.5);

    // Assign players to groups (4 players per group)
    const groupAssignments = [];
    const groups = [GroupEnumType.A, GroupEnumType.B, GroupEnumType.C, GroupEnumType.D];

    for (let i = 0; i < shuffledPlayers.length; i++) {
      const groupIndex = Math.floor(i / 4);
      groupAssignments.push({
        playerId: shuffledPlayers[i].id,
        group: groups[groupIndex],
      });
    }

    // Update players with group assignments
    await this.playerRepository.assignToGroups(tournamentId, groupAssignments);

    // Return grouped players
    return await this.getAllGroupStandings(tournamentId);
  }

  // Get qualified players (top 2 from each group)
  async getQualifiedPlayers(tournamentId: string): Promise<{
    groupWinners: Player[];
    groupRunnersUp: Player[];
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.playerRepository.getQualifiedPlayers(tournamentId);
  }

  // Update player statistics (internal method used by match service)
  async updatePlayerStats(
    playerId: string,
    stats: Partial<{
      matches_played: number;
      wins: number;
      draws: number;
      losses: number;
      goals_for: number;
      goals_against: number;
      points: number;
    }>
  ): Promise<Player> {
    const player = await this.playerRepository.findById(playerId);
    if (!player) {
      throw new AppError('Player not found', 404);
    }

    const updatedPlayer = await this.playerRepository.updateStats(playerId, stats);
    if (!updatedPlayer) {
      throw new AppError('Failed to update player statistics', 500);
    }

    return updatedPlayer;
  }

  // Get player statistics
  async getPlayerStats(id: string): Promise<Player['stats']> {
    const stats = await this.playerRepository.getPlayerStats(id);
    if (!stats) {
      throw new AppError('Player not found', 404);
    }

    return stats;
  }

  // Bulk create players
  async bulkCreatePlayers(
    tournamentId: string,
    playersData: Array<Partial<Player>>,
    userId: string
  ): Promise<Player[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError('You can only add players to tournaments you created', 403);
    }

    if (tournament.status !== TournamentStatusEnumType.UPCOMING) {
      throw new AppError('Cannot add players to tournaments that have started', 400);
    }

    // Validate total count
    const currentPlayerCount = await this.playerRepository.countByTournament(tournamentId);
    if (currentPlayerCount + playersData.length > 16) {
      throw new AppError('Tournament cannot have more than 16 players', 400);
    }

    // Validate and prepare player data
    const validatedPlayers = [];
    const usedNames = new Set();
    const usedNumbers = new Set();

    for (const playerData of playersData) {
      if (!playerData.name || playerData.name.trim().length === 0) {
        throw new AppError('All players must have a name', 400);
      }

      if (playerData.name.length > 50) {
        throw new AppError('Player names cannot exceed 50 characters', 400);
      }

      const name = playerData.name.trim();
      if (usedNames.has(name)) {
        throw new AppError(`Duplicate player name: ${name}`, 400);
      }
      usedNames.add(name);

      // Check if name exists in tournament
      const nameAvailable = await this.playerRepository.isNameAvailable(tournamentId, name);
      if (!nameAvailable) {
        throw new AppError(`Player name '${name}' already exists in tournament`, 400);
      }

      // Handle player number
      let playerNumber = playerData.number;
      if (!playerNumber) {
        playerNumber = await this.playerRepository.getNextPlayerNumber(tournamentId);
      } else {
        if (playerNumber < 1 || playerNumber > 16) {
          throw new AppError('Player numbers must be between 1 and 16', 400);
        }

        if (usedNumbers.has(playerNumber)) {
          throw new AppError(`Duplicate player number: ${playerNumber}`, 400);
        }

        const numberAvailable = await this.playerRepository.isNumberAvailable(
          tournamentId,
          playerNumber
        );
        if (!numberAvailable) {
          throw new AppError(`Player number ${playerNumber} is already taken`, 400);
        }
      }
      usedNumbers.add(playerNumber);

      validatedPlayers.push({
        ...playerData,
        tournament_id: tournamentId,
        name,
        number: playerNumber,
        matches_played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goals_for: 0,
        goals_against: 0,
        points: 0,
      });
    }

    return await this.playerRepository.bulkCreate(validatedPlayers);
  }
}