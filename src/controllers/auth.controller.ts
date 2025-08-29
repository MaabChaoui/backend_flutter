// import { CookieOptions, NextFunction, Request, Response } from 'express';
// import config from 'config';
// import { CreateUserInput, LoginUserInput } from '../schemas/user.schema';
// import {
//   createUser,
//   findUserByEmail,
//   findUserById,
//   signTokens,
// } from '../services/user.service';
// import AppError from '../utils/appError';
// import redisClient from '../utils/connectRedis';
// import { signJwt, verifyJwt } from '../utils/jwt';
// import { User } from '../entities/user.entity';

// const cookiesOptions: CookieOptions = {
//   httpOnly: true,
//   sameSite: 'lax',
// };

// if (process.env.NODE_ENV === 'production') cookiesOptions.secure = true;

// const accessTokenCookieOptions: CookieOptions = {
//   ...cookiesOptions,
//   expires: new Date(
//     Date.now() + config.get<number>('accessTokenExpiresIn') * 60 * 1000
//   ),
//   maxAge: config.get<number>('accessTokenExpiresIn') * 60 * 1000,
// };

// const refreshTokenCookieOptions: CookieOptions = {
//   ...cookiesOptions,
//   expires: new Date(
//     Date.now() + config.get<number>('refreshTokenExpiresIn') * 60 * 1000
//   ),
//   maxAge: config.get<number>('refreshTokenExpiresIn') * 60 * 1000,
// };

// export const registerUserHandler = async (
//   req: Request<{}, {}, CreateUserInput>,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     const { name, password, email } = req.body;

//     const user = await createUser({
//       name,
//       email: email.toLowerCase(),
//       password,
//     });

//     res.status(201).json({
//       status: 'success',
//       data: {
//         user,
//       },
//     });
//   } catch (err: any) {
//     if (err.code === '23505') {
//       return res.status(409).json({
//         status: 'fail',
//         message: 'User with that email already exist',
//       });
//     }
//     next(err);
//   }
// };

// export const loginUserHandler = async (
//   req: Request<{}, {}, LoginUserInput>,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     const { email, password } = req.body;
//     const user = await findUserByEmail({ email });

//     //1. Check if user exists and password is valid
//     if (!user || !(await User.comparePasswords(password, user.password))) {
//       return next(new AppError(400, 'Invalid email or password'));
//     }

//     // 2. Sign Access and Refresh Tokens
//     const { access_token, refresh_token } = await signTokens(user);

//     // 3. Add Cookies
//     res.cookie('access_token', access_token, accessTokenCookieOptions);
//     res.cookie('refresh_token', refresh_token, refreshTokenCookieOptions);
//     res.cookie('logged_in', true, {
//       ...accessTokenCookieOptions,
//       httpOnly: false,
//     });

//     // 4. Send response
//     res.status(200).json({
//       status: 'success',
//       access_token,
//     });
//   } catch (err: any) {
//     next(err);
//   }
// };

// export const refreshAccessTokenHandler = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     const refresh_token = req.cookies.refresh_token;

//     const message = 'Could not refresh access token';

//     if (!refresh_token) {
//       return next(new AppError(403, message));
//     }

//     // Validate refresh token
//     const decoded = verifyJwt<{ sub: string }>(
//       refresh_token,
//       'refreshTokenPublicKey'
//     );

//     if (!decoded) {
//       return next(new AppError(403, message));
//     }

//     // Check if user has a valid session
//     const session = await redisClient.get(decoded.sub);

//     if (!session) {
//       return next(new AppError(403, message));
//     }

//     // Check if user still exist
//     const user = await findUserById(JSON.parse(session).id);

//     if (!user) {
//       return next(new AppError(403, message));
//     }

//     // Sign new access token
//     const access_token = signJwt({ sub: user.id }, 'accessTokenPrivateKey', {
//       expiresIn: `${config.get<number>('accessTokenExpiresIn')}m`,
//     });

//     // 4. Add Cookies
//     res.cookie('access_token', access_token, accessTokenCookieOptions);
//     res.cookie('logged_in', true, {
//       ...accessTokenCookieOptions,
//       httpOnly: false,
//     });

//     // 5. Send response
//     res.status(200).json({
//       status: 'success',
//       access_token,
//     });
//   } catch (err: any) {
//     next(err);
//   }
// };

// const logout = (res: Response) => {
//   res.cookie('access_token', '', { maxAge: 1 });
//   res.cookie('refresh_token', '', { maxAge: 1 });
//   res.cookie('logged_in', '', { maxAge: 1 });
// };

// export const logoutHandler = async (
//   req: Request,
//   res: Response,
//   next: NextFunction
// ) => {
//   try {
//     const user = res.locals.user;

//     await redisClient.del(user.id);
//     logout(res);

//     res.status(200).json({
//       status: 'success',
//     });
//   } catch (err: any) {
//     next(err);
//   }
// };


import { Request, Response, NextFunction } from 'express';
import { UserService } from '../services/user.service';
import { UserRepository } from '../repositories/user.repository';
import { User } from '../entities/user.entity';
import AppError from '../utils/appError';
import { verifyJwt } from '../utils/jwt';
import redisClient from '../utils/connectRedis';

export class AuthController {
  private userService: UserService;

  constructor() {
    const userRepository = new UserRepository();
    this.userService = new UserService(userRepository);
  }

  // Register new user
  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, username, email, password } = req.body;

      const userData = {
        name,
        username,
        email,
        password,
      };

      const user = await this.userService.createUser(userData);
      const { access_token, refresh_token } = await this.userService.signTokens(user);

      // Set refresh token as httpOnly cookie
      res.cookie('refresh_token', refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.status(201).json({
        status: 'success',
        message: 'User registered successfully',
        data: {
          user,
          access_token,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Login user
  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { emailOrUsername, password } = req.body;

      // Find user by email or username
      const user = await this.userService.findUserByEmailOrUsername(emailOrUsername);
      if (!user) {
        return next(new AppError('Invalid email/username or password', 401));
      }

      // Check password
      const isPasswordValid = await User.comparePasswords(password, user.password);
      if (!isPasswordValid) {
        return next(new AppError('Invalid email/username or password', 401));
      }

      // Check if user is verified (if verification is required)
      if (!user.verified && process.env.REQUIRE_EMAIL_VERIFICATION === 'true') {
        return next(new AppError('Please verify your email address first', 401));
      }

      // Generate tokens
      const { access_token, refresh_token } = await this.userService.signTokens(user);

      // Set refresh token as httpOnly cookie
      res.cookie('refresh_token', refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.status(200).json({
        status: 'success',
        message: 'Login successful',
        data: {
          user,
          access_token,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Refresh access token
  refreshToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      let refresh_token = req.cookies.refresh_token;

      if (!refresh_token && req.body.refresh_token) {
        refresh_token = req.body.refresh_token;
      }

      if (!refresh_token) {
        return next(new AppError('Refresh token not provided', 401));
      }

      // Verify refresh token
      const decoded = verifyJwt<{ sub: string }>(refresh_token, 'refreshTokenPrivateKey');
      if (!decoded) {
        return next(new AppError('Invalid refresh token', 401));
      }

      // Check if user still exists
      const user = await this.userService.findUserById(decoded.sub);
      if (!user) {
        return next(new AppError('User no longer exists', 401));
      }

      // Check if user session exists in Redis
      const session = await redisClient.get(user.id);
      if (!session) {
        return next(new AppError('Session expired. Please log in again', 401));
      }

      // Generate new tokens
      const { access_token, refresh_token: new_refresh_token } = await this.userService.signTokens(user);

      // Set new refresh token as httpOnly cookie
      res.cookie('refresh_token', new_refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.status(200).json({
        status: 'success',
        message: 'Token refreshed successfully',
        data: {
          access_token,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // Logout user
  logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;

      if (userId) {
        await this.userService.logout(userId);
      }

      // Clear refresh token cookie
      res.clearCookie('refresh_token');

      res.status(200).json({
        status: 'success',
        message: 'Logout successful',
      });
    } catch (error) {
      next(error);
    }
  };

  // Get current user
  getMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return next(new AppError('User not found', 404));
      }

      const profile = await this.userService.getUserProfile(userId);

      res.status(200).json({
        status: 'success',
        data: profile,
      });
    } catch (error) {
      next(error);
    }
  };

  // Forgot password
  forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;

      const user = await this.userService.findUserByEmail(email);
      if (!user) {
        // Don't reveal if email exists for security
        return res.status(200).json({
          status: 'success',
          message: 'If an account with that email exists, a password reset link has been sent.',
        });
      }

      // Generate reset token (implement this based on your requirements)
      // For now, just return success message
      // In a real implementation, you would:
      // 1. Generate a secure reset token
      // 2. Save it to database with expiration
      // 3. Send email with reset link

      res.status(200).json({
        status: 'success',
        message: 'If an account with that email exists, a password reset link has been sent.',
      });
    } catch (error) {
      next(error);
    }
  };

  // Reset password
  resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token } = req.params;
      const { password } = req.body;

      // In a real implementation, you would:
      // 1. Verify the reset token
      // 2. Check if it's not expired
      // 3. Find user by token
      // 4. Update user's password
      // 5. Invalidate the reset token

      // For now, just return an error since this is not fully implemented
      return next(new AppError('Password reset functionality not implemented', 501));

      // Example implementation structure:
      /*
      const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
      const user = await this.userService.findUserByResetToken(hashedToken);
      
      if (!user || user.passwordResetExpires < new Date()) {
        return next(new AppError('Token is invalid or has expired', 400));
      }

      await this.userService.updatePassword(user.id, '', password, user.id);
      await this.userService.clearResetToken(user.id);

      const { access_token, refresh_token } = await this.userService.signTokens(user);

      res.cookie('refresh_token', refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        status: 'success',
        message: 'Password reset successful',
        data: {
          user,
          access_token,
        },
      });
      */
    } catch (error) {
      next(error);
    }
  };
}