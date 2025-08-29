import { AppDataSource } from '../utils/data-source';
import { Player, GroupEnumType } from "../entities/player.entity";
import { Repository, FindOptionsWhere } from "typeorm";

export class PlayerRepository {
  private repository: Repository<Player>;

  constructor() {
    this.repository = AppDataSource.getRepository(Player);
  }

  // Create player
  async create(playerData: Partial<Player>): Promise<Player> {
    const player = this.repository.create(playerData);
    return await this.repository.save(player);
  }

  // Find player by ID
  async findById(id: string): Promise<Player | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ["tournament"],
    });
  }

  // Find all players in a tournament
  async findByTournament(tournamentId: string): Promise<Player[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId },
      relations: ["tournament"],
      order: { number: "ASC" },
    });
  }

  // Find players by group
  async findByGroup(
    tournamentId: string,
    group: GroupEnumType
  ): Promise<Player[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId, group },
      relations: ["tournament"],
      order: { number: "ASC" },
    });
  }

  // Find player by tournament and number
  async findByTournamentAndNumber(
    tournamentId: string,
    number: number
  ): Promise<Player | null> {
    return await this.repository.findOne({
      where: { tournament_id: tournamentId, number },
      relations: ["tournament"],
    });
  }

  // Find player by tournament and name
  async findByTournamentAndName(
    tournamentId: string,
    name: string
  ): Promise<Player | null> {
    return await this.repository.findOne({
      where: { tournament_id: tournamentId, name },
      relations: ["tournament"],
    });
  }

  // Update player
  async update(
    id: string,
    updateData: Partial<Player>
  ): Promise<Player | null> {
    await this.repository.update(id, updateData);
    return await this.findById(id);
  }

  // Delete player
  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  // Get next available player number
  async getNextPlayerNumber(tournamentId: string): Promise<number> {
    const players = await this.repository.find({
      where: { tournament_id: tournamentId },
      select: ["number"],
      order: { number: "ASC" },
    });

    for (let i = 1; i <= 16; i++) {
      if (!players.some((player: Player) => player.number === i)) {
        return i;
      }
    }

    throw new Error("Tournament is full (16 players maximum)");
  }

  // Check if player number is available
  async isNumberAvailable(
    tournamentId: string,
    number: number
  ): Promise<boolean> {
    const count = await this.repository.count({
      where: { tournament_id: tournamentId, number },
    });
    return count === 0;
  }

  // Check if player name is available
  async isNameAvailable(
    tournamentId: string,
    name: string,
    excludeId?: string
  ): Promise<boolean> {
    const whereConditions: FindOptionsWhere<Player> = {
      tournament_id: tournamentId,
      name,
    };

    if (excludeId) {
      whereConditions.id = { not: excludeId } as any;
    }

    const count = await this.repository.count({ where: whereConditions });
    return count === 0;
  }

  // Count players in tournament
  async countByTournament(tournamentId: string): Promise<number> {
    return await this.repository.count({
      where: { tournament_id: tournamentId },
    });
  }

  // Update player statistics
  async updateStats(
    id: string,
    stats: Partial<{
      matches_played: number;
      wins: number;
      draws: number;
      losses: number;
      goals_for: number;
      goals_against: number;
      points: number;
    }>
  ): Promise<Player | null> {
    await this.repository.update(id, stats);
    return await this.findById(id);
  }

  // Reset all player stats in tournament
  async resetStatsForTournament(tournamentId: string): Promise<void> {
    await this.repository.update(
      { tournament_id: tournamentId },
      {
        matches_played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goals_for: 0,
        goals_against: 0,
        points: 0,
      }
    );
  }

  // Assign players to groups
  async assignToGroups(
    tournamentId: string,
    groupAssignments: Array<{
      playerId: string;
      group: GroupEnumType;
    }>
  ): Promise<void> {
    for (const assignment of groupAssignments) {
      await this.repository.update(assignment.playerId, {
        group: assignment.group,
      });
    }
  }

  // Get players by group with standings
  async getGroupStandings(
    tournamentId: string,
    group: GroupEnumType
  ): Promise<Player[]> {
    const players = await this.repository.find({
      where: { tournament_id: tournamentId, group },
      relations: ["tournament"],
    });

    // Sort by standings: Points (desc) → Goal Difference (desc) → Goals For (desc)
    return players.sort((a: Player, b: Player) => {
      if (a.points !== b.points) {
        return b.points - a.points;
      }
      const goalDiffA = a.goals_for - a.goals_against;
      const goalDiffB = b.goals_for - b.goals_against;
      if (goalDiffA !== goalDiffB) {
        return goalDiffB - goalDiffA;
      }
      return b.goals_for - a.goals_for;
    });
  }

  // Get qualified players from all groups (top 2 from each group)
  async getQualifiedPlayers(tournamentId: string): Promise<{
    groupWinners: Player[];
    groupRunnersUp: Player[];
  }> {
    const groups = [
      GroupEnumType.A,
      GroupEnumType.B,
      GroupEnumType.C,
      GroupEnumType.D,
    ];
    const groupWinners: Player[] = [];
    const groupRunnersUp: Player[] = [];

    for (const group of groups) {
      const standings = await this.getGroupStandings(tournamentId, group);
      if (standings.length >= 2) {
        groupWinners.push(standings[0]);
        groupRunnersUp.push(standings[1]);
      }
    }

    return { groupWinners, groupRunnersUp };
  }

  // Bulk create players
  async bulkCreate(playersData: Partial<Player>[]): Promise<Player[]> {
    const players = this.repository.create(playersData);
    return await this.repository.save(players);
  }

  // Get player statistics
  async getPlayerStats(id: string): Promise<Player["stats"] | null> {
    const player = await this.findById(id);
    return player ? player.stats : null;
  }
}
