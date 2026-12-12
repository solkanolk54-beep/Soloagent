import { Lock, LogIn, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

interface AuthGateProps {
  onSignInGoogle: () => void;
  onEnterPreview: () => void;
  loading: boolean;
  error: string | null;
}

export function AuthGate({ onSignInGoogle, onEnterPreview, loading, error }: AuthGateProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-slate-200 dark:border-slate-800">
        <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          مَقام
        </span>
        <nav className="hidden sm:flex items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <span className="whitespace-nowrap shrink-0">مساحة خاصة</span>
          <span className="whitespace-nowrap shrink-0">ذاكرة شخصية</span>
          <span className="whitespace-nowrap shrink-0">إدارة المهام</span>
        </nav>
        <button
          type="button"
          onClick={onSignInGoogle}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'جاري التحقق...' : 'دخول آمن'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
            مساعدك الرقمي الشخصي · خاص بك وحدك
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
            وكيل ذكي يعرف تفضيلاتك ويدير شؤونك اليومية بسرية تامة
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            مساحة موحدة تجمع بين المحادثة الذكية، الذاكرة الشخصية طويلة المدى، تنظيم المهام والأهداف،
            والمفكرة الخاصة. كل بياناتك معزولة ومقيدة بحسابك الشخصي فقط.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول عبر Google'}</span>
            </button>

            <button
              type="button"
              onClick={onEnterPreview}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>تجربة المعاينة المحلية</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg"
            >
              {error}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              ماذا يقدّم لك وكيلك؟
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              خصوصية كاملة · تخصيص دقيق · تنفيذ تلقائي
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="py-3.5 flex items-start gap-3">
              <Lock className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  عزل تام لبياناتك
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  قواعد وصول صارمة تضمن أنك الشخص الوحيد القادر على قراءة وتعديل ذاكرتك ومهامك وملاحظاتك.
                </p>
              </div>
            </div>

            <div className="py-3.5 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  إدارة تلقائية من المحادثة
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  اطلب منه تذكيرك بمهمة أو حفظ فكرة أو تذكر تفضيل شخصي، وسينفذ ذلك فورًا في سجلك.
                </p>
              </div>
            </div>

            <div className="py-3.5 flex items-start gap-3">
              <UserCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  شخصية وأسلوب على مقاسك
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  خصّص اسم الوكيل، نبرة الحديث، اللهجة، وقواعده الدائمة بما يناسب نمط حياتك.
                </p>
              </div>
            </div>

            <div className="pt-3.5 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  مفاتيح الذكاء الاصطناعي محمية بالخادم
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  جميع طلبات التحليل والمحادثة تمر عبر خادم آمن دون مشاركة بياناتك مع أي أطراف أخرى.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between">
        <span>مَقام</span>
        <span>مساحة شخصية معزولة</span>
      </footer>
    </div>
  );
}
