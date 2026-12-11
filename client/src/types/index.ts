export type Role = 'ADMIN' | 'STUDENT';

export type LessonStatus = 'NOT_COMPLETED' | 'COMPLETED' | 'REPEAT';

export interface GroupSummary {
  id: string;
  name: string;
  allowMaterialsView: boolean;
  allowStudentMessages: boolean;
}

export interface Group extends GroupSummary {
  createdAt: string;
  _count?: {
    users: number;
    lessons: number;
    messages: number;
  };
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  groupId: string | null;
  createdAt?: string;
  group?: GroupSummary | { id: string; name: string } | null;
}

export interface Attachment {
  id: string;
  lessonId: string | null;
  taskId: string | null;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  createdAt: string;
}

export interface Task {
  id: string;
  lessonId: string;
  numberLabel: string;
  title: string | null;
  description: string | null;
  codeSnippet: string | null;
  isCompleted: boolean;
  teacherNotes: string | null;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  attachments: Attachment[];
}

export interface Lesson {
  id: string;
  groupId: string;
  title: string;
  orderIndex: number;
  theoryMarkdown: string;
  status: LessonStatus;
  createdAt: string;
  updatedAt: string;
  attachments: Attachment[];
  tasks: Task[];
}

export interface StudentMessage {
  id: string;
  groupId: string;
  studentId: string;
  textContent: string | null;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  storageKey: string | null;
  isRead: boolean;
  createdAt: string;
  student: {
    id: string;
    username: string;
    displayName: string;
  };
  group: {
    id: string;
    name: string;
  };
}
