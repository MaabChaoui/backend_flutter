import { AppDataSource } from '../utils/data-source';
import { Group } from '../entities/group.entity';
import { GroupEnumType } from '../entities/player.entity';
import { Repository, FindOptionsWhere } from 'typeorm';

export class GroupRepository {
  private repository: Repository<Group>;

  constructor() {
    this.repository = AppDataSource.getRepository(Group);
  }

  // Create group
  async create(groupData: Partial<Group>): Promise<Group> {
    const group = this.repository.create(groupData);
    return await this.repository.save(group);
  }

  // Find group by ID
  async findById(id: string): Promise<Group | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ['tournament'],
    });
  }

  // Find all groups in a tournament
  async findByTournament(tournamentId: string): Promise<Group[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId },
      relations: ['tournament'],
      order: { name: 'ASC' },
    });
  }

  // Find specific group by tournament and name
  async findByTournamentAndName(tournamentId: string, name: GroupEnumType): Promise<Group | null> {
    return await this.repository.findOne({
      where: { tournament_id: tournamentId, name },
      relations: ['tournament'],
    });
  }

  // Update group
  async update(id: string, updateData: Partial<Group>): Promise<Group | null> {
    await this.repository.update(id, updateData);
    return await this.findById(id);
  }

  // Delete group
  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0; //TODO
  }

  // Delete all groups for a tournament
  async deleteByTournament(tournamentId: string): Promise<void> {
    await this.repository.delete({ tournament_id: tournamentId });
  }

  // Create groups for a tournament
  async createGroupsForTournament(tournamentId: string, groupData: Array<{
    name: GroupEnumType;
    player_ids: string[];
  }>): Promise<Group[]> {
    const groups: Group[] = [];
    
    for (const data of groupData) {
      const group = await this.create({
        tournament_id: tournamentId,
        name: data.name,
        player_ids: data.player_ids,
        standings: [],
      });
      groups.push(group);
    }
    
    return groups;
  }

  // Update group standings
  async updateStandings(id: string, standings: Array<{
    player_id: string;
    position: number;
    points: number;
    goal_difference: number;
    goals_for: number;
    goals_against: number;
    matches_played: number;
    wins: number;
    draws: number;
    losses: number;
  }>): Promise<Group | null> {
    const group = await this.findById(id);
    if (!group) return null;

    group.standings = standings;
    return await this.repository.save(group);
  }

  // Update group standings by tournament and name
  async updateStandingsByName(
    tournamentId: string, 
    name: GroupEnumType, 
    standings: Group['standings']
  ): Promise<Group | null> {
    const group = await this.findByTournamentAndName(tournamentId, name);
    if (!group) return null;

    group.standings = standings;
    return await this.repository.save(group);
  }

  // Get all qualified players from all groups (top 2 from each)
  async getAllQualifiedPlayers(tournamentId: string): Promise<{
    groupWinners: string[];
    groupRunnersUp: string[];
    allQualified: string[];
  }> {
    const groups = await this.findByTournament(tournamentId);
    const groupWinners: string[] = [];
    const groupRunnersUp: string[] = [];
    const allQualified: string[] = [];

    for (const group of groups) {
      const qualified = group.getQualifiedPlayers();
      if (qualified.length >= 2) {
        groupWinners.push(qualified[0]);
        groupRunnersUp.push(qualified[1]);
        allQualified.push(...qualified);
      }
    }

    return { groupWinners, groupRunnersUp, allQualified };
  }

  // Get group standings with player details
  async getGroupStandingsWithPlayers(tournamentId: string, name: GroupEnumType): Promise<{
    group: Group;
    standings: Array<{
      player_id: string;
      position: number;
      points: number;
      goal_difference: number;
      goals_for: number;
      goals_against: number;
      matches_played: number;
      wins: number;
      draws: number;
      losses: number;
    }>;
  } | null> {
    const group = await this.findByTournamentAndName(tournamentId, name);
    if (!group) return null;

    return {
      group,
      standings: group.standings,
    };
  }

  // Check if all groups exist for a tournament
  async checkAllGroupsExist(tournamentId: string): Promise<boolean> {
    const groups = await this.findByTournament(tournamentId);
    const requiredGroups = [GroupEnumType.A, GroupEnumType.B, GroupEnumType.C, GroupEnumType.D];
    
    return requiredGroups.every(groupName => 
      groups.some(group => group.name === groupName)
    );
  }

  // Get group statistics
  async getGroupStats(tournamentId: string): Promise<{
    totalGroups: number;
    groupsWithStandings: number;
    completedGroups: number;
  }> {
    const groups = await this.findByTournament(tournamentId);
    
    const groupsWithStandings = groups.filter(group => group.standings.length > 0).length;
    const completedGroups = groups.filter(group => 
      group.standings.length > 0 && group.standings.every(standing => standing.matches_played > 0)
    ).length;

    return {
      totalGroups: groups.length,
      groupsWithStandings,
      completedGroups,
    };
  }

  // Recalculate and update standings for a group based on match results
  async recalculateStandings(tournamentId: string, name: GroupEnumType, playerStats: Array<{
    id: string;
    points: number;
    goal_difference: number;
    goals_for: number;
    goals_against: number;
    matches_played: number;
    wins: number;
    draws: number;
    losses: number;
  }>): Promise<Group | null> {
    const group = await this.findByTournamentAndName(tournamentId, name);
    if (!group) return null;

    // Sort players by points (desc), then goal difference (desc), then goals for (desc)
    const sortedPlayers = playerStats.sort((a, b) => {
      if (a.points !== b.points) {
        return b.points - a.points;
      }
      if (a.goal_difference !== b.goal_difference) {
        return b.goal_difference - a.goal_difference;
      }
      return b.goals_for - a.goals_for;
    });

    const standings = sortedPlayers.map((player, index) => ({
      player_id: player.id,
      position: index + 1,
      points: player.points,
      goal_difference: player.goal_difference,
      goals_for: player.goals_for,
      goals_against: player.goals_against,
      matches_played: player.matches_played,
      wins: player.wins,
      draws: player.draws,
      losses: player.losses,
    }));

    group.standings = standings;
    return await this.repository.save(group);
  }

  // Get specific group standings position
  async getPlayerPosition(tournamentId: string, name: GroupEnumType, playerId: string): Promise<number | null> {
    const group = await this.findByTournamentAndName(tournamentId, name);
    if (!group) return null;

    const standing = group.standings.find(s => s.player_id === playerId);
    return standing ? standing.position : null;
  }

  // Check if group stage is completed
  async isGroupStageCompleted(tournamentId: string): Promise<boolean> {
    const groups = await this.findByTournament(tournamentId);
    
    // Check if all 4 groups exist and have complete standings
    if (groups.length !== 4) return false;
    
    return groups.every(group => 
      group.standings.length === 4 && // 4 players per group
      group.standings.every(standing => standing.matches_played >= 3) // Each player plays 3 matches
    );
  }

  // Bulk create groups
  async bulkCreate(groupsData: Partial<Group>[]): Promise<Group[]> {
    const groups = this.repository.create(groupsData);
    return await this.repository.save(groups);
  }

  // Reset all groups for a tournament
  async resetTournamentGroups(tournamentId: string): Promise<void> {
    await this.deleteByTournament(tournamentId);
  }
}