import { AppDataSource } from '../utils/data-source';
import { Match, MatchTypeEnumType } from '../entities/match.entity';
import { GroupEnumType } from '../entities/player.entity';
import { Repository, FindOptionsWhere } from 'typeorm';

export class MatchRepository {
  private repository: Repository<Match>;

  constructor() {
    this.repository = AppDataSource.getRepository(Match);
  }

  // Create match
  async create(matchData: Partial<Match>): Promise<Match> {
    const match = this.repository.create(matchData);
    return await this.repository.save(match);
  }

  // Find match by ID
  async findById(id: string): Promise<Match | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ['tournament', 'player1', 'player2', 'winner'],
    });
  }

  // Find all matches in a tournament
  async findByTournament(tournamentId: string): Promise<Match[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId },
      relations: ['tournament', 'player1', 'player2', 'winner'],
      order: { match_number: 'ASC' },
    });
  }

  // Find matches by type
  async findByType(tournamentId: string, matchType: MatchTypeEnumType): Promise<Match[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId, match_type: matchType },
      relations: ['tournament', 'player1', 'player2', 'winner'],
      order: { match_number: 'ASC' },
    });
  }

  // Find matches by group
  async findByGroup(tournamentId: string, group: GroupEnumType): Promise<Match[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId, group_name: group },
      relations: ['tournament', 'player1', 'player2', 'winner'],
      order: { match_number: 'ASC' },
    });
  }

  // Find matches by player
  async findByPlayer(tournamentId: string, playerId: string): Promise<Match[]> {
    return await this.repository.find({
      where: [
        { tournament_id: tournamentId, player1_id: playerId },
        { tournament_id: tournamentId, player2_id: playerId },
      ],
      relations: ['tournament', 'player1', 'player2', 'winner'],
      order: { match_number: 'ASC' },
    });
  }

  // Update match
  async update(id: string, updateData: Partial<Match>): Promise<Match | null> {
    await this.repository.update(id, updateData);
    return await this.findById(id);
  }

  // Update match score
  async updateScore(id: string, player1_score: number, player2_score: number): Promise<Match | null> {
    const match = await this.findById(id);
    if (!match) return null;

    match.setScore(player1_score, player2_score);
    
    if (!match.isValidScore()) {
      throw new Error('Invalid match score');
    }

    return await this.repository.save(match);
  }

  // Delete match
  async delete(id: string): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0 ) > 0;
  }

  // Get completed matches
  async getCompletedMatches(tournamentId: string): Promise<Match[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId },
      relations: ['tournament', 'player1', 'player2', 'winner'],
    }).then((matches:Match[]) => matches.filter(match => match.is_played));
  }

  // Get pending matches
  async getPendingMatches(tournamentId: string): Promise<Match[]> {
    return await this.repository.find({
      where: { tournament_id: tournamentId },
      relations: ['tournament', 'player1', 'player2', 'winner'],
    }).then((matches:Match[]) => matches.filter((match:Match) => !match.is_played));
  }

  // Get next available match number
  async getNextMatchNumber(tournamentId: string): Promise<number> {
    const result = await this.repository.find({
      where: { tournament_id: tournamentId },
      select: ['match_number'],
      order: { match_number: 'DESC' },
      take: 1,
    });

    return result.length > 0 ? result[0].match_number + 1 : 1;
  }

  // Check if all matches of a type are completed
  async areAllMatchesCompleted(tournamentId: string, matchType: MatchTypeEnumType): Promise<boolean> {
    const matches = await this.findByType(tournamentId, matchType);
    return matches.length > 0 && matches.every(match => match.is_played);
  }

  // Check if all group matches are completed
  async areAllGroupMatchesCompleted(tournamentId: string): Promise<boolean> {
    return await this.areAllMatchesCompleted(tournamentId, MatchTypeEnumType.GROUP);
  }

  // Generate group matches for a tournament
  async generateGroupMatches(tournamentId: string, groupPlayers: {
    [key in GroupEnumType]: string[]
  }): Promise<Match[]> {
    const matches: Match[] = [];
    let matchNumber = 1;

    // Generate round-robin matches for each group
    for (const [group, playerIds] of Object.entries(groupPlayers)) {
      const groupEnum = group as GroupEnumType;
      
      // Generate all possible combinations (round-robin)
      for (let i = 0; i < playerIds.length; i++) {
        for (let j = i + 1; j < playerIds.length; j++) {
          const matchData = {
            tournament_id: tournamentId,
            match_type: MatchTypeEnumType.GROUP,
            match_number: matchNumber++,
            group_name: groupEnum,
            stage: 'Group Stage',
            player1_id: playerIds[i],
            player2_id: playerIds[j],
          };

          const match = await this.create(matchData);
          matches.push(match);
        }
      }
    }

    return matches;
  }

  // Generate knockout matches
  async generateKnockoutMatches(
    tournamentId: string,
    matchType: MatchTypeEnumType,
    playerIds: string[],
    stage: string
  ): Promise<Match[]> {
    const matches: Match[] = [];
    const startingMatchNumber = await this.getNextMatchNumber(tournamentId);

    // Create matches for pairs of players
    for (let i = 0; i < playerIds.length; i += 2) {
      if (i + 1 < playerIds.length) {
        const matchData = {
          tournament_id: tournamentId,
          match_type: matchType,
          match_number: startingMatchNumber + (i / 2),
          stage,
          player1_id: playerIds[i],
          player2_id: playerIds[i + 1],
        };

        const match = await this.create(matchData);
        matches.push(match);
      }
    }

    return matches;
  }

  // Get knockout bracket data
  async getKnockoutBracket(tournamentId: string): Promise<{
    quarterFinals: Match[];
    semiFinals: Match[];
    final: Match[];
  }> {
    const [quarterFinals, semiFinals, final] = await Promise.all([
      this.findByType(tournamentId, MatchTypeEnumType.QUARTER_FINAL),
      this.findByType(tournamentId, MatchTypeEnumType.SEMI_FINAL),
      this.findByType(tournamentId, MatchTypeEnumType.FINAL),
    ]);

    return { quarterFinals, semiFinals, final };
  }

  // Get match statistics for a tournament
  async getMatchStats(tournamentId: string): Promise<{
    total: number;
    completed: number;
    pending: number;
    byType: {
      [key in MatchTypeEnumType]: {
        total: number;
        completed: number;
      };
    };
  }> {
    const allMatches = await this.findByTournament(tournamentId);
    const completed = allMatches.filter(match => match.is_played);
    const pending = allMatches.filter(match => !match.is_played);

    const byType = {
      [MatchTypeEnumType.GROUP]: {
        total: allMatches.filter(m => m.match_type === MatchTypeEnumType.GROUP).length,
        completed: completed.filter(m => m.match_type === MatchTypeEnumType.GROUP).length,
      },
      [MatchTypeEnumType.QUARTER_FINAL]: {
        total: allMatches.filter(m => m.match_type === MatchTypeEnumType.QUARTER_FINAL).length,
        completed: completed.filter(m => m.match_type === MatchTypeEnumType.QUARTER_FINAL).length,
      },
      [MatchTypeEnumType.SEMI_FINAL]: {
        total: allMatches.filter(m => m.match_type === MatchTypeEnumType.SEMI_FINAL).length,
        completed: completed.filter(m => m.match_type === MatchTypeEnumType.SEMI_FINAL).length,
      },
      [MatchTypeEnumType.FINAL]: {
        total: allMatches.filter(m => m.match_type === MatchTypeEnumType.FINAL).length,
        completed: completed.filter(m => m.match_type === MatchTypeEnumType.FINAL).length,
      },
    };

    return {
      total: allMatches.length,
      completed: completed.length,
      pending: pending.length,
      byType,
    };
  }

  // Bulk create matches
  async bulkCreate(matchesData: Partial<Match>[]): Promise<Match[]> {
    const matches = this.repository.create(matchesData);
    return await this.repository.save(matches);
  }

  // Delete all matches for a tournament
  async deleteByTournament(tournamentId: string): Promise<void> {
    await this.repository.delete({ tournament_id: tournamentId });
  }
}