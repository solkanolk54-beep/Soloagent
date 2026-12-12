import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  clampText,
  sanitizeMemoryInput,
  sanitizeNoteInput,
  sanitizeProfileSettings,
  sanitizeTaskInput,
} from '../domain/agentLogic';
import type {
  AgentMutation,
  AgentProfile,
  ChatMessage,
  Conversation,
  MemoryCategory,
  NoteFolder,
  PersonalMemory,
  PersonalNote,
  PersonalTask,
  TaskPriority,
  TaskStatus,
} from '../domain/types';
import { db, handleFirestoreError, OperationType } from './firebase';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export async function ensureUserProfile(user: User): Promise<AgentProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'مستخدم'),
        email: String(data.email || user.email || ''),
        agentName: String(data.agentName || 'soloagent'),
        preferredCallName: String(data.preferredCallName || user.displayName || ''),
        tone: data.tone || 'direct',
        dialect: data.dialect || 'msa',
        customInstructions: String(data.customInstructions || ''),
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    }

    const displayName = clampText(
      user.displayName || user.email?.split('@')[0] || 'مستخدم',
      BLUEPRINT_LIMITS.displayNameMax,
    ) || 'مستخدم';
    const email = clampText(user.email || '', BLUEPRINT_LIMITS.emailMax);
    const preferredCallName = clampText(
      user.displayName?.split(' ')[0] || '',
      BLUEPRINT_LIMITS.preferredCallNameMax,
    );

    const payload = {
      uid: user.uid,
      displayName,
      email,
      agentName: 'soloagent',
      preferredCallName,
      tone: 'direct' as const,
      dialect: 'msa' as const,
      customInstructions: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      agentName: 'soloagent',
      preferredCallName,
      tone: 'direct',
      dialect: 'msa',
      customInstructions: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserAgentSettings(
  uid: string,
  input: {
    agentName: string;
    preferredCallName: string;
    tone: AgentProfile['tone'];
    dialect: AgentProfile['dialect'];
    customInstructions: string;
  },
): Promise<void> {
  const sanitized = sanitizeProfileSettings(input);
  if (!sanitized.ok) {
    throw new Error(sanitized.error);
  }
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      agentName: sanitized.data.agentName,
      preferredCallName: sanitized.data.preferredCallName,
      tone: sanitized.data.tone,
      dialect: sanitized.data.dialect,
      customInstructions: sanitized.data.customInstructions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeMemories(
  uid: string,
  onData: (items: PersonalMemory[]) => void,
): Unsubscribe {
  const path = `users/${uid}/memories`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonalMemory[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          fact: String(data.fact || ''),
          category: (data.category as MemoryCategory) || 'identity',
          source: data.source === 'agent' ? 'agent' : 'manual',
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createMemory(
  uid: string,
  input: { fact: string; category: MemoryCategory; source: 'manual' | 'agent' },
): Promise<void> {
  const parsed = sanitizeMemoryInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/memories`;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      fact: parsed.data.fact,
      category: parsed.data.category,
      source: parsed.data.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  input: { fact: string; category: MemoryCategory },
): Promise<void> {
  const parsed = sanitizeMemoryInput({ ...input, source: 'manual' });
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      fact: parsed.data.fact,
      category: parsed.data.category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTasks(
  uid: string,
  onData: (items: PersonalTask[]) => void,
): Unsubscribe {
  const path = `users/${uid}/tasks`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonalTask[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          title: String(data.title || ''),
          notes: String(data.notes || ''),
          priority: (data.priority as TaskPriority) || 'medium',
          status: (data.status as TaskStatus) || 'pending',
          category: String(data.category || 'شخصي'),
          dueDate: String(data.dueDate || ''),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createTask(
  uid: string,
  input: {
    title: string;
    notes?: string;
    priority?: TaskPriority;
    status?: TaskStatus;
    category?: string;
    dueDate?: string;
  },
): Promise<void> {
  const parsed = sanitizeTaskInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/tasks`;
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      ...parsed.data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  uid: string,
  taskId: string,
  input: {
    title: string;
    notes: string;
    priority: TaskPriority;
    status: TaskStatus;
    category: string;
    dueDate: string;
  },
): Promise<void> {
  const parsed = sanitizeTaskInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ...parsed.data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskStatus(
  uid: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeNotes(
  uid: string,
  onData: (items: PersonalNote[]) => void,
): Unsubscribe {
  const path = `users/${uid}/notes`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PersonalNote[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          title: String(data.title || ''),
          content: String(data.content || ''),
          folder: (data.folder as NoteFolder) || 'personal',
          pinned: Boolean(data.pinned),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createNote(
  uid: string,
  input: { title: string; content: string; folder: NoteFolder; pinned?: boolean },
): Promise<string> {
  const parsed = sanitizeNoteInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/notes`;
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      ...parsed.data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNote(
  uid: string,
  noteId: string,
  input: { title: string; content: string; folder: NoteFolder; pinned: boolean },
): Promise<void> {
  const parsed = sanitizeNoteInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      ...parsed.data,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleNotePinned(
  uid: string,
  noteId: string,
  pinned: boolean,
): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeNote(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/notes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeConversations(
  uid: string,
  onData: (items: Conversation[]) => void,
): Unsubscribe {
  const path = `users/${uid}/conversations`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('updatedAt', 'desc'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Conversation[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          title: String(data.title || 'محادثة جديدة'),
          lastMessagePreview: String(data.lastMessagePreview || ''),
          messageCount: Number(data.messageCount || 0),
          createdAt: tsToIso(data.createdAt),
          updatedAt: tsToIso(data.updatedAt),
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function createConversation(uid: string, title: string): Promise<string> {
  const safeTitle = clampText(title || 'محادثة جديدة', BLUEPRINT_LIMITS.conversationTitleMax) || 'محادثة جديدة';
  const path = `users/${uid}/conversations`;
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: uid,
      title: safeTitle,
      lastMessagePreview: '',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeConversation(uid: string, conversationId: string): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMessages(
  uid: string,
  conversationId: string,
  onData: (items: ChatMessage[]) => void,
): Unsubscribe {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'asc'),
    limit(80),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChatMessage[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId),
          conversationId: String(data.conversationId),
          role: data.role === 'assistant' ? 'assistant' : 'user',
          content: String(data.content || ''),
          actionsSummary: String(data.actionsSummary || ''),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path),
  );
}

export async function appendChatMessage(
  uid: string,
  conversationId: string,
  input: { role: 'user' | 'assistant'; content: string; actionsSummary?: string; updateTitleIfFirst?: string },
): Promise<void> {
  const content = clampText(input.content, BLUEPRINT_LIMITS.messageContentMax);
  if (!content) return;
  const actionsSummary = clampText(input.actionsSummary || '', BLUEPRINT_LIMITS.actionsSummaryMax);
  const msgPath = `users/${uid}/conversations/${conversationId}/messages`;
  const convPath = `users/${uid}/conversations/${conversationId}`;

  try {
    await addDoc(collection(db, msgPath), {
      ownerId: uid,
      conversationId,
      role: input.role,
      content,
      actionsSummary,
      createdAt: serverTimestamp(),
    });

    const convUpdate: Record<string, unknown> = {
      lastMessagePreview: clampText(content, BLUEPRINT_LIMITS.conversationPreviewMax),
      messageCount: increment(1),
      updatedAt: serverTimestamp(),
    };
    if (input.updateTitleIfFirst) {
      convUpdate.title = clampText(input.updateTitleIfFirst, BLUEPRINT_LIMITS.conversationTitleMax);
    }

    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), convUpdate);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function applyAgentMutationsToFirestore(
  uid: string,
  mutations: AgentMutation[],
  existingTasks: PersonalTask[],
): Promise<void> {
  for (const mutation of mutations) {
    if (mutation.type === 'save_memory') {
      await createMemory(uid, {
        fact: mutation.fact,
        category: mutation.category,
        source: 'agent',
      });
    } else if (mutation.type === 'create_task') {
      await createTask(uid, {
        title: mutation.title,
        notes: mutation.notes,
        priority: mutation.priority,
        status: 'pending',
        category: mutation.category,
        dueDate: mutation.dueDate,
      });
    } else if (mutation.type === 'update_task_status') {
      const q = mutation.taskTitleQuery.toLowerCase();
      const target = existingTasks.find((t) => t.title.toLowerCase().includes(q));
      if (target) {
        await updateTaskStatus(uid, target.id, mutation.status);
      }
    } else if (mutation.type === 'create_note') {
      await createNote(uid, {
        title: mutation.title,
        content: mutation.content,
        folder: mutation.folder,
        pinned: false,
      });
    }
  }
}
