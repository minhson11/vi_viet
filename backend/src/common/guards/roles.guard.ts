import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { Role } from '../enums/role.enum.js';

const AUTH_CACHE_TTL_MS = 30_000;
const AUTH_CACHE_MAX_ENTRIES = 5_000;
const userAuthCache = new Map<
  string,
  { role: string; status: string; expiresAt: number }
>();

export function invalidateUserAuthCache(userId: string | bigint): void {
  userAuthCache.delete(String(userId));
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (user?.status && user.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị khóa hoặc ngừng hoạt động.',
      );
    }
    if (!user?.id) {
      if (!requiredRoles?.length) return true;
      throw new ForbiddenException(
        'Bạn không có quyền truy cập tài nguyên này.',
      );
    }

    const userIdKey = String(user.id);
    const now = Date.now();
    let dbUser: { role: string; status: string } | null = null;
    const cached = userAuthCache.get(userIdKey);

    if (cached && cached.expiresAt > now) {
      dbUser = { role: cached.role, status: cached.status };
    } else {
      const fresh = await this.prisma.users.findUnique({
        where: { id: BigInt(userIdKey) },
        select: { role: true, status: true },
      });
      if (fresh) {
        if (!userAuthCache.has(userIdKey) && userAuthCache.size >= AUTH_CACHE_MAX_ENTRIES) {
          const oldestKey = userAuthCache.keys().next().value;
          if (oldestKey) userAuthCache.delete(oldestKey);
        }
        userAuthCache.set(userIdKey, {
          role: fresh.role,
          status: fresh.status,
          expiresAt: now + AUTH_CACHE_TTL_MS,
        });
        dbUser = fresh;
      }
    }

    if (!dbUser || dbUser.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản của bạn đã bị khóa hoặc không tồn tại.',
      );
    }

    request.user.role = dbUser.role;
    request.user.status = dbUser.status;
    if (requiredRoles?.length && !requiredRoles.includes(dbUser.role as Role)) {
      throw new ForbiddenException(
        'Bạn không có quyền truy cập tài nguyên này.',
      );
    }

    return true;
  }
}
