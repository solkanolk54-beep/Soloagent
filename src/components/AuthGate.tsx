import { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink, Lock, LogIn, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import type { AuthErrorDetails } from '../domain/agentLogic';
import { HERO_IMAGE_PATH, MaqamLogoMark } from './BrandMark';

interface AuthGateProps {
  onSignInGoogle: () => void;
  onEnterPreview: () => void;
  loading: boolean;
  error: string | null;
  errorDetails?: AuthErrorDetails | null;
}

export function AuthGate({ onSignInGoogle, onEnterPreview, loading, error, errorDetails }: AuthGateProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);

  const handleCopyHost = async (host: string) => {
    try {
      await navigator.clipboard.writeText(host);
      setCopiedHost(true);
      setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f4] dark:bg-[#0b0d10] text-stone-900 dark:text-stone-100 flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-stone-200/80 dark:border-white/[0.08]">
        <div className="flex items-center gap-3 shrink-0">
          <MaqamLogoMark className="w-9 h-9 shrink-0" />
          <span className="text-xl font-bold tracking-tight text-stone-900 dark:text-white whitespace-nowrap shrink-0">
            مَقام
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm text-stone-600 dark:text-stone-400">
          <span className="whitespace-nowrap shrink-0">الوكيل الشخصي</span>
          <span className="whitespace-nowrap shrink-0">الذاكرة الدائمة</span>
          <span className="whitespace-nowrap shrink-0">المهام والأهداف</span>
          <span className="whitespace-nowrap shrink-0">المفكرة الخاصة</span>
        </nav>

        <button
          type="button"
          onClick={onSignInGoogle}
          disabled={loading}
          className="px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'جاري التحقق...' : 'دخول آمن'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-7">
          <div className="space-y-4">
            <p className="text-xs font-medium tracking-wide text-emerald-800 dark:text-emerald-400">
              مَقام · مساحة شخصية معزولة يديرها soloagent
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-stone-900 dark:text-white leading-[1.2]">
              مساحتك الرقمية الخاصة، بذاكرة تعرفك ووكيل يعمل لك وحدك
            </h1>
            <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed max-w-xl">
              بيئة هادئة ومنظمة تجمع بين المحادثة الذكية، الذاكرة الشخصية، إدارة المهام اليومية،
              والمفكرة الخاصة — محمية بالكامل ومقيدة بحسابك الشخصي فقط.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-700 dark:hover:bg-emerald-600 disabled:opacity-60 rounded-xl transition-all active:scale-[0.99] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول عبر Google'}</span>
            </button>

            <button
              type="button"
              onClick={onEnterPreview}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-medium text-stone-700 dark:text-stone-200 bg-white dark:bg-[#13161b] border border-stone-300/90 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/5 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <span>تجربة المعاينة المحلية</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-4 text-sm text-red-800 dark:text-red-200 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl space-y-3"
            >
              <p className="leading-relaxed">{error}</p>
              {errorDetails?.isUnauthorizedDomain && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-red-200/70 dark:border-red-800/60">
                  {errorDetails.hostname && (
                    <button
                      type="button"
                      onClick={() => void handleCopyHost(errorDetails.hostname!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#12151b] text-stone-900 dark:text-stone-100 border border-red-200 dark:border-red-800/70 rounded-lg hover:bg-stone-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                    >
                      {copiedHost ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span dir="ltr" className="font-mono">
                        {errorDetails.hostname}
                      </span>
                    </button>
                  )}
                  {errorDetails.projectId && (
                    <a
                      href={`https://console.firebase.google.com/project/${errorDetails.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-stone-900 text-white dark:bg-emerald-700 rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <span>فتح إعدادات Authorized domains</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="pt-6 border-t border-stone-200/80 dark:border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="flex items-start gap-3">
              <Lock className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0 mt-1" />
              <div>
                <h2 className="text-sm font-semibold text-stone-900 dark:text-white">عزل تام لبياناتك</h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  قواعد أمان صارمة تقصر الوصول على حسابك الشخصي الموثّق فقط.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0 mt-1" />
              <div>
                <h2 className="text-sm font-semibold text-stone-900 dark:text-white">تنفيذ مباشر من الحوار</h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  حفظ الذكريات، إضافة المهام، وتدوين الملاحظات تلقائيًا أثناء المحادثة.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <UserCheck className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0 mt-1" />
              <div>
                <h2 className="text-sm font-semibold text-stone-900 dark:text-white">شخصية على مقاسك</h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  تحكم كامل في اسم الوكيل، أسلوب الحديث، اللهجة، وقواعده الثابتة.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-emerald-800 dark:text-emerald-400 shrink-0 mt-1" />
              <div>
                <h2 className="text-sm font-semibold text-stone-900 dark:text-white">حماية من الخادم</h2>
                <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                  معالجة آمنة للذكاء الاصطناعي عبر الخادم مع إمكانية تصدير بياناتك.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex">
          <div className="relative w-full min-h-[360px] lg:h-full rounded-2xl overflow-hidden border border-stone-200/80 dark:border-white/10 bg-stone-900">
            {!heroFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="مكتب هادئ يمثل مساحة مَقام الخاصة"
                referrerPolicy="no-referrer"
                onError={() => setHeroFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-stone-900 via-stone-800 to-emerald-950 flex items-center justify-center p-8">
                <MaqamLogoMark className="w-16 h-16 opacity-80" />
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
              <p className="text-xs text-emerald-300 font-medium mb-1.5">
                soloagent · مساعدك الشخصي
              </p>
              <p className="text-lg font-semibold leading-snug">
                تركيز أعمق، ذاكرة لا تنسى تفاصيلك، وتنظيم يومي يليق بوقتك.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 border-t border-stone-200/80 dark:border-white/[0.08] text-xs text-stone-500 dark:text-stone-400 flex items-center justify-between">
        <span className="inline-flex items-center gap-2">
          <MaqamLogoMark className="w-5 h-5 shrink-0" />
          <span className="font-medium text-stone-700 dark:text-stone-300">مَقام</span>
        </span>
        <span>خصوصية كاملة · لك وحدك</span>
      </footer>
    </div>
  );
}
