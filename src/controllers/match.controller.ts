import { Request, Response, NextFunction } from 'express';
import { MatchService } from '../services/match.service';
import { MatchTypeEnumType } from '../entities/match.entity';
import { GroupEnumType } from '../entities/player.entity';
import AppError from '../utils/appError';

export class MatchController {
  private matchService: MatchService;

  constructor() {
    this.matchService = new MatchService();
  }

  // Create a new match
  createMatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const matchData = req.body;
      const match = await this.matchService.createMatch(matchData);

      res.status(201).json({
        status: 'success',
        data: {
          match,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get match by ID
  getMatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const match = await this.matchService.getMatchById(id);

      res.status(200).json({
        status: 'success',
        data: {
          match,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all matches for a tournament
  getMatchesByTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.getMatchesByTournament(tournamentId);

      res.status(200).json({
        status: 'success',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get matches by filter
  getMatchesByFilter = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const { match_type, group, player_id } = req.query;

      const filters: any = {};
      if (match_type) filters.match_type = match_type;
      if (group) filters.group = group;
      if (player_id) filters.player_id = player_id as string;

      const matches = await this.matchService.getMatchesByFilter(tournamentId, filters);

      res.status(200).json({
        status: 'success',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update match score
  updateMatchScore = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { player1_score, player2_score } = req.body;

      if (player1_score === undefined || player2_score === undefined) {
        return next(new AppError('Both player scores are required', 400));
      }

      if (!Number.isInteger(player1_score) || !Number.isInteger(player2_score)) {
        return next(new AppError('Scores must be integers', 400));
      }

      const match = await this.matchService.updateMatchScore(
        id,
        player1_score,
        player2_score
      );

      res.status(200).json({
        status: 'success',
        message: 'Match score updated successfully',
        data: {
          match,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate group stage matches
  generateGroupMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.generateGroupMatches(tournamentId);

      res.status(200).json({
        status: 'success',
        message: 'Group stage matches generated successfully',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate knockout matches
  generateKnockoutMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.generateKnockoutMatches(tournamentId);

      res.status(200).json({
        status: 'success',
        message: 'Knockout matches generated successfully',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate semi-final matches
  generateSemiFinalMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.generateSemiFinalMatches(tournamentId);

      res.status(200).json({
        status: 'success',
        message: 'Semi-final matches generated successfully',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate final match
  generateFinalMatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const match = await this.matchService.generateFinalMatch(tournamentId);

      res.status(200).json({
        status: 'success',
        message: 'Final match generated successfully',
        data: {
          match,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get knockout bracket
  getKnockoutBracket = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const bracket = await this.matchService.getKnockoutBracket(tournamentId);

      res.status(200).json({
        status: 'success',
        data: {
          bracket,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get match statistics
  getMatchStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const stats = await this.matchService.getMatchStats(tournamentId);

      res.status(200).json({
        status: 'success',
        data: {
          stats,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get completed matches
  getCompletedMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.getCompletedMatches(tournamentId);

      res.status(200).json({
        status: 'success',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get pending matches
  getPendingMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const matches = await this.matchService.getPendingMatches(tournamentId);

      res.status(200).json({
        status: 'success',
        results: matches.length,
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete match
  deleteMatch = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      await this.matchService.deleteMatch(id);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Bulk create matches
  bulkCreateMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { matches } = req.body;

      if (!matches || !Array.isArray(matches)) {
        return next(new AppError('Matches array is required', 400));
      }

      const createdMatches = await this.matchService.bulkCreateMatches(matches);

      res.status(201).json({
        status: 'success',
        results: createdMatches.length,
        message: `${createdMatches.length} matches created successfully`,
        data: {
          matches: createdMatches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete all matches for tournament
  deleteAllMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      await this.matchService.deleteAllMatches(tournamentId);

      res.status(204).json({
        status: 'success',
        message: 'All matches deleted successfully',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };
}