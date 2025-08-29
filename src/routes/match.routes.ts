import express from 'express';
import { MatchController } from '../controllers/match.controller';
import { protect, restrictTo } from '../middleware/auth.middleware';
import { validateMatch, validateMatchScore } from '../middleware/validation.middleware';
import { RoleEnumType } from '../entities/user.entity';

const router = express.Router();
const matchController = new MatchController();

// All routes require authentication
router.use(protect);

// Tournament-scoped match routes
router.get('/tournaments/:tournamentId/matches', matchController.getMatchesByTournament);
router.get('/tournaments/:tournamentId/matches/completed', matchController.getCompletedMatches);
router.get('/tournaments/:tournamentId/matches/pending', matchController.getPendingMatches);
router.get('/tournaments/:tournamentId/matches/stats', matchController.getMatchStats);

// Tournament match generation (admin only)
router.post(
  '/tournaments/:tournamentId/matches/groups',
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  matchController.generateGroupMatches
);

router.post(
  '/tournaments/:tournamentId/matches/knockouts',
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  matchController.generateKnockoutMatches
);

router.post(
  '/tournaments/:tournamentId/matches/semifinals',
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  matchController.generateSemiFinalMatches
);

router.post(
  '/tournaments/:tournamentId/matches/final',
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  matchController.generateFinalMatch
);

// Tournament bracket
router.get('/tournaments/:tournamentId/bracket', matchController.getKnockoutBracket);

// Bulk operations for tournament matches
router.delete(
  '/tournaments/:tournamentId/matches',
  // restrictTo('admin'),
  restrictTo(RoleEnumType.ADMIN),
  matchController.deleteAllMatches
);

// Individual match operations
router
  .route('/matches')
  .post(restrictTo(RoleEnumType.ADMIN), validateMatch, matchController.createMatch);
  // .post(restrictTo('admin'), validateMatch, matchController.createMatch);

router.post('/matches/bulk', restrictTo(RoleEnumType.ADMIN), matchController.bulkCreateMatches);
// router.post('/matches/bulk', restrictTo('admin'), matchController.bulkCreateMatches);

router
  .route('/matches/:id')
  .get(matchController.getMatch)
  .delete(restrictTo(RoleEnumType.ADMIN), matchController.deleteMatch);
  // .delete(restrictTo('admin'), matchController.deleteMatch);

// Match scoring (both admin and viewer can update scores)
router.put(
  '/matches/:id/score',
  validateMatchScore,
  matchController.updateMatchScore
);

export default router;