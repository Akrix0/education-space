import { Router } from 'express';
import { LessonStatus } from '@prisma/client';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import {
  hasGroupAccess,
  requireAdmin,
  requireAuth,
  requireMaterialsView,
} from '../middleware/auth';
import { storageService } from '../services/storage.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const createLessonSchema = z.object({
  title: z.string().trim().min(1, 'Вкажіть назву уроку').max(200),
  orderIndex: z.number().int().optional(),
  theoryMarkdown: z.string().optional().default(''),
  status: z.nativeEnum(LessonStatus).optional().default(LessonStatus.NOT_COMPLETED),
});

const updateLessonSchema = z.object({
  title: z.string().trim().min(1, 'Назва уроку не може бути порожньою').max(200).optional(),
  orderIndex: z.number().int().optional(),
  theoryMarkdown: z.string().optional(),
  status: z.nativeEnum(LessonStatus).optional(),
});

router.get('/groups/:groupId/lessons', requireAuth, async (req, res, next) => {
  try {
    const groupId = String(req.params.groupId);
    if (!hasGroupAccess(req.user!, groupId)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Немає доступу до цієї групи.' });
      return;
    }

    const allowed = await requireMaterialsView(req.user!, groupId, res);
    if (!allowed) {
      return;
    }

    const lessons = await prisma.lesson.findMany({
      where: { groupId },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
      include: {
        attachments: {
          orderBy: { createdAt: 'asc' },
        },
        tasks: {
          orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
          include: {
            attachments: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
      },
    });

    res.json(lessons);
  } catch (error) {
    next(error);
  }
});

router.post('/groups/:groupId/lessons', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const groupId = String(req.params.groupId);
    const data = createLessonSchema.parse(req.body);

    const group = await prisma.group.findUnique({ where: { id: groupId } });
    if (!group) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Групу не знайдено.' });
      return;
    }

    let orderIndex = data.orderIndex;
    if (orderIndex === undefined) {
      const lastLesson = await prisma.lesson.findFirst({
        where: { groupId },
        orderBy: { orderIndex: 'desc' },
        select: { orderIndex: true },
      });
      orderIndex = (lastLesson?.orderIndex ?? 0) + 1;
    }

    const lesson = await prisma.lesson.create({
      data: {
        groupId,
        title: data.title,
        orderIndex,
        theoryMarkdown: data.theoryMarkdown,
        status: data.status,
      },
      include: {
        attachments: true,
        tasks: {
          include: { attachments: true },
        },
      },
    });

    res.status(201).json(lesson);
  } catch (error) {
    next(error);
  }
});

router.patch('/lessons/:lessonId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const lessonId = String(req.params.lessonId);
    const data = updateLessonSchema.parse(req.body);

    const lesson = await prisma.lesson.update({
      where: { id: lessonId },
      data,
      include: {
        attachments: { orderBy: { createdAt: 'asc' } },
        tasks: {
          orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
          include: { attachments: { orderBy: { createdAt: 'asc' } } },
        },
      },
    });

    res.json(lesson);
  } catch (error) {
    next(error);
  }
});

router.post(
  '/lessons/:lessonId/upload-markdown',
  requireAuth,
  requireAdmin,
  upload.single('file'),
  async (req, res, next) => {
    try {
      const lessonId = String(req.params.lessonId);
      if (!req.file) {
        res.status(400).json({ error: 'FILE_REQUIRED', message: 'Оберіть .md файл для завантаження.' });
        return;
      }

      const theoryMarkdown = req.file.buffer.toString('utf8');
      const lesson = await prisma.lesson.update({
        where: { id: lessonId },
        data: { theoryMarkdown },
        include: {
          attachments: { orderBy: { createdAt: 'asc' } },
          tasks: {
            orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
            include: { attachments: { orderBy: { createdAt: 'asc' } } },
          },
        },
      });

      res.json(lesson);
    } catch (error) {
      next(error);
    }
  },
);

router.delete('/lessons/:lessonId', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const lessonId = String(req.params.lessonId);

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        attachments: { select: { storageKey: true } },
        tasks: {
          include: {
            attachments: { select: { storageKey: true } },
          },
        },
      },
    });

    if (!lesson) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Урок не знайдено.' });
      return;
    }

    const keys: string[] = [];
    for (const att of lesson.attachments) {
      keys.push(att.storageKey);
    }
    for (const task of lesson.tasks) {
      for (const att of task.attachments) {
        keys.push(att.storageKey);
      }
    }

    await prisma.lesson.delete({ where: { id: lessonId } });
    await Promise.allSettled(keys.map((key) => storageService.delete(key)));

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
