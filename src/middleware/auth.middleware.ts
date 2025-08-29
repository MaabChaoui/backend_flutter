import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from 'config';
import { UserService } from '../services/user.service';
import { UserRepository } from '../repositories/user.repository';
import { RoleEnumType } from '../entities/user.entity';
import AppError from '../utils/appError';
import redisClient from '../utils/connectRedis';
import { verifyJwt } from '../utils/jwt';

// Extend Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: RoleEnumType;
        name: string;
        username: string;
      };
    }
  }
}

// Initialize user service
const userRepository = new UserRepository();
const userService = new UserService(userRepository);

// Protect routes - verify JWT token
export const protect = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token: string | undefined;

    // Get token from header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next(new AppError('You are not logged in! Please log in to get access.', 401));
    }

    // Verify token - Use PUBLIC key for verification
    const decoded = verifyJwt<{ sub: string }>(token, 'accessTokenPublicKey');
    if (!decoded) {
      return next(new AppError('Invalid token. Please log in again!', 401));
    }

    // Check if user still exists
    const currentUser = await userService.findUserById(decoded.sub);
    if (!currentUser) {
      return next(new AppError('The user belonging to this token does no longer exist.', 401));
    }

    // Check if user session exists in Redis
    const session = await redisClient.get(currentUser.id);
    if (!session) {
      return next(new AppError('Session expired. Please log in again!', 401));
    }

    // Grant access to protected route
    req.user = {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role,
      name: currentUser.name,
      username: currentUser.username,
    };

    next();
  } catch (error) {
    console.log('Auth middleware error:', error);
    return next(new AppError('Invalid token. Please log in again!', 401));
  }
};

// Restrict to specific roles
export const restrictTo = (...roles: RoleEnumType[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('You are not logged in! Please log in to get access.', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }

    next();
  };
};

// Optional authentication - doesn't throw error if no token
export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let token: string | undefined;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.jwt) {
      token = req.cookies.jwt;
    }

    if (!token) {
      return next();
    }

    const decoded = verifyJwt<{ sub: string }>(token, 'accessTokenPublicKey');
    if (!decoded) {
      return next();
    }

    const currentUser = await userService.findUserById(decoded.sub);
    if (!currentUser) {
      return next();
    }

    const session = await redisClient.get(currentUser.id);
    if (!session) {
      return next();
    }

    req.user = {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role,
      name: currentUser.name,
      username: currentUser.username,
    };

    next();
  } catch (error) {
    next();
  }
};

// Check if user owns the tournament
export const checkTournamentOwnership = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    const tournamentId = req.params.tournamentId || req.params.id;
    if (!tournamentId) {
      return next(new AppError('Tournament ID is required', 400));
    }

    // This would typically check tournament ownership through a service
    // For now, we'll assume admin role can access all tournaments
    if (req.user.role === RoleEnumType.ADMIN) {
      return next();
    }

    // Additional ownership check would go here
    // const tournament = await tournamentService.getTournamentById(tournamentId);
    // if (tournament.created_by !== req.user.id) {
    //   return next(new AppError('You can only access tournaments you created', 403));
    // }

    next();
  } catch (error) {
    next(error);
  }
};