import { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { SportEnumType, TournamentStatusEnumType, TournamentStageEnumType } from '../entities/tournament.entity';
import { RoleEnumType } from '../entities/user.entity';
import { MatchTypeEnumType } from '../entities/match.entity';
import { GroupEnumType } from '../entities/player.entity';
import AppError from '../utils/appError';

// Helper function to check validation results
const checkValidationResults = (req: Request, res: Response, next: NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((error: { msg: any; }) => error.msg);
    return next(new AppError(errorMessages.join('. '), 400));
  }
  next();
};

// Tournament validation
export const validateTournament = [
  body('name')
    .notEmpty()
    .withMessage('Tournament name is required')
    .isLength({ max: 100 })
    .withMessage('Tournament name cannot exceed 100 characters')
    .trim(),
  body('sport')
    .optional()
    .isIn(Object.values(SportEnumType))
    .withMessage('Invalid sport type'),
  body('start_date')
    .notEmpty()
    .withMessage('Start date is required')
    .isISO8601()
    .withMessage('Invalid start date format'),
  body('end_date')
    .notEmpty()
    .withMessage('End date is required')
    .isISO8601()
    .withMessage('Invalid end date format')
    .custom((value: string | number | Date, { req }: any) => {
      if (new Date(value) <= new Date(req.body.start_date)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
  body('banner_image_url')
    .optional()
    .isURL()
    .withMessage('Invalid banner image URL'),
  checkValidationResults,
];

export const validateTournamentUpdate = [
  body('name')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Tournament name cannot exceed 100 characters')
    .trim(),
  body('sport')
    .optional()
    .isIn(Object.values(SportEnumType))
    .withMessage('Invalid sport type'),
  body('start_date')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date format'),
  body('end_date')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date format'),
  body('banner_image_url')
    .optional()
    .isURL()
    .withMessage('Invalid banner image URL'),
  checkValidationResults,
];

// Player validation
export const validatePlayer = [
  body('name')
    .notEmpty()
    .withMessage('Player name is required')
    .isLength({ max: 50 })
    .withMessage('Player name cannot exceed 50 characters')
    .trim(),
  body('number')
    .optional()
    .isInt({ min: 1, max: 16 })
    .withMessage('Player number must be between 1 and 16'),
  body('group')
    .optional()
    .isIn(Object.values(GroupEnumType))
    .withMessage('Invalid group type'),
  checkValidationResults,
];

export const validatePlayerUpdate = [
  body('name')
    .optional()
    .isLength({ max: 50 })
    .withMessage('Player name cannot exceed 50 characters')
    .trim(),
  body('number')
    .optional()
    .isInt({ min: 1, max: 16 })
    .withMessage('Player number must be between 1 and 16'),
  body('group')
    .optional()
    .isIn(Object.values(GroupEnumType))
    .withMessage('Invalid group type'),
  checkValidationResults,
];

// Match validation
export const validateMatch = [
  body('tournament_id')
    .notEmpty()
    .withMessage('Tournament ID is required')
    .isUUID()
    .withMessage('Invalid tournament ID'),
  body('match_type')
    .notEmpty()
    .withMessage('Match type is required')
    .isIn(Object.values(MatchTypeEnumType))
    .withMessage('Invalid match type'),
  body('player1_id')
    .notEmpty()
    .withMessage('Player 1 ID is required')
    .isUUID()
    .withMessage('Invalid player 1 ID'),
  body('player2_id')
    .notEmpty()
    .withMessage('Player 2 ID is required')
    .isUUID()
    .withMessage('Invalid player 2 ID')
    .custom((value: any, { req }: any) => {
      if (value === req.body.player1_id) {
        throw new Error('Player 1 and Player 2 cannot be the same');
      }
      return true;
    }),
  body('group_name')
    .optional()
    .isIn(Object.values(GroupEnumType))
    .withMessage('Invalid group name'),
  body('stage')
    .optional()
    .isLength({ max: 50 })
    .withMessage('Stage name cannot exceed 50 characters'),
  checkValidationResults,
];

export const validateMatchScore = [
  body('player1_score')
    .notEmpty()
    .withMessage('Player 1 score is required')
    .isInt({ min: 0, max: 99 })
    .withMessage('Player 1 score must be between 0 and 99'),
  body('player2_score')
    .notEmpty()
    .withMessage('Player 2 score is required')
    .isInt({ min: 0, max: 99 })
    .withMessage('Player 2 score must be between 0 and 99'),
  checkValidationResults,
];

// Group validation
export const validateGroups = [
  body('groups')
    .isArray({ min: 4, max: 4 })
    .withMessage('Exactly 4 groups are required'),
  body('groups.*.name')
    .isIn(Object.values(GroupEnumType))
    .withMessage('Invalid group name'),
  body('groups.*.player_ids')
    .isArray({ min: 4, max: 4 })
    .withMessage('Each group must have exactly 4 players'),
  body('groups.*.player_ids.*')
    .isUUID()
    .withMessage('Invalid player ID'),
  checkValidationResults,
];

export const validateStandings = [
  body('standings')
    .isArray({ min: 1, max: 4 })
    .withMessage('Standings array must contain 1-4 players'),
  body('standings.*.player_id')
    .notEmpty()
    .withMessage('Player ID is required')
    .isUUID()
    .withMessage('Invalid player ID'),
  body('standings.*.position')
    .isInt({ min: 1, max: 4 })
    .withMessage('Position must be between 1 and 4'),
  body('standings.*.points')
    .isInt({ min: 0 })
    .withMessage('Points must be a non-negative integer'),
  body('standings.*.goal_difference')
    .isInt()
    .withMessage('Goal difference must be an integer'),
  body('standings.*.goals_for')
    .isInt({ min: 0 })
    .withMessage('Goals for must be a non-negative integer'),
  body('standings.*.goals_against')
    .isInt({ min: 0 })
    .withMessage('Goals against must be a non-negative integer'),
  body('standings.*.matches_played')
    .isInt({ min: 0 })
    .withMessage('Matches played must be a non-negative integer'),
  body('standings.*.wins')
    .isInt({ min: 0 })
    .withMessage('Wins must be a non-negative integer'),
  body('standings.*.draws')
    .isInt({ min: 0 })
    .withMessage('Draws must be a non-negative integer'),
  body('standings.*.losses')
    .isInt({ min: 0 })
    .withMessage('Losses must be a non-negative integer'),
  checkValidationResults,
];

// User validation
export const validateUser = [
  body('name')
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters')
    .trim(),
  body('username')
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores')
    .trim(),
  body('email')
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('role')
    .optional()
    .isIn(Object.values(RoleEnumType))
    .withMessage('Invalid role'),
  checkValidationResults,
];

export const validateUserUpdate = [
  body('name')
    .optional()
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters')
    .trim(),
  body('username')
    .optional()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores')
    .trim(),
  body('email')
    .optional()
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  body('photo')
    .optional()
    .isURL()
    .withMessage('Invalid photo URL'),
  checkValidationResults,
];

export const validatePasswordUpdate = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .notEmpty()
    .withMessage('New password is required')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number'),
  checkValidationResults,
];

export const validateRoleUpdate = [
  body('role')
    .notEmpty()
    .withMessage('Role is required')
    .isIn(Object.values(RoleEnumType))
    .withMessage('Invalid role'),
  checkValidationResults,
];

export const validateVerificationUpdate = [
  body('verified')
    .notEmpty()
    .withMessage('Verified status is required')
    .isBoolean()
    .withMessage('Verified must be a boolean value'),
  checkValidationResults,
];

// Authentication validation
export const validateLogin = [
  body('emailOrUsername')
    .notEmpty()
    .withMessage('Email or username is required')
    .trim(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  checkValidationResults,
];

export const validateRegister = [
  body('name')
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters')
    .trim(),
  body('username')
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores')
    .trim(),
  body('email')
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('confirmPassword')
    .notEmpty()
    .withMessage('Password confirmation is required')
    .custom((value: any, { req }: any) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    }),
  checkValidationResults,
];

export const validateForgotPassword = [
  body('email')
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format')
    .normalizeEmail(),
  checkValidationResults,
];

export const validateResetPassword = [
  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('confirmPassword')
    .notEmpty()
    .withMessage('Password confirmation is required')
    .custom((value: any, { req }: any) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    }),
  param('token')
    .notEmpty()
    .withMessage('Reset token is required'),
  checkValidationResults,
];

// Parameter validation
export const validateTournamentId = [
  param('tournamentId')
    .isUUID()
    .withMessage('Invalid tournament ID'),
  checkValidationResults,
];

export const validatePlayerId = [
  param('playerId')
    .isUUID()
    .withMessage('Invalid player ID'),
  checkValidationResults,
];

export const validateMatchId = [
  param('matchId')
    .isUUID()
    .withMessage('Invalid match ID'),
  checkValidationResults,
];

export const validateUserId = [
  param('userId')
    .isUUID()
    .withMessage('Invalid user ID'),
  checkValidationResults,
];

export const validateGroupName = [
  param('name')
    .isIn(Object.values(GroupEnumType))
    .withMessage('Invalid group name. Must be A, B, C, or D'),
  checkValidationResults,
];

// Query parameter validation
export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  checkValidationResults,
];

export const validateDateRange = [
  query('start_date')
    .optional()
    .isISO8601()
    .withMessage('Invalid start date format'),
  query('end_date')
    .optional()
    .isISO8601()
    .withMessage('Invalid end date format')
    .custom((value: string | number | Date, { req }: any) => {
      if (req.query.start_date && value && new Date(value) <= new Date(req.query.start_date as string)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
  checkValidationResults,
];

export const validateSearchQuery = [
  query('q')
    .notEmpty()
    .withMessage('Search query is required')
    .isLength({ min: 2 })
    .withMessage('Search query must be at least 2 characters long')
    .trim(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  checkValidationResults,
];