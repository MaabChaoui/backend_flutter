// import express from 'express';
// import {
//   loginUserHandler,
//   logoutHandler,
//   refreshAccessTokenHandler,
//   registerUserHandler,
// } from '../controllers/auth.controller';
// import { deserializeUser } from '../middleware/deserializeUser';
// import { requireUser } from '../middleware/requireUser';
// import { validate } from '../middleware/validate';
// import { createUserSchema, loginUserSchema } from '../schemas/user.schema';

// const router = express.Router();

// // Register user
// router.post('/register', validate(createUserSchema), registerUserHandler);

// // Login user
// router.post('/login', validate(loginUserSchema), loginUserHandler);

// // Logout user
// router.get('/logout', deserializeUser, requireUser, logoutHandler);

// // Refresh access token
// router.get('/refresh', refreshAccessTokenHandler);

// export default router;

import express from 'express';
import { AuthController } from '../controllers/auth.controller';
import { protect } from '../middleware/auth.middleware';
import { 
  validateLogin, 
  validateRegister,
  validateForgotPassword,
  validateResetPassword
} from '../middleware/validation.middleware';

const router = express.Router();
const authController = new AuthController();

// Public authentication routes
router.post('/register', validateRegister, authController.register);
router.post('/login', validateLogin, authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/forgot-password', validateForgotPassword, authController.forgotPassword);
router.patch('/reset-password/:token', validateResetPassword, authController.resetPassword);

// Protected authentication routes
router.use(protect);

router.post('/logout', authController.logout);
router.get('/me', authController.getMe);

export default router;