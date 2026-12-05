import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Skips JwtAuthGuard for a route or controller (e.g. register, login, health). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);