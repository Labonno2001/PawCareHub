
import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { NotificationsService } from './notifications.service';
import { AuthGuard } from '../auth/auth.guard';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  private getUserId(request: Request): number {
    const userId = request.session.userId;

    if (!userId) {
      throw new UnauthorizedException('User is not authenticated');
    }

    return userId;
  }

  // Get all notifications for the logged-in user
  @Get()
  findMyNotifications(@Req() request: Request) {
    return this.notificationsService.findAllByUser(
      this.getUserId(request),
    );
  }

  // Get unread notification count
  @Get('unread-count')
  getUnreadCount(@Req() request: Request) {
    return this.notificationsService.getUnreadCount(
      this.getUserId(request),
    );
  }

  // Mark all notifications as read
  @Patch('read-all')
  markAllAsRead(@Req() request: Request) {
    return this.notificationsService.markAllAsRead(
      this.getUserId(request),
    );
  }

  // Mark one notification as read
  @Patch(':id/read')
  markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    return this.notificationsService.markAsRead(
      id,
      this.getUserId(request),
    );
  }

  // Delete one notification
  @Delete(':id')
  deleteNotification(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request,
  ) {
    return this.notificationsService.delete(
      id,
      this.getUserId(request),
    );
  }
}
