import { Request, Response, NextFunction } from 'express';
import { PlayerService } from '../services/player.service';
import { PlayerRepository } from '../repositories/player.repository';
import { TournamentRepository } from '../repositories/tournament.repository';
import AppError from '../utils/appError';

export class PlayerController {
  private playerService: PlayerService;

  constructor() {
    const playerRepository = new PlayerRepository();
    const tournamentRepository = new TournamentRepository();
    this.playerService = new PlayerService(playerRepository, tournamentRepository);
  }

  // Add player to tournament
  addPlayer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const playerData = req.body;
      const player = await this.playerService.addPlayer(
        tournamentId,
        playerData,
        userId
      );

      res.status(201).json({
        status: 'success',
        data: {
          player,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all players in tournament
  getPlayersByTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const players = await this.playerService.getPlayersByTournament(tournamentId);

      res.status(200).json({
        status: 'success',
        results: players.length,
        data: {
          players,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get player by ID
  getPlayer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const player = await this.playerService.getPlayerById(id);

      res.status(200).json({
        status: 'success',
        data: {
          player,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update player
  updatePlayer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const updateData = req.body;
      const player = await this.playerService.updatePlayer(id, updateData, userId);

      res.status(200).json({
        status: 'success',
        data: {
          player,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete player
  deletePlayer = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.playerService.deletePlayer(id, userId);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Get players by group
  getPlayersByGroup = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, group } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(group)) {
        return next(new AppError('Invalid group. Must be A, B, C, or D', 400));
      }

      const players = await this.playerService.getPlayersByGroup(
        tournamentId,
        group as any
      );

      res.status(200).json({
        status: 'success',
        results: players.length,
        data: {
          players,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get group standings
  getGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, group } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(group)) {
        return next(new AppError('Invalid group. Must be A, B, C, or D', 400));
      }

      const standings = await this.playerService.getGroupStandings(
        tournamentId,
        group as any
      );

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

  // Get all group standings
  getAllGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const standings = await this.playerService.getAllGroupStandings(tournamentId);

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

  // Generate random groups
  generateRandomGroups = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      const groups = await this.playerService.generateRandomGroups(tournamentId, userId);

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

  // Get qualified players
  getQualifiedPlayers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const qualifiedPlayers = await this.playerService.getQualifiedPlayers(tournamentId);

      res.status(200).json({
        status: 'success',
        data: {
          qualifiedPlayers,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get player statistics
  getPlayerStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const stats = await this.playerService.getPlayerStats(id);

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

  // Bulk create players
  bulkCreatePlayers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const userId = req.user?.id;
      const { players } = req.body;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      if (!players || !Array.isArray(players)) {
        return next(new AppError('Players array is required', 400));
      }

      const createdPlayers = await this.playerService.bulkCreatePlayers(
        tournamentId,
        players,
        userId
      );

      res.status(201).json({
        status: 'success',
        results: createdPlayers.length,
        message: `${createdPlayers.length} players created successfully`,
        data: {
          players: createdPlayers,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}