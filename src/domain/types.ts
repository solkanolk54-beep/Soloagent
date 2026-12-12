export type ToneStyle = 'direct' | 'analytical' | 'warm' | 'formal';
export type DialectStyle = 'msa' | 'gulf' | 'egyptian' | 'bilingual';
export type MemoryCategory = 'identity' | 'work' | 'health' | 'relationships' | 'rules';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'done';
export type NoteFolder = 'ideas' | 'work' | 'personal' | 'daily';

export interface AgentProfile {
  uid: string;
  displayName: string;
  email: string;
  agentName: string;
  preferredCallName: string;
  tone: ToneStyle;
  dialect: DialectStyle;
  customInstructions: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PersonalMemory {
  id: string;
  ownerId: string;
  fact: string;
  category: MemoryCategory;
  source: 'manual' | 'agent';
  createdAt: string;
  updatedAt: string;
}

export interface PersonalTask {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface PersonalNote {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  folder: NoteFolder;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  actionsSummary: string;
  createdAt: string;
}

export type AgentMutation =
  | {
      type: 'save_memory';
      fact: string;
      category: MemoryCategory;
    }
  | {
      type: 'create_task';
      title: string;
      notes: string;
      priority: TaskPriority;
      category: string;
      dueDate: string;
    }
  | {
      type: 'update_task_status';
      taskTitleQuery: string;
      status: TaskStatus;
    }
  | {
      type: 'create_note';
      title: string;
      content: string;
      folder: NoteFolder;
    };

export interface PersonalStats {
  memoriesCount: number;
  pendingTasksCount: number;
  inProgressTasksCount: number;
  completedTasksCount: number;
  notesCount: number;
  pinnedNotesCount: number;
}
