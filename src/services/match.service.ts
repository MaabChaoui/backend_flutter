import { MatchRepository } from '../repositories/match.repository';
import { PlayerRepository } from '../repositories/player.repository';
import { TournamentRepository } from '../repositories/tournament.repository';
import { Match, MatchTypeEnumType } from '../entities/match.entity';
import { Player, GroupEnumType } from '../entities/player.entity';
import { Tournament, TournamentStageEnumType, TournamentStatusEnumType } from '../entities/tournament.entity';
import AppError from '../utils/appError';

export class MatchService {
  private matchRepository: MatchRepository;
  private playerRepository: PlayerRepository;
  private tournamentRepository: TournamentRepository;

  constructor() {
    this.matchRepository = new MatchRepository();
    this.playerRepository = new PlayerRepository();
    this.tournamentRepository = new TournamentRepository();
  }

  // Create a new match
  async createMatch(matchData: {
    tournament_id: string;
    match_type: MatchTypeEnumType;
    player1_id: string;
    player2_id: string;
    group_name?: GroupEnumType;
    stage?: string;
  }): Promise<Match> {
    // Validate tournament exists
    const tournament = await this.tournamentRepository.findById(matchData.tournament_id);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Validate players exist and belong to tournament
    const player1 = await this.playerRepository.findById(matchData.player1_id);
    const player2 = await this.playerRepository.findById(matchData.player2_id);

    if (!player1 || !player2) {
      throw new AppError('One or both players not found', 404);
    }

    if (player1.tournament_id !== matchData.tournament_id || 
        player2.tournament_id !== matchData.tournament_id) {
      throw new AppError('Players must belong to the same tournament', 400);
    }

    // Ensure players are different
    if (player1.id === player2.id) {
      throw new AppError('A player cannot play against themselves', 400);
    }

    // Get next match number
    const match_number = await this.matchRepository.getNextMatchNumber(matchData.tournament_id);

    const match = await this.matchRepository.create({
      ...matchData,
      match_number,
    });

    return match;
  }

  // Get match by ID
  async getMatchById(id: string): Promise<Match> {
    const match = await this.matchRepository.findById(id);
    if (!match) {
      throw new AppError('Match not found', 404);
    }
    return match;
  }

  // Get all matches for a tournament
  async getMatchesByTournament(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.matchRepository.findByTournament(tournamentId);
  }

  // Get matches by type and group
  async getMatchesByFilter(
    tournamentId: string,
    filters: {
      match_type?: MatchTypeEnumType;
      group?: GroupEnumType;
      player_id?: string;
    }
  ): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    if (filters.match_type && filters.group) {
      return await this.matchRepository.findByType(tournamentId, filters.match_type);
    }

    if (filters.match_type) {
      return await this.matchRepository.findByType(tournamentId, filters.match_type);
    }

    if (filters.group) {
      return await this.matchRepository.findByGroup(tournamentId, filters.group);
    }

    if (filters.player_id) {
      return await this.matchRepository.findByPlayer(tournamentId, filters.player_id);
    }

    return await this.matchRepository.findByTournament(tournamentId);
  }

  // Update match score
  async updateMatchScore(
    matchId: string,
    player1_score: number,
    player2_score: number
  ): Promise<Match> {
    const match = await this.matchRepository.findById(matchId);
    if (!match) {
      throw new AppError('Match not found', 404);
    }

    // Check if match is already played
    if (match.is_played) {
      throw new AppError('Match has already been played', 400);
    }

    // Validate scores
    if (player1_score < 0 || player2_score < 0 || player1_score > 99 || player2_score > 99) {
      throw new AppError('Scores must be between 0 and 99', 400);
    }

    // Check if knockout match can have draws
    if (match.match_type !== MatchTypeEnumType.GROUP && player1_score === player2_score) {
      throw new AppError('Knockout matches cannot end in a draw', 400);
    }

    // Update match score
    const updatedMatch = await this.matchRepository.updateScore(matchId, player1_score, player2_score);
    if (!updatedMatch) {
      throw new AppError('Failed to update match score', 500);
    }

    // Update player statistics
    await this.updatePlayerStats(updatedMatch);

    // Check if we need to progress to next stage
    await this.checkAndProgressTournament(updatedMatch.tournament_id);

    return updatedMatch;
  }

  // Generate group stage matches
  async generateGroupMatches(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Check if tournament has 16 players
    const playerCount = await this.playerRepository.countByTournament(tournamentId);
    if (playerCount !== 16) {
      throw new AppError('Tournament must have exactly 16 players', 400);
    }

    // Check if groups are already assigned
    const players = await this.playerRepository.findByTournament(tournamentId);
    const playersWithGroups = players.filter(p => p.group !== null);
    
    if (playersWithGroups.length === 0) {
      throw new AppError('Players must be assigned to groups first', 400);
    }

    // Delete existing matches
    await this.matchRepository.deleteByTournament(tournamentId);

    // Reset player stats
    await this.playerRepository.resetStatsForTournament(tournamentId);

    // Group players by group
    const groupPlayers: { [key in GroupEnumType]: string[] } = {
      [GroupEnumType.A]: [],
      [GroupEnumType.B]: [],
      [GroupEnumType.C]: [],
      [GroupEnumType.D]: [],
    };

    players.forEach(player => {
      if (player.group) {
        groupPlayers[player.group].push(player.id);
      }
    });

    // Validate each group has 4 players
    for (const [group, playerIds] of Object.entries(groupPlayers)) {
      if (playerIds.length !== 4) {
        throw new AppError(`Group ${group} must have exactly 4 players`, 400);
      }
    }

    // Generate matches
    const matches = await this.matchRepository.generateGroupMatches(tournamentId, groupPlayers);

    // Update tournament status
    await this.tournamentRepository.update(tournamentId, {
      status: TournamentStatusEnumType.IN_PROGRESS,
      current_stage: TournamentStageEnumType.GROUP_STAGE,
    });

    return matches;
  }

  // Generate knockout matches
  async generateKnockoutMatches(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Check if group stage is complete
    const groupStageComplete = await this.matchRepository.areAllGroupMatchesCompleted(tournamentId);
    if (!groupStageComplete) {
      throw new AppError('Group stage must be completed first', 400);
    }

    // Get qualified players (top 2 from each group)
    const { groupWinners, groupRunnersUp } = await this.playerRepository.getQualifiedPlayers(tournamentId);

    if (groupWinners.length !== 4 || groupRunnersUp.length !== 4) {
      throw new AppError('Invalid number of qualified players', 400);
    }

    // Generate quarter-final matches
    // Group winners vs runners-up from other groups
    const quarterFinalPairs = [
      [groupWinners[0], groupRunnersUp[1]], // Group A winner vs Group B runner-up
      [groupWinners[1], groupRunnersUp[0]], // Group B winner vs Group A runner-up
      [groupWinners[2], groupRunnersUp[3]], // Group C winner vs Group D runner-up
      [groupWinners[3], groupRunnersUp[2]], // Group D winner vs Group C runner-up
    ];

    const quarterFinalMatches = await this.matchRepository.generateKnockoutMatches(
      tournamentId,
      MatchTypeEnumType.QUARTER_FINAL,
      quarterFinalPairs.flat().map(p => p.id),
      'Quarter Finals'
    );

    // Update tournament stage
    await this.tournamentRepository.update(tournamentId, {
      current_stage: TournamentStageEnumType.QUARTER_FINALS,
    });

    return quarterFinalMatches;
  }

  // Generate semi-final matches
  async generateSemiFinalMatches(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Check if quarter-finals are complete
    const quarterFinalsComplete = await this.matchRepository.areAllMatchesCompleted(
      tournamentId,
      MatchTypeEnumType.QUARTER_FINAL
    );
    if (!quarterFinalsComplete) {
      throw new AppError('Quarter-finals must be completed first', 400);
    }

    // Get quarter-final winners
    const quarterFinals = await this.matchRepository.findByType(tournamentId, MatchTypeEnumType.QUARTER_FINAL);
    const winners = quarterFinals.map(match => match.winner_id).filter(id => id !== null);

    if (winners.length !== 4) {
      throw new AppError('All quarter-final matches must have winners', 400);
    }

    const semiFinalMatches = await this.matchRepository.generateKnockoutMatches(
      tournamentId,
      MatchTypeEnumType.SEMI_FINAL,
      winners,
      'Semi Finals'
    );

    // Update tournament stage
    await this.tournamentRepository.update(tournamentId, {
      current_stage: TournamentStageEnumType.SEMI_FINALS,
    });

    return semiFinalMatches;
  }

  // Generate final match
  async generateFinalMatch(tournamentId: string): Promise<Match> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    // Check if semi-finals are complete
    const semiFinalsComplete = await this.matchRepository.areAllMatchesCompleted(
      tournamentId,
      MatchTypeEnumType.SEMI_FINAL
    );
    if (!semiFinalsComplete) {
      throw new AppError('Semi-finals must be completed first', 400);
    }

    // Get semi-final winners
    const semiFinals = await this.matchRepository.findByType(tournamentId, MatchTypeEnumType.SEMI_FINAL);
    const winners = semiFinals.map(match => match.winner_id).filter(id => id !== null);

    if (winners.length !== 2) {
      throw new AppError('All semi-final matches must have winners', 400);
    }

    const finalMatches = await this.matchRepository.generateKnockoutMatches(
      tournamentId,
      MatchTypeEnumType.FINAL,
      winners,
      'Final'
    );

    // Update tournament stage
    await this.tournamentRepository.update(tournamentId, {
      current_stage: TournamentStageEnumType.FINAL,
    });

    return finalMatches[0];
  }

  // Get knockout bracket
  async getKnockoutBracket(tournamentId: string): Promise<{
    quarterFinals: Match[];
    semiFinals: Match[];
    final: Match[];
  }> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.matchRepository.getKnockoutBracket(tournamentId);
  }

  // Get match statistics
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
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.matchRepository.getMatchStats(tournamentId);
  }

  // Get completed matches
  async getCompletedMatches(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.matchRepository.getCompletedMatches(tournamentId);
  }

  // Get pending matches
  async getPendingMatches(tournamentId: string): Promise<Match[]> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    return await this.matchRepository.getPendingMatches(tournamentId);
  }

  // Private helper methods

  // Update player statistics after match completion
  private async updatePlayerStats(match: Match): Promise<void> {
    const player1 = await this.playerRepository.findById(match.player1_id);
    const player2 = await this.playerRepository.findById(match.player2_id);

    if (!player1 || !player2) {
      throw new AppError('Players not found', 404);
    }

    // Update matches played
    await this.playerRepository.updateStats(player1.id, {
      matches_played: player1.matches_played + 1,
      goals_for: player1.goals_for + match.player1_score,
      goals_against: player1.goals_against + match.player2_score,
    });

    await this.playerRepository.updateStats(player2.id, {
      matches_played: player2.matches_played + 1,
      goals_for: player2.goals_for + match.player2_score,
      goals_against: player2.goals_against + match.player1_score,
    });

    // Update wins, draws, losses, and points
    if (match.winner_id === player1.id) {
      // Player 1 wins
      await this.playerRepository.updateStats(player1.id, {
        wins: player1.wins + 1,
        points: player1.points + 3,
      });
      await this.playerRepository.updateStats(player2.id, {
        losses: player2.losses + 1,
      });
    } else if (match.winner_id === player2.id) {
      // Player 2 wins
      await this.playerRepository.updateStats(player2.id, {
        wins: player2.wins + 1,
        points: player2.points + 3,
      });
      await this.playerRepository.updateStats(player1.id, {
        losses: player1.losses + 1,
      });
    } else {
      // Draw (only possible in group stage)
      await this.playerRepository.updateStats(player1.id, {
        draws: player1.draws + 1,
        points: player1.points + 1,
      });
      await this.playerRepository.updateStats(player2.id, {
        draws: player2.draws + 1,
        points: player2.points + 1,
      });
    }
  }

  // Check if tournament should progress to next stage
  private async checkAndProgressTournament(tournamentId: string): Promise<void> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) return;

    switch (tournament.current_stage) {
      case TournamentStageEnumType.GROUP_STAGE:
        const groupStageComplete = await this.matchRepository.areAllGroupMatchesCompleted(tournamentId);
        if (groupStageComplete) {
          await this.generateKnockoutMatches(tournamentId);
        }
        break;

      case TournamentStageEnumType.QUARTER_FINALS:
        const quarterFinalsComplete = await this.matchRepository.areAllMatchesCompleted(
          tournamentId,
          MatchTypeEnumType.QUARTER_FINAL
        );
        if (quarterFinalsComplete) {
          await this.generateSemiFinalMatches(tournamentId);
        }
        break;

      case TournamentStageEnumType.SEMI_FINALS:
        const semiFinalsComplete = await this.matchRepository.areAllMatchesCompleted(
          tournamentId,
          MatchTypeEnumType.SEMI_FINAL
        );
        if (semiFinalsComplete) {
          await this.generateFinalMatch(tournamentId);
        }
        break;

      case TournamentStageEnumType.FINAL:
        const finalComplete = await this.matchRepository.areAllMatchesCompleted(
          tournamentId,
          MatchTypeEnumType.FINAL
        );
        if (finalComplete) {
          await this.tournamentRepository.update(tournamentId, {
            status: TournamentStatusEnumType.COMPLETED,
          });
        }
        break;
    }
  }

  // Delete match
  async deleteMatch(matchId: string): Promise<void> {
    const match = await this.matchRepository.findById(matchId);
    if (!match) {
      throw new AppError('Match not found', 404);
    }

    // Check if match is already played
    if (match.is_played) {
      throw new AppError('Cannot delete a played match', 400);
    }

    const deleted = await this.matchRepository.delete(matchId);
    if (!deleted) {
      throw new AppError('Failed to delete match', 500);
    }
  }

  // Bulk operations
  async bulkCreateMatches(matchesData: Partial<Match>[]): Promise<Match[]> {
    return await this.matchRepository.bulkCreate(matchesData);
  }

  async deleteAllMatches(tournamentId: string): Promise<void> {
    const tournament = await this.tournamentRepository.findById(tournamentId);
    if (!tournament) {
      throw new AppError('Tournament not found', 404);
    }

    await this.matchRepository.deleteByTournament(tournamentId);
  }
}