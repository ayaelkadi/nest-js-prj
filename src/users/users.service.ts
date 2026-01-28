import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RegisterDto } from './dtos/register.dto';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { LoginDto } from './dtos/login.dto';
import { JWTPayloadType, AccessTokenType } from '../utils/types';
import { UpdateUserDto } from './dtos/update-user.dto';
import { UserType } from '../utils/enums';
import { AuthProvider } from './auth.provider';
import { join } from 'node:path';
import { existsSync, unlinkSync } from 'node:fs';
import { ResetPasswordDto } from './dtos/reset-password.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    private readonly authProvider: AuthProvider,
  ) {}

  /**
   * Create new user
   * @param  registerDto data for creating new user
   * @returns JWT(access token)
   */
  public async register(registerDto: RegisterDto) {
    return this.authProvider.register(registerDto);
  }

  /**
   * Log In user
   * @param loginDto  data for login to user account
   * @returns JWT (access token)
   */
  public async login(loginDto: LoginDto) {
    return this.authProvider.login(loginDto);
  }
  /**
   * Get current user {login user}
   * @param id id of the logged in user
   * @returns the user from the database
   */

  public async getCurrentUser(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
    });
    if (!user) throw new NotFoundException('user not found');
    return user;
  }

  /**
   * Get all users from the database
   * @returns collection of users
   */
  public getAll(): Promise<User[]> {
    return this.usersRepository.find();
  }

  /**
   * update user
   * @param id id of the logged in user
   * @param updateUserDto data for updating the user
   * @returns updated user from the database
   */
  public async update(id: number, updateUserDto: UpdateUserDto) {
    const { password, username } = updateUserDto;
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    user.username = username ?? user.username;
    if (password) {
      user.password = await this.authProvider.hashPassword(password);
    }
    return this.usersRepository.save(user);
  }

  /**
   * Delete user
   * @param userId
   * @param payload
   * @returns
   */

  public async delete(userId: number, payload: JWTPayloadType) {
    const user = await this.getCurrentUser(userId);
    if (user.id === payload?.id || payload.userType === UserType.ADMIN) {
      await this.usersRepository.remove(user);
      return { message: 'User has been deleted' };
    }

    throw new ForbiddenException('access denied, you are not allowed');
  }
  /**
   * Set Profile Image
   * @param userId
   * @param newProfileImage
   */
  public async setProfileImage(userId: number, newProfileImage: string) {
    const user = await this.getCurrentUser(userId);
    if (user.profileImage === null) {
      user.profileImage = newProfileImage;
    } else {
      await this.removeProfileImage(userId);
      user.profileImage = newProfileImage;
    }
    return this.usersRepository.save(user);
  }
  /**
   * Remove profile image
   * @param userId
   * @returns
   */
  public async removeProfileImage(userId: number) {
    const user = await this.getCurrentUser(userId);
    if (user.profileImage === null)
      throw new BadRequestException('there is no profile image');

    const imagePath = join(
      process.cwd(),
      `./images/users/${user.profileImage}`,
    );
    if (user.profileImage && existsSync(imagePath)) {
      unlinkSync(imagePath);
    }
    user.profileImage = null as any;
    return this.usersRepository.save(user);
  }
  /**
   * Verify Email
   * @param userId
   * @param verificationToken
   * @returns
   */
  public async verifyEmail(userId: number, verificationToken: string) {
    const user = await this.getCurrentUser(userId);

    if (user.verificationToken === null)
      throw new NotFoundException('there is no verification token');

    if (user.verificationToken !== verificationToken)
      throw new BadRequestException('invalid link');

    user.isAccountVerified = true;
    user.verificationToken = null;

    await this.usersRepository.save(user);
    return {
      message: 'Your email has been verified, Please log in to your account',
    };
  }
  /**
   * Sending reset password template
   * @param email
   * @returns
   */
  public sendResetPassword(email: string) {
    return this.authProvider.sendResetPasswordLink(email);
  }
  /**
   * Get reset password link
   * @param userId
   * @param resetPasswordToken
   * @returns
   */
  public getResetPassword(userId: number, resetPasswordToken: string) {
    return this.authProvider.getResetPasswordLink(userId, resetPasswordToken);
  }
  /**
   * Reset the password
   * @param dto
   * @returns
   */

  public resetPassword(dto: ResetPasswordDto) {
    return this.authProvider.resetPassword(dto);
  }
}
