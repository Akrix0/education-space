import type { Attachment, Group, Lesson, LessonStatus, Role, StudentMessage, Task, User } from '../types';

const TOKEN_STORAGE_KEY = 'education_space_token';

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: Record<string, unknown> | null = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  }

  if (!response.ok) {
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Помилка запиту (${response.status})`;
    const code = payload && typeof payload.error === 'string' ? payload.error : undefined;
    throw new ApiError(response.status, message, code);
  }

  return payload as T;
}

export async function downloadFile(url: string, fileName: string): Promise<void> {
  const token = getStoredToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, { headers });
  if (!response.ok) {
    let message = 'Не вдалося завантажити файл.';
    try {
      const errData = (await response.json()) as { message?: string };
      if (errData?.message) {
        message = errData.message;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(response.status, message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    me: () => apiFetch<{ user: User }>('/api/auth/me'),
  },

  groups: {
    list: () => apiFetch<Group[]>('/api/groups'),
    get: (groupId: string) => apiFetch<Group>(`/api/groups/${groupId}`),
    create: (data: { name: string }) =>
      apiFetch<Group>('/api/groups', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      groupId: string,
      data: Partial<Pick<Group, 'name' | 'allowMaterialsView' | 'allowStudentMessages'>>,
    ) =>
      apiFetch<Group>(`/api/groups/${groupId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (groupId: string) =>
      apiFetch<void>(`/api/groups/${groupId}`, {
        method: 'DELETE',
      }),
  },

  users: {
    list: (groupId?: string) =>
      apiFetch<User[]>(groupId ? `/api/users?groupId=${encodeURIComponent(groupId)}` : '/api/users'),
    create: (data: {
      username: string;
      password: string;
      displayName: string;
      role?: Role;
      groupId?: string | null;
    }) =>
      apiFetch<User>('/api/users', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: string,
      data: {
        username?: string;
        password?: string;
        displayName?: string;
        role?: Role;
        groupId?: string | null;
      },
    ) =>
      apiFetch<User>(`/api/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      apiFetch<void>(`/api/users/${id}`, {
        method: 'DELETE',
      }),
  },

  lessons: {
    listByGroup: (groupId: string) => apiFetch<Lesson[]>(`/api/groups/${groupId}/lessons`),
    create: (
      groupId: string,
      data: { title: string; orderIndex?: number; theoryMarkdown?: string; status?: LessonStatus },
    ) =>
      apiFetch<Lesson>(`/api/groups/${groupId}/lessons`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      lessonId: string,
      data: { title?: string; orderIndex?: number; theoryMarkdown?: string; status?: LessonStatus },
    ) =>
      apiFetch<Lesson>(`/api/lessons/${lessonId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    uploadMarkdown: (lessonId: string, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiFetch<Lesson>(`/api/lessons/${lessonId}/upload-markdown`, {
        method: 'POST',
        body: formData,
      });
    },
    delete: (lessonId: string) =>
      apiFetch<void>(`/api/lessons/${lessonId}`, {
        method: 'DELETE',
      }),
  },

  tasks: {
    create: (
      lessonId: string,
      data: {
        numberLabel: string;
        title?: string | null;
        description?: string | null;
        codeSnippet?: string | null;
        isCompleted?: boolean;
        teacherNotes?: string | null;
        orderIndex?: number;
      },
    ) =>
      apiFetch<Task>(`/api/lessons/${lessonId}/tasks`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      taskId: string,
      data: Partial<{
        numberLabel: string;
        title: string | null;
        description: string | null;
        codeSnippet: string | null;
        isCompleted: boolean;
        teacherNotes: string | null;
        orderIndex: number;
      }>,
    ) =>
      apiFetch<Task>(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    delete: (taskId: string) =>
      apiFetch<void>(`/api/tasks/${taskId}`, {
        method: 'DELETE',
      }),
  },

  attachments: {
    upload: (target: { lessonId?: string; taskId?: string }, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      if (target.lessonId) formData.append('lessonId', target.lessonId);
      if (target.taskId) formData.append('taskId', target.taskId);
      return apiFetch<Attachment>('/api/attachments', {
        method: 'POST',
        body: formData,
      });
    },
    download: (attachment: Attachment) =>
      downloadFile(`/api/attachments/${attachment.id}/download`, attachment.fileName),
    delete: (id: string) =>
      apiFetch<void>(`/api/attachments/${id}`, {
        method: 'DELETE',
      }),
  },

  messages: {
    list: (groupId?: string) =>
      apiFetch<StudentMessage[]>(
        groupId ? `/api/messages?groupId=${encodeURIComponent(groupId)}` : '/api/messages',
      ),
    send: (data: { textContent?: string; file?: File | null; groupId?: string }) => {
      const formData = new FormData();
      if (data.textContent) formData.append('textContent', data.textContent);
      if (data.groupId) formData.append('groupId', data.groupId);
      if (data.file) formData.append('file', data.file);
      return apiFetch<StudentMessage>('/api/messages', {
        method: 'POST',
        body: formData,
      });
    },
    download: (message: StudentMessage) =>
      downloadFile(`/api/messages/${message.id}/download`, message.fileName || 'file'),
    toggleRead: (id: string, isRead?: boolean) =>
      apiFetch<StudentMessage>(`/api/messages/${id}/read`, {
        method: 'PATCH',
        body: JSON.stringify(isRead !== undefined ? { isRead } : {}),
      }),
    delete: (id: string) =>
      apiFetch<void>(`/api/messages/${id}`, {
        method: 'DELETE',
      }),
  },
};
