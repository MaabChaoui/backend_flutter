import { GroupRepository } from '../repositories/group.repository';
import { PlayerRepository } from '../repositories/player.repository';
import { TournamentRepository } from '../repositories/tournament.repository';
import { Group } from '../entities/group.entity';
import { GroupEnumType } from '../entities/player.entity';
import { TournamentStatusEnumType, TournamentStageEnumType } from '../entities/tournament.entity';
import AppError from '../utils/appError';

export class GroupService {
  constructor(
    private groupRepository: GroupRepository,
    private playerRepository: PlayerRepository,
    private tournamentRepository: TournamentRepository
  ) {}

  // Create groups for a tournament
  async createGroupsForTournament(
    tournamentId: string,
    groupData: Array<{
      name: GroupEnumType;
      player_ids: string[];
    }>,
    userId: string
  ): Promise<Group[]> {
    // Validate tournament exists and user has permission
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError('You can only create groups for tournaments you created', 403);
    }

    // Check if tournament allows group creation
    if (tournament.status !== TournamentStatusEnumType.UPCOMING) {
      throw new AppError('Groups can only be created for upcoming tournaments', 400);
    }

    // Validate group data
    if (groupData.length !== 4) {
      throw new AppError('Tournament must have exactly 4 groups', 400);
    }

    const requiredGroups = [GroupEnumType.A, GroupEnumType.B, GroupEnumType.C, GroupEnumType.D];
    const providedGroups = groupData.map(g => g.name);
    
    if (!requiredGroups.every(group => providedGroups.includes(group))) {
      throw new AppError('All groups (A, B, C, D) must be provided', 400);
    }

    // Validate each group has exactly 4 players
    for (const group of groupData) {
      if (group.player_ids.length !== 4) {
        throw new AppError(`Group ${group.name} must have exactly 4 players`, 400);
      }
    }

    // Validate all players exist and belong to tournament
    const allPlayerIds = groupData.flatMap(g => g.player_ids);
    if (allPlayerIds.length !== 16) {
      throw new AppError('Tournament must have exactly 16 players', 400);
    }

    // Check for duplicate player assignments
    const uniquePlayerIds = new Set(allPlayerIds);
    if (uniquePlayerIds.size !== 16) {
      throw new AppError('Players cannot be assigned to multiple groups', 400);
    }

    // Verify all players exist and belong to this tournament
    for (const playerId of allPlayerIds) {
      const player = await this.playerRepository.findById(playerId);
      if (!player) {
        throw new AppError(`Player with ID ${playerId} not found`, 404);
      }
      if (player.tournament_id !== tournamentId) {
        throw new AppError(`Player ${playerId} does not belong to this tournament`, 400);
      }
    }

    // Delete existing groups if any
    await this.groupRepository.deleteByTournament(tournamentId);

    // Create groups
    const groups = await this.groupRepository.createGroupsForTournament(tournamentId, groupData);

    // Update player group assignments
    for (const groupInfo of groupData) {
      for (const playerId of groupInfo.player_ids) {
        await this.playerRepository.update(playerId, { group: groupInfo.name });
      }
    }

    return groups;
  }

  // Get all groups for a tournament
  async getGroupsByTournament(tournamentId: string): Promise<Group[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.groupRepository.findByTournament(tournamentId);
  }

  // Get specific group by tournament and name
  async getGroupByName(tournamentId: string, name: GroupEnumType): Promise<Group> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const group = await this.groupRepository.findByTournamentAndName(tournamentId, name);
    if (!group) {
      throw new AppError(`Group ${name} not found in this tournament`, 404);
    }

    return group;
  }

  // Update group standings
  async updateGroupStandings(
    tournamentId: string,
    name: GroupEnumType,
    standings: Group['standings']
  ): Promise<Group> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const group = await this.groupRepository.findByTournamentAndName(tournamentId, name);
    if (!group) {
      throw new AppError(`Group ${name} not found`, 404);
    }

    // Validate standings data
    if (standings.length !== 4) {
      throw new AppError('Group standings must have exactly 4 players', 400);
    }

    // Validate all players belong to this group
    const groupPlayerIds = new Set(group.player_ids);
    for (const standing of standings) {
      if (!groupPlayerIds.has(standing.player_id)) {
        throw new AppError(`Player ${standing.player_id} does not belong to group ${name}`, 400);
      }
    }

    // Validate positions are unique and sequential (1-4)
    const positions = standings.map(s => s.position).sort();
    if (JSON.stringify(positions) !== JSON.stringify([1, 2, 3, 4])) {
      throw new AppError('Standings positions must be unique and sequential (1-4)', 400);
    }

    const updatedGroup = await this.groupRepository.updateStandingsByName(tournamentId, name, standings);
    if (!updatedGroup) {
      throw new AppError('Failed to update group standings', 500);
    }

    return updatedGroup;
  }

  // Recalculate standings based on player statistics
  async recalculateGroupStandings(
    tournamentId: string,
    name: GroupEnumType
  ): Promise<Group> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const group = await this.groupRepository.findByTournamentAndName(tournamentId, name);
    if (!group) {
      throw new AppError(`Group ${name} not found`, 404);
    }

    // Get current player statistics
    const players = await this.playerRepository.findByGroup(tournamentId, name);
    if (players.length !== 4) {
      throw new AppError(`Group ${name} must have exactly 4 players`, 400);
    }

    // Prepare player stats for sorting
    const playerStats = players.map(player => ({
      id: player.id,
      points: player.points,
      goal_difference: player.goal_difference,
      goals_for: player.goals_for,
      goals_against: player.goals_against,
      matches_played: player.matches_played,
      wins: player.wins,
      draws: player.draws,
      losses: player.losses,
    }));

    const updatedGroup = await this.groupRepository.recalculateStandings(tournamentId, name, playerStats);
    if (!updatedGroup) {
      throw new AppError('Failed to recalculate group standings', 500);
    }

    return updatedGroup;
  }

  // Get group standings with player details
  async getGroupStandingsWithDetails(tournamentId: string, name: GroupEnumType): Promise<{
    group: Group;
    standings: Array<{
      player_id: string;
      player_name: string;
      player_number: number;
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
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const groupData = await this.groupRepository.getGroupStandingsWithPlayers(tournamentId, name);
    if (!groupData) {
      throw new AppError(`Group ${name} not found`, 404);
    }

    // Get player details
    const players = await this.playerRepository.findByGroup(tournamentId, name);
    const playerMap = new Map(players.map(p => [p.id, p]));

    const detailedStandings = groupData.standings.map(standing => {
      const player = playerMap.get(standing.player_id);
      if (!player) {
        throw new AppError(`Player ${standing.player_id} not found`, 404);
      }

      return {
        ...standing,
        player_name: player.name,
        player_number: player.number,
      };
    });

    return {
      group: groupData.group,
      standings: detailedStandings,
    };
  }

  // Get all qualified players (top 2 from each group)
  async getAllQualifiedPlayers(tournamentId: string): Promise<{
    groupWinners: string[];
    groupRunnersUp: string[];
    allQualified: string[];
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Check if group stage is completed
    const groupStageComplete = await this.isGroupStageCompleted(tournamentId);
    if (!groupStageComplete) {
      throw new AppError('Group stage must be completed to get qualified players', 400);
    }

    return await this.groupRepository.getAllQualifiedPlayers(tournamentId);
  }

  // Check if group stage is completed
  async isGroupStageCompleted(tournamentId: string): Promise<boolean> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.groupRepository.isGroupStageCompleted(tournamentId);
  }

  // Get group statistics
  async getGroupStats(tournamentId: string): Promise<{
    totalGroups: number;
    groupsWithStandings: number;
    completedGroups: number;
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.groupRepository.getGroupStats(tournamentId);
  }

  // Get player position in group
  async getPlayerPosition(
    tournamentId: string,
    name: GroupEnumType,
    playerId: string
  ): Promise<number> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const position = await this.groupRepository.getPlayerPosition(tournamentId, name, playerId);
    if (position === null) {
      throw new AppError('Player position not found in group standings', 404);
    }

    return position;
  }

  // Delete group
  async deleteGroup(id: string, userId: string): Promise<void> {
    const group = await this.groupRepository.findById(id);
    if (!group) {
      throw new AppError('Group not found', 404);
    }

    // Check tournament ownership
    const tournament = await this.tournamentRepository.findById(group.tournament_id);
    if (!tournament || tournament.created_by !== userId) {
      throw new AppError('You can only delete groups from tournaments you created', 403);
    }

    // Check if tournament allows group deletion
    if (tournament.status === TournamentStatusEnumType.COMPLETED) {
      throw new AppError('Cannot delete groups from completed tournaments', 400);
    }

    if (tournament.current_stage !== TournamentStageEnumType.GROUP_STAGE) {
      throw new AppError('Cannot delete groups after group stage', 400);
    }

    const deleted = await this.groupRepository.delete(id);
    if (!deleted) {
      throw new AppError('Failed to delete group', 500);
    }

    // Reset player group assignments
    for (const playerId of group.player_ids) {
      await this.playerRepository.update(playerId, { group: null });
    }
  }

  // Reset all groups for a tournament
  async resetTournamentGroups(tournamentId: string, userId: string): Promise<void> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.created_by !== userId) {
      throw new AppError('You can only reset groups for tournaments you created', 403);
    }

    if (tournament.status !== TournamentStatusEnumType.UPCOMING) {
      throw new AppError('Groups can only be reset for upcoming tournaments', 400);
    }

    // Reset groups
    await this.groupRepository.resetTournamentGroups(tournamentId);

    // Reset all player group assignments and stats
    await this.playerRepository.resetStatsForTournament(tournamentId);
  }

  // Check if all groups exist for a tournament
  async checkAllGroupsExist(tournamentId: string): Promise<boolean> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.groupRepository.checkAllGroupsExist(tournamentId);
  }

  // Get all group standings for tournament
  async getAllGroupStandings(tournamentId: string): Promise<{
    [key in GroupEnumType]: Array<{
      player_id: string;
      player_name: string;
      player_number: number;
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
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    const [groupA, groupB, groupC, groupD] = await Promise.all([
      this.getGroupStandingsWithDetails(tournamentId, GroupEnumType.A),
      this.getGroupStandingsWithDetails(tournamentId, GroupEnumType.B),
      this.getGroupStandingsWithDetails(tournamentId, GroupEnumType.C),
      this.getGroupStandingsWithDetails(tournamentId, GroupEnumType.D),
    ]);

    return {
      [GroupEnumType.A]: groupA.standings,
      [GroupEnumType.B]: groupB.standings,
      [GroupEnumType.C]: groupC.standings,
      [GroupEnumType.D]: groupD.standings,
    };
  }

  // Update all group standings based on current player stats
  async updateAllGroupStandings(tournamentId: string): Promise<Group[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (tournament.status === TournamentStatusEnumType.UPCOMING) {
      throw new AppError('Cannot update standings for tournaments that have not started', 400);
    }

    const groups = [GroupEnumType.A, GroupEnumType.B, GroupEnumType.C, GroupEnumType.D];
    const updatedGroups = [];

    for (const groupName of groups) {
      try {
        const updatedGroup = await this.recalculateGroupStandings(tournamentId, groupName);
        updatedGroups.push(updatedGroup);
      } catch (error) {
        // Continue with other groups if one fails
        console.warn(`Failed to update standings for group ${groupName}:`, error);
      }
    }

    return updatedGroups;
  }
}