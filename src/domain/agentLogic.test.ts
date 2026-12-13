import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  buildPersonalAgentSystemPrompt,
  computePersonalStats,
  filterAndSortTasks,
  formatFirebaseAuthError,
  formatMutationSummary,
  sanitizeMemoryInput,
  sanitizeNoteInput,
  sanitizeProfileSettings,
  sanitizeTaskInput,
  validateToolMutation,
} from './agentLogic';
import type { PersonalMemory, PersonalNote, PersonalTask } from './types';
import { handleAgentChatRequest, hasConfiguredGeminiKey } from '../server/agentChatHandler';

test('sanitizeMemoryInput rejects empty strings and clamps long facts', () => {
  const emptyRes = sanitizeMemoryInput({ fact: '   ' });
  assert.equal(emptyRes.ok, false);

  const longFact = 'أ'.repeat(BLUEPRINT_LIMITS.memoryFactMax + 100);
  const validRes = sanitizeMemoryInput({ fact: longFact, category: 'work', source: 'agent' });
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.data.fact.length, BLUEPRINT_LIMITS.memoryFactMax);
    assert.equal(validRes.data.category, 'work');
    assert.equal(validRes.data.source, 'agent');
  }
});

test('sanitizeTaskInput applies defaults for invalid enums and validates title', () => {
  assert.equal(sanitizeTaskInput({ title: '' }).ok, false);

  const res = sanitizeTaskInput({
    title: '  إنهاء التقرير الأسبوعي  ',
    priority: 'invalid_priority',
    status: 'invalid_status',
    category: '',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.title, 'إنهاء التقرير الأسبوعي');
    assert.equal(res.data.priority, 'medium');
    assert.equal(res.data.status, 'pending');
    assert.equal(res.data.category, 'شخصي');
  }
});

test('sanitizeNoteInput and sanitizeProfileSettings enforce blueprint boundaries', () => {
  assert.equal(sanitizeNoteInput({ title: '' }).ok, false);
  const noteRes = sanitizeNoteInput({ title: 'فكرة تطبيق', folder: 'ideas', pinned: true });
  assert.equal(noteRes.ok, true);
  if (noteRes.ok) {
    assert.equal(noteRes.data.pinned, true);
    assert.equal(noteRes.data.folder, 'ideas');
  }

  assert.equal(sanitizeProfileSettings({ agentName: '   ' }).ok, false);
  const profRes = sanitizeProfileSettings({
    agentName: 'soloagent',
    preferredCallName: 'أحمد',
    tone: 'analytical',
    dialect: 'msa',
    customInstructions: 'كن مختصرًا دائمًا',
  });
  assert.equal(profRes.ok, true);

  const defaultPrompt = buildPersonalAgentSystemPrompt({
    profile: {},
    memories: [],
    tasks: [],
    notes: [],
  });
  assert.match(defaultPrompt, /soloagent/);
});

test('buildPersonalAgentSystemPrompt weaves profile, memories, active tasks, and pinned notes', () => {
  const prompt = buildPersonalAgentSystemPrompt({
    profile: {
      agentName: 'سند',
      preferredCallName: 'خالد',
      tone: 'direct',
      dialect: 'gulf',
      customInstructions: 'اعرض النتائج في نقاط.',
    },
    memories: [{ fact: 'أستيقظ الساعة 6 صباحًا', category: 'health' }],
    tasks: [
      { title: 'مراجعة العقد', priority: 'high', status: 'pending', dueDate: '2026-12-15', category: 'عمل' },
      { title: 'مهمة منجزة', priority: 'low', status: 'done', dueDate: '', category: 'عام' },
    ],
    notes: [{ title: 'خطة الربع الأول', folder: 'work', pinned: true, content: 'توسيع قاعدة العملاء' }],
    currentIsoDate: '2026-12-12T10:00:00Z',
  });

  assert.match(prompt, /سند/);
  assert.match(prompt, /خالد/);
  assert.match(prompt, /أستيقظ الساعة 6 صباحًا/);
  assert.match(prompt, /مراجعة العقد/);
  assert.doesNotMatch(prompt, /مهمة منجزة/);
  assert.match(prompt, /\[مثبتة\] خطة الربع الأول/);
  assert.match(prompt, /اعرض النتائج في نقاط\./);
});

test('validateToolMutation validates tool calls and rejects invalid payloads', () => {
  assert.equal(validateToolMutation('save_personal_memory', { fact: '' }), null);

  const mem = validateToolMutation('save_personal_memory', {
    fact: 'أفضل القهوة المختصة صباحًا',
    category: 'identity',
  });
  assert.deepEqual(mem, {
    type: 'save_memory',
    fact: 'أفضل القهوة المختصة صباحًا',
    category: 'identity',
  });

  const task = validateToolMutation('create_personal_task', {
    title: 'حجز موعد الطبيب',
    priority: 'high',
    dueDate: '2026-12-20',
  });
  assert.equal(task?.type, 'create_task');

  const summary = formatMutationSummary(mem && task ? [mem, task] : []);
  assert.match(summary, /حفظ في الذاكرة/);
  assert.match(summary, /إضافة مهمة/);
});

test('filterAndSortTasks and computePersonalStats compute accurate counts and ordering', () => {
  const tasks: PersonalTask[] = [
    {
      id: '1',
      ownerId: 'u1',
      title: 'مهمة مكتملة',
      notes: '',
      priority: 'high',
      status: 'done',
      category: 'عمل',
      dueDate: '',
      createdAt: '2026-12-10',
      updatedAt: '2026-12-10',
    },
    {
      id: '2',
      ownerId: 'u1',
      title: 'مهمة عاجلة',
      notes: '',
      priority: 'high',
      status: 'pending',
      category: 'شخصي',
      dueDate: '',
      createdAt: '2026-12-11',
      updatedAt: '2026-12-11',
    },
    {
      id: '3',
      ownerId: 'u1',
      title: 'مهمة جارية',
      notes: '',
      priority: 'medium',
      status: 'in_progress',
      category: 'عمل',
      dueDate: '',
      createdAt: '2026-12-12',
      updatedAt: '2026-12-12',
    },
  ];

  const sorted = filterAndSortTasks(tasks, { statusFilter: 'all', priorityFilter: 'all', search: '' });
  assert.deepEqual(sorted.map((t) => t.id), ['3', '2', '1']);

  const memories: PersonalMemory[] = [
    { id: 'm1', ownerId: 'u1', fact: 'حقيقة', category: 'identity', source: 'manual', createdAt: '', updatedAt: '' },
  ];
  const notes: PersonalNote[] = [
    { id: 'n1', ownerId: 'u1', title: 'ملاحظة', content: 'نص', folder: 'personal', pinned: true, createdAt: '', updatedAt: '' },
  ];

  const stats = computePersonalStats(memories, tasks, notes);
  assert.deepEqual(stats, {
    memoriesCount: 1,
    pendingTasksCount: 1,
    inProgressTasksCount: 1,
    completedTasksCount: 1,
    notesCount: 1,
    pinnedNotesCount: 1,
  });
});

test('formatFirebaseAuthError diagnoses unauthorized-domain and mobile popup errors cleanly', () => {
  assert.equal(formatFirebaseAuthError({ code: 'auth/popup-closed-by-user' }), null);

  const domainErr = formatFirebaseAuthError(
    { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
    'soloagent-sigma.vercel.app',
    'aqueous-conduit-7ds98',
  );
  assert.ok(domainErr);
  assert.equal(domainErr.isUnauthorizedDomain, true);
  assert.equal(domainErr.hostname, 'soloagent-sigma.vercel.app');
  assert.match(domainErr.message, /soloagent-sigma\.vercel\.app/);
  assert.match(domainErr.message, /Authorized domains/);

  const popupErr = formatFirebaseAuthError({ message: 'Firebase: Error (auth/popup-blocked).' });
  assert.ok(popupErr);
  assert.equal(popupErr.isUnauthorizedDomain, false);
  assert.equal(popupErr.code, 'auth/popup-blocked');

  const unknownErr = formatFirebaseAuthError({ code: 'auth/internal-error' });
  assert.ok(unknownErr);
  assert.match(unknownErr.message, /auth\/internal-error/);
});

test('handleAgentChatRequest validates empty messages and missing API keys cleanly', async () => {
  assert.equal(hasConfiguredGeminiKey({}), false);
  assert.equal(hasConfiguredGeminiKey({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), false);
  assert.equal(hasConfiguredGeminiKey({ GEMINI_API_KEY: 'test-key-value' }), true);

  const emptyRes = await handleAgentChatRequest({ message: '   ' }, { GEMINI_API_KEY: 'test-key' });
  assert.equal(emptyRes.status, 400);

  const missingKeyRes = await handleAgentChatRequest({ message: 'مرحبًا' }, {});
  assert.equal(missingKeyRes.status, 503);
  assert.equal(missingKeyRes.body.code, 'MISSING_API_KEY');
  assert.match(String(missingKeyRes.body.error), /GEMINI_API_KEY/);
});
