import { Request, Response, NextFunction } from 'express';
import { GroupService } from '../services/group.service';
import { GroupRepository } from '../repositories/group.repository';
import { PlayerRepository } from '../repositories/player.repository';
import { TournamentRepository } from '../repositories/tournament.repository';
import { GroupEnumType } from '../entities/player.entity';
import AppError from '../utils/appError';

export class GroupController {
  private groupService: GroupService;

  constructor() {
    const groupRepository = new GroupRepository();
    const playerRepository = new PlayerRepository();
    const tournamentRepository = new TournamentRepository();
    
    this.groupService = new GroupService(
      groupRepository,
      playerRepository,
      tournamentRepository
    );
  }

  // Create groups for tournament
  createGroupsForTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const userId = req.user?.id;
      const { groups } = req.body;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      if (!groups || !Array.isArray(groups)) {
        return next(new AppError('Groups array is required', 400));
      }

      const createdGroups = await this.groupService.createGroupsForTournament(
        tournamentId,
        groups,
        userId
      );

      res.status(201).json({
        status: 'success',
        message: 'Groups created successfully',
        data: {
          groups: createdGroups,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all groups for tournament
  getGroupsByTournament = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const groups = await this.groupService.getGroupsByTournament(tournamentId);

      res.status(200).json({
        status: 'success',
        results: groups.length,
        data: {
          groups,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get specific group by name
  getGroupByName = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, name } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(name)) {
        return next(new AppError('Invalid group name. Must be A, B, C, or D', 400));
      }

      const group = await this.groupService.getGroupByName(
        tournamentId,
        name as GroupEnumType
      );

      res.status(200).json({
        status: 'success',
        data: {
          group,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Update group standings
  updateGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, name } = req.params;
      const { standings } = req.body;
      
      if (!['A', 'B', 'C', 'D'].includes(name)) {
        return next(new AppError('Invalid group name. Must be A, B, C, or D', 400));
      }

      if (!standings || !Array.isArray(standings)) {
        return next(new AppError('Standings array is required', 400));
      }

      const group = await this.groupService.updateGroupStandings(
        tournamentId,
        name as GroupEnumType,
        standings
      );

      res.status(200).json({
        status: 'success',
        message: 'Group standings updated successfully',
        data: {
          group,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Recalculate group standings
  recalculateGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, name } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(name)) {
        return next(new AppError('Invalid group name. Must be A, B, C, or D', 400));
      }

      const group = await this.groupService.recalculateGroupStandings(
        tournamentId,
        name as GroupEnumType
      );

      res.status(200).json({
        status: 'success',
        message: 'Group standings recalculated successfully',
        data: {
          group,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get group standings with player details
  getGroupStandingsWithDetails = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, name } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(name)) {
        return next(new AppError('Invalid group name. Must be A, B, C, or D', 400));
      }

      const result = await this.groupService.getGroupStandingsWithDetails(
        tournamentId,
        name as GroupEnumType
      );

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all qualified players
  getAllQualifiedPlayers = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const qualifiedPlayers = await this.groupService.getAllQualifiedPlayers(tournamentId);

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

  // Check if group stage is completed
  isGroupStageCompleted = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const isCompleted = await this.groupService.isGroupStageCompleted(tournamentId);

      res.status(200).json({
        status: 'success',
        data: {
          isCompleted,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get group statistics
  getGroupStats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const stats = await this.groupService.getGroupStats(tournamentId);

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

  // Get player position in group
  getPlayerPosition = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId, name, playerId } = req.params;
      
      if (!['A', 'B', 'C', 'D'].includes(name)) {
        return next(new AppError('Invalid group name. Must be A, B, C, or D', 400));
      }

      const position = await this.groupService.getPlayerPosition(
        tournamentId,
        name as GroupEnumType,
        playerId
      );

      res.status(200).json({
        status: 'success',
        data: {
          position,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Delete group
  deleteGroup = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.groupService.deleteGroup(id, userId);

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Reset all groups for tournament
  resetTournamentGroups = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return next(new AppError('Authentication required', 401));
      }

      await this.groupService.resetTournamentGroups(tournamentId, userId);

      res.status(200).json({
        status: 'success',
        message: 'Tournament groups reset successfully',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  };

  // Check if all groups exist
  checkAllGroupsExist = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const allExist = await this.groupService.checkAllGroupsExist(tournamentId);

      res.status(200).json({
        status: 'success',
        data: {
          allExist,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Get all group standings for tournament
  getAllGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const standings = await this.groupService.getAllGroupStandings(tournamentId);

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

  // Update all group standings
  updateAllGroupStandings = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { tournamentId } = req.params;
      const groups = await this.groupService.updateAllGroupStandings(tournamentId);

      res.status(200).json({
        status: 'success',
        message: 'All group standings updated successfully',
        results: groups.length,
        data: {
          groups,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}