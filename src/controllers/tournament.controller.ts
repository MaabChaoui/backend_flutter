import { Request, Response, NextFunction } from 'express';
import { TournamentService } from '../services/tournament.service';
import { PlayerService } from '../services/player.service';
import { MatchService } from '../services/match.service';
import { GroupService } from '../services/group.service';
import { TournamentRepository } from '../repositories/tournament.repository';
import { PlayerRepository } from '../repositories/player.repository';
import { MatchRepository } from '../repositories/match.repository';
import { GroupRepository } from '../repositories/group.repository';
import AppError from '../utils/appError';
import { Tournament } from '../entities/tournament.entity';

export class TournamentController {
  private tournamentService: TournamentService;
  private playerService: PlayerService;
  private matchService: MatchService;
  private groupService: GroupService;

  constructor() {
    // Initialize repositories
    const tournamentRepository = new TournamentRepository();
    const playerRepository = new PlayerRepository();
    const matchRepository = new MatchRepository();
    const groupRepository = new GroupRepository();

    // Initialize services
    this.tournamentService = new TournamentService(
      tournamentRepository,
      playerRepository,
      matchRepository
    );
    this.playerService = new PlayerService(playerRepository, tournamentRepository);
    this.matchService = new MatchService();
    this.groupService = new GroupService(
      groupRepository,
      playerRepository,
      tournamentRepository
    );
  }

  // Create a new tournament
  createTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const tournamentData = req.body;
      const tournament = await this.tournamentService.createTournament(
        tournamentData,
        userId
      );

      res.status(201).json({
        status: 'success',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all tournaments with pagination and filters
  getAllTournaments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      
      // Build filters from query params
      const filters: Partial<Tournament> = {};
      if (req.query.status) filters.status = req.query.status as any;
      if (req.query.sport) filters.sport = req.query.sport as any;
      if (req.query.current_stage) filters.current_stage = req.query.current_stage as any;

      const result = await this.tournamentService.getAllTournaments(
        page,
        limit,
        filters
      );

      res.status(200).json({
        status: 'success',
        results: result.tournaments.length,
        pagination: {
          currentPage: result.currentPage,
          totalPages: result.totalPages,
          total: result.total,
          hasNextPage: result.currentPage < result.totalPages,
          hasPrevPage: result.currentPage > 1,
        },
        data: {
          tournaments: result.tournaments,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get tournament by ID
  getTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const tournament = await this.tournamentService.getTournamentById(id);

      res.status(200).json({
        status: 'success',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update tournament
  updateTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const updateData = req.body;
      const tournament = await this.tournamentService.updateTournament(
        id,
        updateData,
        userId
      );

      res.status(200).json({
        status: 'success',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete tournament
  deleteTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.tournamentService.deleteTournament(id, userId);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Get tournaments by user
  getUserTournaments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const tournaments = await this.tournamentService.getTournamentsByUser(userId);

      res.status(200).json({
        status: 'success',
        results: tournaments.length,
        data: {
          tournaments,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Start tournament
  startTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const tournament = await this.tournamentService.startTournament(id, userId);

      res.status(200).json({
        status: 'success',
        message: 'Tournament started successfully',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Complete tournament
  completeTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const tournament = await this.tournamentService.completeTournament(id);

      res.status(200).json({
        status: 'success',
        message: 'Tournament completed successfully',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update tournament stage
  updateTournamentStage = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { stage } = req.body;

      if (!stage) {
        return next(new AppError('Stage is required', 400));
      }

      const tournament = await this.tournamentService.updateTournamentStage(id, stage);

      res.status(200).json({
        status: 'success',
        message: 'Tournament stage updated successfully',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Upload tournament banner
  uploadBanner = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const bannerUrl = req.body.banner_image_url;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      if (!bannerUrl) {
        return next(new AppError('Banner image URL is required', 400));
      }

      const tournament = await this.tournamentService.uploadBanner(
        id,
        bannerUrl,
        userId
      );

      res.status(200).json({
        status: 'success',
        message: 'Banner uploaded successfully',
        data: {
          tournament,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get tournament statistics
  getTournamentStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const stats = await this.tournamentService.getTournamentStats(id);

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

  // Get ongoing tournaments
  getOngoingTournaments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tournaments = await this.tournamentService.getOngoingTournaments();

      res.status(200).json({
        status: 'success',
        results: tournaments.length,
        data: {
          tournaments,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get upcoming tournaments
  getUpcomingTournaments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tournaments = await this.tournamentService.getUpcomingTournaments();

      res.status(200).json({
        status: 'success',
        results: tournaments.length,
        data: {
          tournaments,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get tournaments by date range
  getTournamentsByDateRange = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { start_date, end_date } = req.query;

      if (!start_date || !end_date) {
        return next(new AppError('Start date and end date are required', 400));
      }

      const startDate = new Date(start_date as string);
      const endDate = new Date(end_date as string);

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return next(new AppError('Invalid date format', 400));
      }

      const tournaments = await this.tournamentService.getTournamentsByDateRange(
        startDate,
        endDate
      );

      res.status(200).json({
        status: 'success',
        results: tournaments.length,
        data: {
          tournaments,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate groups for tournament
  generateGroups = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const groups = await this.playerService.generateRandomGroups(id, userId);

      res.status(200).json({
        status: 'success',
        message: 'Groups generated successfully',
        data: {
          groups,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Generate group stage matches
  generateGroupMatches = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const matches = await this.matchService.generateGroupMatches(id);

      res.status(200).json({
        status: 'success',
        message: 'Group stage matches generated successfully',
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
      const { id } = req.params;
      const matches = await this.matchService.generateKnockoutMatches(id);

      res.status(200).json({
        status: 'success',
        message: 'Knockout matches generated successfully',
        data: {
          matches,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get tournament bracket
  getTournamentBracket = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const bracket = await this.matchService.getKnockoutBracket(id);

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

  // Get all group standings
  getAllGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const standings = await this.groupService.getAllGroupStandings(id);

      res.status(200).json({
        status: 'success',
        data: {
          standings,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Check tournament existence
  checkTournamentExists = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const exists = await this.tournamentService.tournamentExists(id);

      res.status(200).json({
        status: 'success',
        data: {
          exists,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Validate tournament ownership
  validateOwnership = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const isOwner = await this.tournamentService.validateTournamentOwnership(id, userId);

      res.status(200).json({
        status: 'success',
        data: {
          isOwner,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}