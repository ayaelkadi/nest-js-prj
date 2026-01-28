import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Review } from './review.entity';
import { Repository } from 'typeorm';
import { ProductsService } from '../products/products.service';
import { UsersService } from '../users/users.service';
import { CreateReviewDto } from './dtos/create-review.dto';
import { UpdateReviewDto } from './dtos/update-review.dto';
import { JWTPayloadType } from '../utils/types';
import { UserType } from '../utils/enums';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    private readonly productsService: ProductsService,
    private readonly usersService: UsersService,
  ) {}
  /**
   * Create new review
   * @param productId
   * @param userId
   * @param dto
   * @returns
   */
  public async createReview(
    productId: number,
    userId: number,
    dto: CreateReviewDto,
  ) {
    const product = await this.productsService.getOneBy(productId);
    const user = await this.usersService.getCurrentUser(userId);

    const review = this.reviewsRepository.create({ ...dto, user, product });
    const result = await this.reviewsRepository.save(review);

    return {
      id: result.id,
      comment: result.comment,
      rating: result.rating,
      createdAt: result.createdAt,
      userId: user.id,
      productId: product.id,
    };
  }
  /**
   * Get all reviews
   * @returns
   */
  public async getAll(pageNumber: number, reviewPerPage: number) {
    return this.reviewsRepository.find({
      skip: reviewPerPage * (pageNumber - 1),
      take: reviewPerPage,
      order: { createdAt: 'DESC' },
    });
  }
  /**
   * update reviews
   * @param reviewId
   * @param userId
   * @param dto
   */
  public async update(reviewId: number, userId: number, dto: UpdateReviewDto) {
    const review = await this.getReviewBy(reviewId);
    if (review.user.id !== userId)
      throw new ForbiddenException('access denied, you are not allowed');

    review.rating = dto.rating ?? review.rating;
    review.comment = dto.comment ?? review.comment;

    return this.reviewsRepository.save(review);
  }
  /**
   * Delete review
   * @param reviewId
   * @param payload
   * @returns
   */

  public async delete(reviewId: number, payload: JWTPayloadType) {
    const review = await this.getReviewBy(reviewId);

    if (review.user.id === payload.id || payload.userType === UserType.ADMIN) {
      await this.reviewsRepository.remove(review);
      return { message: 'Review has been deleted' };
    }
    throw new ForbiddenException('you are not allowed');
  }
  /**
   * Get single review by id
   * @param id
   * @returns
   */
  private async getReviewBy(id: number) {
    const review = await this.reviewsRepository.findOne({
      where: { id },
    });
    if (!review) throw new NotFoundException('review not found');
    return review;
  }
}
