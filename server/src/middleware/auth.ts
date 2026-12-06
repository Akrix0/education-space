import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  groupId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  userId: string;
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev-insecure-jwt-secret-change-me';
}

export function signAuthToken(userId: string): string {
  return jwt.sign({ userId }, getJwtSecret(), { expiresIn: '7d' });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Потрібна авторизація.' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    const decoded = jwt.verify(token, getJwtSecret()) as JwtPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        role: true,
        groupId: true,
      },
    });

    if (!user) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Користувача не знайдено.' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Недійсний або прострочений токен.' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== Role.ADMIN) {
    res.status(403).json({ error: 'FORBIDDEN', message: 'Доступ дозволено лише викладачу.' });
    return;
  }
  next();
}

export function hasGroupAccess(user: AuthUser, groupId: string): boolean {
  if (user.role === Role.ADMIN) {
    return true;
  }
  return user.groupId === groupId;
}

export function requireGroupAccess(
  getGroupId: (req: Request) => string,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Потрібна авторизація.' });
      return;
    }
    const groupId = getGroupId(req);
    if (!hasGroupAccess(req.user, groupId)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Немає доступу до цієї групи.' });
      return;
    }
    next();
  };
}

export async function requireMaterialsView(
  user: AuthUser,
  groupId: string,
  res: Response,
): Promise<boolean> {
  if (user.role === Role.ADMIN) {
    return true;
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { allowMaterialsView: true },
  });

  if (!group) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Групу не знайдено.' });
    return false;
  }

  if (!group.allowMaterialsView) {
    res.status(403).json({
      error: 'MATERIALS_DISABLED',
      message: 'Викладач тимчасово закрив доступ до конспектів і матеріалів для цієї групи.',
    });
    return false;
  }

  return true;
}

export async function requireStudentMessages(
  user: AuthUser,
  groupId: string,
  res: Response,
): Promise<boolean> {
  if (user.role === Role.ADMIN) {
    return true;
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { allowStudentMessages: true },
  });

  if (!group) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Групу не знайдено.' });
    return false;
  }

  if (!group.allowStudentMessages) {
    res.status(403).json({
      error: 'MESSAGES_DISABLED',
      message: 'Викладач тимчасово вимкнув надсилання повідомлень і файлів для цієї групи.',
    });
    return false;
  }

  return true;
}
