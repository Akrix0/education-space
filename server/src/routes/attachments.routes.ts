import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../lib/prisma';
import { contentDispositionHeader, decodeUploadFilename } from '../lib/filename';
import {
  hasGroupAccess,
  requireAdmin,
  requireAuth,
  requireMaterialsView,
} from '../middleware/auth';
import { maxUploadFileSizeBytes, storageService } from '../services/storage.service';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxUploadFileSizeBytes },
});

router.post('/', requireAuth, requireAdmin, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'FILE_REQUIRED', message: 'Оберіть файл для завантаження.' });
      return;
    }

    const lessonId = typeof req.body.lessonId === 'string' && req.body.lessonId ? req.body.lessonId : null;
    const taskId = typeof req.body.taskId === 'string' && req.body.taskId ? req.body.taskId : null;

    if (!lessonId && !taskId) {
      res.status(400).json({ error: 'TARGET_REQUIRED', message: 'Вкажіть lessonId або taskId.' });
      return;
    }

    if (lessonId) {
      const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
      if (!lesson) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Урок не знайдено.' });
        return;
      }
    }

    if (taskId) {
      const task = await prisma.task.findUnique({ where: { id: taskId } });
      if (!task) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Завдання не знайдено.' });
        return;
      }
    }

    const fileName = decodeUploadFilename(req.file.originalname);
    const mimeType = req.file.mimetype || 'application/octet-stream';
    const storageKey = await storageService.save(req.file.buffer, fileName, mimeType);

    const attachment = await prisma.attachment.create({
      data: {
        lessonId: taskId ? null : lessonId,
        taskId,
        fileName,
        fileSize: req.file.size,
        mimeType,
        storageKey,
      },
    });

    res.status(201).json(attachment);
  } catch (error) {
    next(error);
  }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const attachment = await prisma.attachment.findUnique({
      where: { id },
      include: {
        lesson: { select: { groupId: true } },
        task: {
          select: {
            lesson: { select: { groupId: true } },
          },
        },
      },
    });

    if (!attachment) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Файл не знайдено.' });
      return;
    }

    const groupId = attachment.lesson?.groupId ?? attachment.task?.lesson.groupId;
    if (!groupId) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Групу файлу не знайдено.' });
      return;
    }

    if (!hasGroupAccess(req.user!, groupId)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Немає доступу до цього файлу.' });
      return;
    }

    const allowed = await requireMaterialsView(req.user!, groupId, res);
    if (!allowed) {
      return;
    }

    const fileBuffer = await storageService.get(attachment.storageKey);
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', contentDispositionHeader(attachment.fileName));
    res.send(fileBuffer);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const attachment = await prisma.attachment.findUnique({ where: { id } });

    if (!attachment) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Файл не знайдено.' });
      return;
    }

    await prisma.attachment.delete({ where: { id } });
    await storageService.delete(attachment.storageKey);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export default router;
