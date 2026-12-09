import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Plus, 
  Trash2, 
  Edit3, 
  Upload, 
  AlertTriangle, 
  Check, 
  FileText, 
  Inbox,
  Mail,
  BarChart3,
  Gauge,
  ListChecks,
  Download, 
  RefreshCw,
  Lock,
  ExternalLink,
  Sparkles,
  ShieldCheck,
  Eye,
  EyeOff,
  LogOut,
  Search,
  Star,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Wrench
} from 'lucide-react';
import { PdfResource, Article, CourseType, ExamSession, ResourceCategory, SiteSettings } from '../types';
import { StorageService } from '../services/storage';
import { formatFileSize } from '../utils/pdfUtils';
import { subjectsList, examYearsList } from '../data/mockData';
import { bundledQuizQuestions, type QuizQuestion } from '../data/quizQuestions';
import { AdminSeoAuditTab } from './AdminSeoAuditTab';
import { supabase } from '../utils/supabase';
import DeleteArticleButton from './DeleteArticleButton';
import { deleteSelectedArticles } from '../actions/article-actions';
import { updateAppSettings } from '../actions/settings-actions';
import { RichTextEditor } from './RichTextEditor';
import { stripHtmlTags, fixMixedTipTapContent } from '../utils/richText';
import type { Session } from '@supabase/supabase-js';

interface AdminPanelProps {
  resources: PdfResource[];
  articles: Article[];
  settings: SiteSettings;
  onRefreshData: () => void;
  onClose: () => void;
  lang: 'bn' | 'en';
  onHideAdmin?: () => void;
  onAuthChange?: (isAuth: boolean) => void;
  onPreviewResource?: (res: PdfResource) => void;
}

/**
 * Live gold/silver price readout for the settings tab (8 Dec 2026).
 * Fetches /api/gold-price.js (BAJUS mirror, spot fallback) and shows the
 * date + 22K rates the public calculator is currently using. Read-only:
 * the form below stays the admin fallback store (app_settings) and is
 * used by the calculator only when the live endpoint is unreachable.
 */
const LiveGoldPriceReadout: React.FC = () => {
  const [state, setState] = useState<
    | { status: 'loading' }
    | { status: 'ok'; priceDate: string; sourceBn: string; gold22k: number; silver22k: number; silverTrad: number | null }
    | { status: 'unavailable' }
  >({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    fetch('/api/gold-price', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d || !d.ok) { if (!cancelled) setState({ status: 'unavailable' }); return; }
        setState({
          status: 'ok',
          priceDate: d.priceDate || '',
          sourceBn: d.sourceBn || d.source || '',
          gold22k: d.gold?.k22?.perGram,
          silver22k: d.silver?.k22?.perGram,
          silverTrad: d.silver?.traditional?.perGram ?? null,
        });
      })
      .catch(() => { if (!cancelled) setState({ status: 'unavailable' }); })
      .finally(() => clearTimeout(timer));
    return () => { cancelled = true; controller.abort(); clearTimeout(timer); };
  }, []);

  const bn = (n: number | undefined | null) => {
    if (n === undefined || n === null) return '—';
    try { return new Intl.NumberFormat('bn-BD').format(Math.round(n)); } catch { return String(Math.round(n)); }
  };

  return (
    <div className="p-4 bg-white border border-stone-200 rounded-2xl">
      <p className="text-xs font-bold text-stone-900 mb-1">লাইভ দর (এখন ক্যালকুলেটরে যা চলছে)</p>
      {state.status === 'loading' && (
        <p className="text-[11px] text-stone-500">লাইভ দর আনা হচ্ছে…</p>
      )}
      {state.status === 'unavailable' && (
        <p className="text-[11px] text-amber-800 leading-relaxed">
          লাইভ দর পাওয়া যাচ্ছে না — ক্যালকুলেটরে নিচের অ্যাডমিন-নির্ধারিত দর (ফলব্যাক) চলছে।
        </p>
      )}
      {state.status === 'ok' && (
        <div className="text-[11px] text-stone-700 leading-relaxed space-y-0.5">
          <p>দরের তারিখ: <strong>{state.priceDate || '—'}</strong></p>
          <p>উৎস: <strong>{state.sourceBn}</strong></p>
          <p>
            ২২ ক্যারেট স্বর্ণ: <strong>৳ {bn(state.gold22k)}</strong>/গ্রাম
            {' · '}২২ ক্যারেট রৌপ্য: <strong>৳ {bn(state.silver22k)}</strong>/গ্রাম
            {state.silverTrad !== null && (
              <> {' · '}সনাতন রৌপ্য: <strong>৳ {bn(state.silverTrad)}</strong>/গ্রাম</>
            )}
          </p>
          <p className="text-stone-500">
            এই দর স্বয়ংক্রিয়; নিচের ফর্মের দর শুধু ফলব্যাক হিসেবে কাজ করে (লাইভ দর না পেলে)।
          </p>
        </div>
      )}
    </div>
  );
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  resources,
  articles,
  settings,
  onRefreshData,
  onClose,
  lang,
  onHideAdmin,
  onAuthChange,
  onPreviewResource
}) => {
  // Supabase Auth Session State
  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Monitor Supabase Auth state
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (mounted) {
        setSession(currentSession);
        setIsCheckingSession(false);
        onAuthChange?.(Boolean(currentSession));
      }
    }).catch(() => {
      if (mounted) {
        setIsCheckingSession(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      if (mounted) {
        setSession(currentSession);
        onAuthChange?.(Boolean(currentSession));
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [onAuthChange]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErrorMsg(null);
    setIsLoggingIn(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailInput.trim(),
        password: passwordInput
      });

      // Clear password from state immediately (do not store password anywhere)
      setPasswordInput('');

      if (error) {
        let msg = 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে পুনরায় চেষ্টা করুন।';
        const raw = error.message.toLowerCase();
        if (raw.includes('invalid login credentials') || raw.includes('invalid credentials')) {
          msg = 'ভুল ইমেইল বা পাসওয়ার্ড! সঠিক তথ্য প্রদান করুন।';
        } else if (raw.includes('email not confirmed')) {
          msg = 'আপনার ইমেইলটি এখনও নিশ্চিত (confirm) করা হয়নি।';
        } else {
          msg = `লগইন ত্রুটি: ${error.message}`;
        }
        setAuthErrorMsg(msg);
        return;
      }

      if (data.session) {
        setSession(data.session);
        onAuthChange?.(true);
      }
    } catch (err: any) {
      setPasswordInput('');
      setAuthErrorMsg(`লগইন করতে সমস্যা হয়েছে: ${err?.message || 'নেটওয়ার্ক ত্রুটি'}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    onAuthChange?.(false);
  };



  const [activeTab, setActiveTab] = useState<'resources' | 'new-resource' | 'seo-audit' | 'articles' | 'new-article' | 'quiz' | 'submissions' | 'messages' | 'stats' | 'indexing' | 'queue' | 'settings' | 'backup'>('resources');

  // Search & Filter state for Admin resources archive
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourceFilterCourse, setResourceFilterCourse] = useState('ALL');
  const [resourceFilterStatus, setResourceFilterStatus] = useState<'ALL' | 'published' | 'draft'>('ALL');
  const [resourceFilterYear, setResourceFilterYear] = useState('ALL');

  // Search & Filter state for Admin articles archive
  const [articleSearch, setArticleSearch] = useState('');
  const [articleFilterStatus, setArticleFilterStatus] = useState<'ALL' | 'published' | 'draft'>('ALL');

  // Batch Article selection state
  const [selectedArticleIds, setSelectedArticleIds] = useState<string[]>([]);
  const [isBatchDeleting, setIsBatchDeleting] = useState<boolean>(false);
  const [fixingArticleId, setFixingArticleId] = useState<string | null>(null);
  // In-app confirm for the auto-fix button (replaces native window.confirm(),
  // which automated browsers auto-dismiss, so the button never ran there).
  const [autoFixTarget, setAutoFixTarget] = useState<Article | null>(null);

  // File upload state & feedback
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadFileName, setUploadFileName] = useState<string>('');

  // Resource Form State
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resTitle, setResTitle] = useState('');
  const [resTitleBn, setResTitleBn] = useState('');
  const [resSubject, setResSubject] = useState(subjectsList[1]);
  const [resSubjectBn, setResSubjectBn] = useState('ইসলামিক অর্থনীতি ও ব্যাংকিং নীতিমালা');
  const [resCourse, setResCourse] = useState<CourseType>('DIB-1');
  const [resExamYear, setResExamYear] = useState('2024');
  const [resExamSession, setResExamSession] = useState<ExamSession>('May');
  const [resLanguage, setResLanguage] = useState<'bn' | 'en' | 'bilingual'>('bilingual');
  const [resDescription, setResDescription] = useState('');
  const [resDescriptionBn, setResDescriptionBn] = useState('');
  const [resCategory, setResCategory] = useState<ResourceCategory>('Solved-Answer');
  const [resTags, setResTags] = useState('DIB Part 1, IBB, Solved Questions');
  const [resFileUrl, setResFileUrl] = useState('');
  const [resDriveUrl, setResDriveUrl] = useState('');
  const [resFileSize, setResFileSize] = useState('3.5 MB');
  const [resPageCount, setResPageCount] = useState<number>(30);
  const [resKeyTopics, setResKeyTopics] = useState('Mudaraba Capital Loss, Musharaka Home Finance');
  const [resStatus, setResStatus] = useState<'published' | 'draft'>('published');
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);

  // Toast Notification State & Dispatcher
  const [toast, setToast] = useState<{ id: number; message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ id: Date.now(), message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // Article Form State
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [artTitle, setArtTitle] = useState('');
  const [artTitleBn, setArtTitleBn] = useState('');
  const [artAuthor, setArtAuthor] = useState('Admin');
  const [artAuthorDesignation, setArtAuthorDesignation] = useState('');
  const [artCategory, setArtCategory] = useState('Diploma in Islamic Banking (Part 1)');
  const [artCategoryBn, setArtCategoryBn] = useState('ডিআইবি পার্ট-১ ও মূলনীতি');
  const [artSummary, setArtSummary] = useState('');
  const [artSummaryBn, setArtSummaryBn] = useState('');
  const [artContentEn, setArtContentEn] = useState('');
  const [artContentBn, setArtContentBn] = useState('');
  const [artTags, setArtTags] = useState('Islamic Banking, Bangladesh Economy, DIB');
  const [artKeywords, setArtKeywords] = useState('মুদারাবা সংজ্ঞা, রব্বুল মাল, DIB Part 1, ইসলামিক ব্যাংকিং');
  const [artSlug, setArtSlug] = useState('');
  const [artCoverImage, setArtCoverImage] = useState('/images/banner_bangladesh_banking_1793322325377.webp');
  const [artStatus, setArtStatus] = useState<'published' | 'draft'>('published');
  const [artFeatured, setArtFeatured] = useState<boolean>(false);
  const [artPdfUrl, setArtPdfUrl] = useState<string>('');
  // True only when the owner deliberately detached the PDF with the form's
  // "remove PDF" button. A merely-empty PDF field must NOT clear the live
  // link on save (see saveArticleToSupabase).
  const [artPdfRemoved, setArtPdfRemoved] = useState<boolean>(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState<boolean>(false);
  const [artPdfUploadProgress, setArtPdfUploadProgress] = useState<number | null>(null);
  const [isUploadingCover, setIsUploadingCover] = useState<boolean>(false);
  const [coverUploadProgress, setCoverUploadProgress] = useState<number | null>(null);

  const artImageInputRef = useRef<HTMLInputElement>(null);
  const artPdfInputRef = useRef<HTMLInputElement>(null);

  // Daily Quiz State — bundled 30 + admin-added questions from Supabase.
  // quizTablesReady: null = not checked yet, false = migration not run.
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(bundledQuizQuestions);
  const [quizTablesReady, setQuizTablesReady] = useState<boolean | null>(null);
  const [quizTopic, setQuizTopic] = useState('ইসলামের মৌলিক বিষয়');
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['', '', '', '']);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizExplanation, setQuizExplanation] = useState('');
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);

  const loadQuizQuestions = async () => {
    const { questions: dbQuestions, tablesReady } = await StorageService.getQuizQuestions();
    setQuizTablesReady(tablesReady);
    setQuizQuestions([...bundledQuizQuestions, ...dbQuestions]);
  };

  useEffect(() => {
    if (activeTab === 'quiz' && session) {
      loadQuizQuestions();
    }
  }, [activeTab, session]);

  // Guest article submissions — rows from `article_submissions` (see
  // supabase/migrations/20261119_article_submissions.sql). SELECT / UPDATE /
  // DELETE are allowed only for the authenticated admin, so these queries
  // run through the signed-in `supabase` client — never the anon key.
  type ArticleSubmission = {
    id: number;
    name: string;
    email: string;
    title: string;
    category: string | null;
    whatsapp: string | null;
    profession: string | null;
    content: string;
    status: 'pending' | 'approved' | 'published' | 'rejected';
    created_at: string;
  };

  const SUBMISSION_STATUSES: Array<ArticleSubmission['status']> = ['pending', 'approved', 'published', 'rejected'];

  const [submissions, setSubmissions] = useState<ArticleSubmission[]>([]);
  const [submissionsLoaded, setSubmissionsLoaded] = useState(false);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [expandedSubmissionId, setExpandedSubmissionId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingSubmissionId, setDeletingSubmissionId] = useState<number | null>(null);
  const [updatingSubmissionId, setUpdatingSubmissionId] = useState<number | null>(null);

  const loadSubmissions = async () => {
    setSubmissionsLoading(true);
    setSubmissionsError(null);
    const { data, error } = await supabase
      .from('article_submissions')
      .select('id, name, email, title, category, whatsapp, profession, content, status, created_at')
      .order('created_at', { ascending: false });
    setSubmissionsLoading(false);
    if (error) {
      setSubmissionsError(
        lang === 'bn'
          ? 'জমা লেখা আনা যায়নি। টেবিলটি তৈরি আছে কি না যাচাই করুন (supabase/migrations/20261119_article_submissions.sql), তারপর আবার চেষ্টা করুন।'
          : 'Could not load submissions. Check that the table exists, then try again.'
      );
      return;
    }
    setSubmissions((data ?? []) as ArticleSubmission[]);
    setSubmissionsLoaded(true);
  };

  // Load once on sign-in (so the tab count is fresh) and refresh whenever
  // the tab is opened, in case a reader submitted while the panel was open.
  useEffect(() => {
    if (session) {
      loadSubmissions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (activeTab === 'submissions' && session) {
      loadSubmissions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, session]);

  const handleSubmissionStatusChange = async (id: number, nextStatus: ArticleSubmission['status']) => {
    setUpdatingSubmissionId(id);
    const { error } = await supabase
      .from('article_submissions')
      .update({ status: nextStatus })
      .eq('id', id);
    setUpdatingSubmissionId(null);
    if (error) {
      showToast(lang === 'bn' ? 'অবস্থা বদলানো যায়নি।' : 'Could not update the status.', 'error');
      return;
    }
    setSubmissions((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    showToast(lang === 'bn' ? 'অবস্থা বদলানো হয়েছে।' : 'Status updated.');
  };

  const handleDeleteSubmission = async (id: number) => {
    setDeletingSubmissionId(id);
    const { error } = await supabase.from('article_submissions').delete().eq('id', id);
    setDeletingSubmissionId(null);
    setConfirmDeleteId(null);
    if (error) {
      showToast(lang === 'bn' ? 'লেখাটি মোছা যায়নি।' : 'Could not delete the submission.', 'error');
      return;
    }
    setSubmissions((prev) => prev.filter((s) => s.id !== id));
    if (expandedSubmissionId === id) setExpandedSubmissionId(null);
    showToast(lang === 'bn' ? 'লেখাটি মোছা হয়েছে।' : 'Submission deleted.');
  };

  const formatSubmissionDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return iso;
    }
  };

  // Writer's WhatsApp number -> wa.me chat link (Bangladesh numbers:
  // 01XXXXXXXXX becomes 8801XXXXXXXXX). Returns null when there is no
  // usable number, so old rows without one simply show nothing.
  const submissionWhatsappLink = (whatsapp: string | null): string | null => {
    if (!whatsapp) return null;
    const digits = whatsapp.replace(/\D/g, '');
    if (!digits) return null;
    const intl = digits.startsWith('880') ? digits : digits.startsWith('0') ? `880${digits.slice(1)}` : digits;
    return `https://wa.me/${intl}`;
  };

  const submissionCategoryLabel = (category: string | null) => {
    switch (category) {
      case 'DIB Part 1': return 'ডিআইবি পার্ট ১';
      case 'DIB Part 2': return 'ডিআইবি পার্ট ২';
      case 'JAIBB/DAIBB': return 'JAIBB / DAIBB';
      case 'Islamic Economics': return 'ইসলামী অর্থনীতি';
      case 'Islamic Topics': return 'ইসলামিক বিষয়';
      case 'Other': return 'অন্যান্য';
      default: return 'উল্লেখ করা হয়নি';
    }
  };

  const submissionStatusLabel = (status: ArticleSubmission['status']) => {
    switch (status) {
      case 'pending': return 'অপেক্ষমাণ';
      case 'approved': return 'অনুমোদিত';
      case 'published': return 'প্রকাশিত';
      case 'rejected': return 'বাতিল';
    }
  };

  const submissionStatusBadgeClass = (status: ArticleSubmission['status']) => {
    switch (status) {
      case 'pending': return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'approved': return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'published': return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'rejected': return 'bg-red-50 text-red-800 border-red-200';
    }
  };

  // ---- Tab 1: বার্তা (contact_messages inbox) ----
  // contact_messages টেবিলে এখনো is_read / is_replied কলাম নেই (SQL ফাইল
  // ~/workspace/site-improvement/admin-additions-1-4.sql না চালানো পর্যন্ত)।
  // তাই select('*') দিয়ে আনা হয় এবং কলামগুলো নাম ধরে চাওয়া হয় না —
  // নাম ধরে চাইলে টেবিল না থাকা অবস্থায় কোয়েরিই ভেঙে যেত। মান না থাকলে
  // false ধরা হয়; UPDATE ব্যর্থ হলে টোস্টে SQL চালাতে বলা হয়।
  type ContactMessage = {
    id: number;
    name: string;
    email: string;
    subject: string | null;
    message: string;
    created_at: string;
    is_read: boolean;
    is_replied: boolean;
  };

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [expandedMessageId, setExpandedMessageId] = useState<number | null>(null);
  const [confirmDeleteMessageId, setConfirmDeleteMessageId] = useState<number | null>(null);
  const [deletingMessageId, setDeletingMessageId] = useState<number | null>(null);
  const [updatingMessageId, setUpdatingMessageId] = useState<number | null>(null);

  const loadMessages = async () => {
    setMessagesLoading(true);
    setMessagesError(null);
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });
    setMessagesLoading(false);
    if (error) {
      setMessagesError(
        lang === 'bn'
          ? 'বার্তা আনা যায়নি। টেবিলটি তৈরি আছে কি না যাচাই করুন (supabase/migrations/20261118_contact_messages.sql), তারপর আবার চেষ্টা করুন।'
          : 'Could not load messages. Check that the table exists, then try again.'
      );
      return;
    }
    setMessages(((data ?? []) as any[]).map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      subject: row.subject ?? null,
      message: row.message,
      created_at: row.created_at,
      is_read: row.is_read ?? false,
      is_replied: row.is_replied ?? false,
    })));
    setMessagesLoaded(true);
  };

  // Load once on sign-in (so the tab count is fresh) and refresh whenever
  // the tab is opened.
  useEffect(() => {
    if (session) {
      loadMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (activeTab === 'messages' && session) {
      loadMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, session]);

  const handleMessageFlagChange = async (id: number, field: 'is_read' | 'is_replied', value: boolean) => {
    setUpdatingMessageId(id);
    const { error } = await supabase
      .from('contact_messages')
      .update({ [field]: value })
      .eq('id', id);
    setUpdatingMessageId(null);
    if (error) {
      showToast(lang === 'bn' ? 'অবস্থা বদলাতে SQL চালাতে হবে (admin-additions-1-4.sql)' : 'Run the SQL file first to change the status (admin-additions-1-4.sql).', 'error');
      return;
    }
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
    showToast(lang === 'bn' ? 'অবস্থা বদলানো হয়েছে।' : 'Status updated.');
  };

  const handleDeleteMessage = async (id: number) => {
    setDeletingMessageId(id);
    const { error } = await supabase.from('contact_messages').delete().eq('id', id);
    setDeletingMessageId(null);
    setConfirmDeleteMessageId(null);
    if (error) {
      showToast(lang === 'bn' ? 'বার্তাটি মোছা যায়নি।' : 'Could not delete the message.', 'error');
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
    if (expandedMessageId === id) setExpandedMessageId(null);
    showToast(lang === 'bn' ? 'বার্তাটি মোছা হয়েছে।' : 'Message deleted.');
  };

  // ---- Tab 2: পরিসংখ্যান (real data only — no invented numbers) ----
  type PopularPage = { slug: string; title: string; views: number };
  type DailyVisitRow = { day: string; visits: number };

  const [statsLoaded, setStatsLoaded] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [totalVisitors, setTotalVisitors] = useState<number | null>(null);
  const [popularPages, setPopularPages] = useState<PopularPage[]>([]);
  const [dailyVisits, setDailyVisits] = useState<DailyVisitRow[] | null>(null);

  const loadStats = async () => {
    setStatsLoading(true);
    setStatsError(null);
    const [visitCount, viewCounts] = await Promise.all([
      StorageService.getSiteVisitCount(),
      StorageService.getArticleViewCounts(articles.map((a) => a.slug)),
    ]);
    // Daily trend: needs the site_visits_daily RPC (SQL file). Until it
    // exists this stays null and the tab shows an honest note instead.
    let trend: DailyVisitRow[] | null = null;
    try {
      const { data, error } = await supabase.rpc('site_visits_daily', { days: 7 });
      if (!error && Array.isArray(data)) {
        trend = (data as { day: string; visits: number | string }[]).map((row) => ({
          day: row.day,
          visits: Number(row.visits) || 0,
        }));
      }
    } catch {
      trend = null;
    }
    setStatsLoading(false);
    if (visitCount === null && viewCounts === null) {
      setStatsError(
        lang === 'bn'
          ? 'পরিসংখ্যান আনা যায়নি। ভিজিটর টেবিলগুলো তৈরি আছে কি না যাচাই করুন (supabase/migrations/20261118_visitor_analytics.sql), তারপর আবার চেষ্টা করুন।'
          : 'Could not load statistics. Check that the visitor tables exist, then try again.'
      );
      return;
    }
    setTotalVisitors(visitCount);
    if (viewCounts) {
      const ranked = Object.entries(viewCounts)
        .map(([slug, views]) => ({
          slug,
          title: articles.find((a) => a.slug === slug)?.titleBn || slug,
          views,
        }))
        .sort((a, b) => b.views - a.views)
        .slice(0, 10);
      setPopularPages(ranked);
    } else {
      setPopularPages([]);
    }
    setDailyVisits(trend);
    setStatsLoaded(true);
  };

  useEffect(() => {
    if (activeTab === 'stats' && session) {
      loadStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, session]);

  const formatStatsDay = (isoDate: string) => {
    try {
      return new Date(`${isoDate}T00:00:00+06:00`).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
    } catch {
      return isoDate;
    }
  };

  // ---- Tab 3: ইনডেক্সিং (latest GSC snapshot row) ----
  type GscSnapshot = {
    id: number;
    checked_at: string;
    indexed_count: number | null;
    not_indexed_count: number | null;
    not_indexed_breakdown: Record<string, number> | null;
    last_request_url: string | null;
    last_request_status: string | null;
    last_request_at: string | null;
    quota_state: string | null;
    priority_status: Record<string, string> | null;
    notes: string | null;
  };

  const [gscSnapshot, setGscSnapshot] = useState<GscSnapshot | null>(null);
  const [gscLoaded, setGscLoaded] = useState(false);
  const [gscLoading, setGscLoading] = useState(false);
  const [gscError, setGscError] = useState<string | null>(null);

  const loadIndexing = async () => {
    setGscLoading(true);
    setGscError(null);
    const { data, error } = await supabase
      .from('gsc_indexing_snapshots')
      .select('*')
      .order('checked_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setGscLoading(false);
    if (error) {
      setGscSnapshot(null);
      setGscError(
        lang === 'bn'
          ? 'এখনো তথ্য আসেনি — দৈনিক ১৫:০০ চেকের ফল এখানে আসবে (SQL: admin-additions-1-4.sql)'
          : 'No data yet — the daily 15:00 check result will appear here (SQL: admin-additions-1-4.sql).'
      );
      return;
    }
    setGscSnapshot((data ?? null) as GscSnapshot | null);
    setGscLoaded(true);
  };

  useEffect(() => {
    if (activeTab === 'indexing' && session) {
      loadIndexing();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, session]);

  const formatSnapshotDateTime = (iso: string | null) => {
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch {
      return iso;
    }
  };

  // Priority pages from the daily 15:00 GSC cron
  // (~/workspace/goals/goal-4/crons/daily/gsc-daily-indexing-check__daily@15:00:00.md).
  // The two 106 URLs are the year-wise book and the model-answers page from
  // the live sitemap. Status comes from the snapshot's priority_status when
  // present, otherwise "অবস্থা জানা নেই".
  const GSC_PRIORITY_PAGES: Array<{ label: string; url: string }> = [
    { label: '১০১ টপিক-ভিত্তিক গাইড', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/dib-part-1-101-topic-wise-guide' },
    { label: 'যাকাতের নিসাব', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/zakat-nisab' },
    { label: 'মুদারাবা সংজ্ঞা', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/mudaraba-definition' },
    { label: 'রিবা বনাম মুনাফা', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/riba-vs-profit-fundamental-distinctions' },
    { label: 'DIB পরীক্ষার রোডম্যাপ', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/strategic-roadmap-to-ace-dib-examination' },
    { label: 'বাংলাদেশের ইসলামি ব্যাংকিং', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/dynamics-and-challenges-of-islamic-banking-bangladesh' },
    { label: '১০৬ সালভিত্তিক বই (২০২৩–২০২৫)', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/dib-part-1-106-model-answers-2023-2025' },
    { label: '১০৬ মডেল উত্তর', url: 'https://islamibankingdiploma-4f7m.vercel.app/diploma/dib-part-1-code-106-model-answers' },
  ];

  // ---- Tab 4: আর্টিকেল সারি (daily article queue — read-only list) ----
  type QueueRow = {
    position: number;
    topic: string;
    slug: string;
    status: 'DONE' | 'NEXT' | 'QUEUED' | 'DEFERRED';
    status_note: string | null;
    published_at: string | null;
    live_url: string | null;
  };

  const [queueRows, setQueueRows] = useState<QueueRow[]>([]);
  const [queueLoaded, setQueueLoaded] = useState(false);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);

  const loadQueue = async () => {
    setQueueLoading(true);
    setQueueError(null);
    const { data, error } = await supabase
      .from('daily_article_queue')
      .select('*')
      .order('position', { ascending: true });
    setQueueLoading(false);
    if (error) {
      setQueueRows([]);
      setQueueError(
        lang === 'bn'
          ? 'আর্টিকেল সারি এখনো তৈরি হয়নি — SQL চালান (admin-additions-1-4.sql)।'
          : 'The article queue is not set up yet — run the SQL file (admin-additions-1-4.sql).'
      );
      return;
    }
    setQueueRows((data ?? []) as QueueRow[]);
    setQueueLoaded(true);
  };

  useEffect(() => {
    if (activeTab === 'queue' && session) {
      loadQueue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, session]);

  const queueStatusLabel = (status: QueueRow['status']) => {
    switch (status) {
      case 'DONE': return 'প্রকাশিত';
      case 'NEXT': return 'পরবর্তী';
      case 'QUEUED': return 'সারিতে আছে';
      case 'DEFERRED': return 'পরে';
    }
  };

  const queueStatusBadgeClass = (status: QueueRow['status']) => {
    switch (status) {
      case 'DONE': return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'NEXT': return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'QUEUED': return 'bg-sky-50 text-sky-800 border-sky-200';
      case 'DEFERRED': return 'bg-stone-100 text-stone-600 border-stone-200';
    }
  };

  const resetQuizForm = () => {
    setQuizTopic('ইসলামের মৌলিক বিষয়');
    setQuizQuestion('');
    setQuizOptions(['', '', '', '']);
    setQuizCorrect(0);
    setQuizExplanation('');
  };

  const handleSaveQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizQuestion.trim() || quizOptions.some((o) => !o.trim())) {
      showToast('প্রশ্ন ও চারটি অপশনই লিখতে হবে।', 'error');
      return;
    }
    setIsSavingQuiz(true);
    try {
      const res = await StorageService.saveQuizQuestion({
        topic: quizTopic.trim() || 'সাধারণ',
        question: quizQuestion.trim(),
        options: quizOptions.map((o) => o.trim()),
        correctIndex: quizCorrect,
        explanation: quizExplanation.trim()
      });
      if (res.success) {
        showToast('কুইজ প্রশ্ন যোগ হয়েছে!', 'success');
        resetQuizForm();
        await loadQuizQuestions();
      } else {
        showToast(res.message || 'প্রশ্ন সেভ করতে সমস্যা হয়েছে', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'প্রশ্ন সেভ করতে সমস্যা হয়েছে', 'error');
    } finally {
      setIsSavingQuiz(false);
    }
  };

  // Settings & Zakat Configuration State
  const [nisabAmountInput, setNisabAmountInput] = useState<number | string>(settings.nisab_amount_bdt || 173250);
  const [lastUpdatedDateInput, setLastUpdatedDateInput] = useState<string>(settings.last_updated_date || '০৪/১১/২০২৬');
  const [goldRateInput, setGoldRateInput] = useState<number | string>(settings.gold_rate_22k_per_gram || 11500);
  const [silverRateInput, setSilverRateInput] = useState<number | string>(settings.silver_rate_per_gram || 282.85);
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // Load current app settings from database on session
  useEffect(() => {
    if (session) {
      StorageService.getAppSettings().then((appSettings) => {
        if (appSettings) {
          if (appSettings.nisab_amount_bdt) setNisabAmountInput(appSettings.nisab_amount_bdt);
          if (appSettings.last_updated_date) setLastUpdatedDateInput(appSettings.last_updated_date);
          if (appSettings.gold_rate_22k_per_gram) setGoldRateInput(appSettings.gold_rate_22k_per_gram);
          if (appSettings.silver_rate_per_gram) setSilverRateInput(appSettings.silver_rate_per_gram);
        }
      }).catch((err) => {
        console.warn('Error fetching app settings in AdminPanel:', err);
      });
    }
  }, [session]);

  const handleSaveAppSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const payload = {
        nisab_amount_bdt: Number(nisabAmountInput) || 173250,
        last_updated_date: String(lastUpdatedDateInput).trim() || '০৪/১১/২০২৬',
        gold_rate_22k_per_gram: Number(goldRateInput) || 11500,
        silver_rate_per_gram: Number(silverRateInput) || 282.85,
      };

      // Task 4: Server Action to update database and revalidatePath('/zakat-calculator')
      const res = await updateAppSettings(payload);
      if (res.success) {
        await onRefreshData();
        showToast('যাকাত নিসাব ও বাজারদর সেটিংস সফলভাবে সংরক্ষিত হয়েছে!', 'success');
      } else {
        // Fallback to client service
        const fallbackRes = await StorageService.saveAppSettings({ id: 'default', ...payload });
        if (fallbackRes.success) {
          await onRefreshData();
          showToast('সেটিংস সফলভাবে সংরক্ষিত হয়েছে!', 'success');
        } else {
          showToast(fallbackRes.message || res.error || 'সেটিংস সেভ করতে সমস্যা হয়েছে', 'error');
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'সেটিংস আপডেট ব্যর্থ হয়েছে', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Upload Cover Image directly to Supabase Storage 'covers' bucket
  const handleArtCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      const msg = lang === 'bn' ? 'অনুগ্রহ করে শুধুমাত্র ছবি ফাইল (JPG, PNG, WebP) নির্বাচন করুন।' : 'Please choose an image file.';
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const msg = lang === 'bn' ? `ছবির সাইজ (${(file.size / (1024 * 1024)).toFixed(1)} MB) ৫ MB সীমার চেয়ে বেশি। অনুগ্রহ করে ৫ MB-র ছোট ছবি দিন।` : 'Image exceeds 5 MB limit.';
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }
    
    setIsUploadingCover(true);
    setCoverUploadProgress(30);
    setFormErrorMessage(null);
    try {
      setCoverUploadProgress(65);
      const res = await StorageService.uploadCoverToStorage(file);
      if (res.success && res.url) {
        setCoverUploadProgress(100);
        setArtCoverImage(res.url);
        const successMsg = lang === 'bn' ? 'Supabase Storage "covers" বাকেটে কভার ছবি সফলভাবে আপলোড হয়েছে!' : 'Cover image uploaded to Supabase Storage!';
        setFormSuccessMessage(successMsg);
        showToast(successMsg, 'success');
      } else {
        const errMsg = res.error || 'কভার আপলোড ব্যর্থ হয়েছে';
        setFormErrorMessage(errMsg);
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'কভার আপলোড ব্যর্থ হয়েছে';
      setFormErrorMessage(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setIsUploadingCover(false);
      setTimeout(() => setCoverUploadProgress(null), 1200);
    }
  };

  // Upload Article PDF directly to Supabase Storage 'pdfs' bucket
  const handleArtPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      const msg = lang === 'bn' ? 'অনুগ্রহ করে শুধুমাত্র পিডিএফ ফাইল (.pdf) আপলোড করুন।' : 'Please upload a PDF file.';
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      const msg = lang === 'bn' ? `পিডিএফ সাইজ (${(file.size / (1024 * 1024)).toFixed(1)} MB) ৩০ MB সীমার চেয়ে বেশি।` : 'PDF exceeds 30 MB limit.';
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }

    setIsUploadingPdf(true);
    setArtPdfUploadProgress(30);
    setFormErrorMessage(null);
    try {
      setArtPdfUploadProgress(70);
      const res = await StorageService.uploadPdfToStorage(file, 'articles');
      if (res.success && res.url) {
        setArtPdfUploadProgress(100);
        setArtPdfUrl(res.url);
        setArtPdfRemoved(false);
        const successMsg = lang === 'bn' ? 'Supabase Storage "pdfs" বাকেটে PDF সফলভাবে আপলোড হয়েছে!' : 'PDF uploaded to Supabase Storage!';
        setFormSuccessMessage(successMsg);
        showToast(successMsg, 'success');
      } else {
        const errMsg = res.error || 'PDF আপলোড করতে সমস্যা হয়েছে';
        setFormErrorMessage(errMsg);
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'PDF আপলোড ব্যর্থ হয়েছে';
      setFormErrorMessage(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setIsUploadingPdf(false);
      setTimeout(() => setArtPdfUploadProgress(null), 1200);
    }
  };

  // Backup state
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  // Handle File Upload directly to Supabase Storage 'pdfs' bucket with validation & progress
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      const msg = lang === 'bn' 
        ? 'অনুগ্রহ করে শুধুমাত্র বৈধ পিডিএফ (.pdf) ফাইল আপলোড করুন।' 
        : 'Please upload a valid PDF (.pdf) file only.';
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      const msg = lang === 'bn'
        ? `পিডিএফ সাইজ (${formatFileSize(file.size)}) ৩০ MB সীমার চেয়ে বেশি।`
        : `PDF file size exceeds 30 MB limit.`;
      setFormErrorMessage(msg);
      showToast(msg, 'error');
      return;
    }

    setFormErrorMessage(null);
    setUploadFileName(file.name);
    setResFileSize(formatFileSize(file.size));
    setUploadProgress(25);

    try {
      setUploadProgress(65);
      const res = await StorageService.uploadPdfToStorage(file, 'resources');
      if (res.success && res.url) {
        setUploadProgress(100);
        setResFileUrl(res.url);
        const msg = lang === 'bn' ? 'Supabase Storage "pdfs" বাকেটে PDF সফলভাবে আপলোড হয়েছে!' : 'Uploaded to Supabase Storage "pdfs" bucket!';
        setFormSuccessMessage(msg);
        showToast(msg, 'success');
      } else {
        const errMsg = res.error || 'পিডিএফ আপলোড করতে সমস্যা হয়েছে';
        setFormErrorMessage(errMsg);
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'ফাইল আপলোড ব্যর্থ হয়েছে';
      setFormErrorMessage(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setTimeout(() => setUploadProgress(null), 1200);
    }
  };

  const handleEditResource = (res: PdfResource) => {
    setEditingResourceId(res.id);
    setResTitle(res.title);
    setResTitleBn(res.titleBn);
    setResSubject(res.subject);
    setResSubjectBn(res.subjectBn);
    setResCourse(res.course);
    setResExamYear(res.examYear);
    setResExamSession(res.examSession);
    setResLanguage(res.language);
    setResDescription(res.description);
    setResDescriptionBn(res.descriptionBn);
    setResCategory(res.category);
    setResTags(res.tags.join(', '));
    setResFileUrl(res.pdfFileUrl || '');
    setResDriveUrl(res.googleDriveUrl || '');
    setResFileSize(res.fileSize || '3.0 MB');
    setResPageCount(res.pageCount || 20);
    setResKeyTopics((res.keyTopics || []).join(', '));
    setResStatus(res.status || (res.isDraft ? 'draft' : 'published'));
    setUploadFileName(res.pdfFileUrl ? `${res.title.substring(0, 25)}.pdf` : '');
    setActiveTab('new-resource');
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrorMessage(null);

    const existing = editingResourceId ? resources.find(r => r.id === editingResourceId) : null;
    // Keep the loaded resource's file link when the field is empty (e.g. the
    // form was opened from a stale list); a save must not drop the live PDF.
    const effectiveFileUrl = resFileUrl || existing?.pdfFileUrl || '';

    // Validation: Require at least one valid source (direct file or Google Drive URL)
    if (!effectiveFileUrl && !resDriveUrl) {
      setFormErrorMessage(
        lang === 'bn' 
          ? 'অনুগ্রহ করে সরাসরি একটি পিডিএফ ফাইল আপলোড করুন অথবা একটি গুগল ড্রাইভ লিংক প্রদান করুন।'
          : 'Please provide at least one valid download source: either an uploaded PDF file or a Google Drive URL.'
      );
      return;
    }

    const topicsArray = resKeyTopics.split(',').map(s => s.trim()).filter(Boolean);
    const tagsArray = resTags.split(',').map(s => s.trim()).filter(Boolean);

    const resourcePayload: PdfResource = {
      id: editingResourceId || `resource-${Date.now()}`,
      title: resTitle,
      titleBn: resTitleBn || resTitle,
      subject: resSubject,
      subjectBn: resSubjectBn || resSubject,
      course: resCourse,
      examYear: resExamYear,
      examSession: resExamSession,
      language: resLanguage,
      description: resDescription,
      descriptionBn: resDescriptionBn || resDescription,
      category: resCategory,
      categoryBn: resCategory === 'Solved-Answer' ? 'সমাধানকৃত প্রশ্নপত্র' : 'প্রশ্নপত্র ও সহায়িকা',
      tags: tagsArray,
      pdfFileUrl: effectiveFileUrl,
      googleDriveUrl: resDriveUrl || undefined,
      fileSize: resFileSize,
      pageCount: resPageCount,
      previewSupported: true,
      keyTopics: topicsArray,
      status: resStatus,
      isDraft: resStatus === 'draft',
      publicationDate: existing?.publicationDate || new Date().toISOString().split('T')[0],
      downloadsCount: existing?.downloadsCount || 0,
      viewsCount: existing?.viewsCount || 0
    };

    const isEdit = Boolean(editingResourceId);
    const result = await StorageService.saveResourceToSupabase(resourcePayload);

    if (!result.success) {
      setFormErrorMessage(result.message);
      showToast(result.message || 'রিসোর্স সেভ করা ব্যর্থ হয়েছে', 'error');
      return;
    }

    await onRefreshData();
    const successMsg = isEdit 
      ? 'পিডিএফ রিসোর্স সফলভাবে আপডেট করা হয়েছে!' 
      : 'নতুন পিডিএফ রিসোর্স সফলভাবে যুক্ত হয়েছে!';
    setFormSuccessMessage(successMsg);
    showToast(successMsg, 'success');
    setTimeout(() => {
      setFormSuccessMessage(null);
      resetResourceForm();
      setActiveTab('resources');
    }, 1200);
  };

  const resetResourceForm = () => {
    setEditingResourceId(null);
    setResTitle('');
    setResTitleBn('');
    setResDescription('');
    setResDescriptionBn('');
    setResFileUrl('');
    setResDriveUrl('');
    setResTags('');
    setResKeyTopics('');
    setResStatus('published');
    setResPageCount(30);
    setUploadProgress(null);
    setUploadFileName('');
  };

  const handleDeleteResource = async (id: string, title?: string) => {
    const confirmMsg = lang === 'bn' 
      ? `আপনি কি নিশ্চিতভাবে "${title || 'এই রিসোর্সটি'}" মুছে ফেলতে চান? এটি Supabase থেকে স্থায়ীভাবে ডিলিট হবে।` 
      : `Are you sure you want to delete "${title || 'this resource'}" permanently?`;
    if (confirm(confirmMsg)) {
      const result = await StorageService.deleteResourceFromSupabase(id);
      if (!result.success) {
        showToast(result.message || 'রিসোর্স মুছতে ব্যর্থ হয়েছে', 'error');
        return;
      }
      await onRefreshData();
      showToast('পিডিএফ রিসোর্স সফলভাবে মুছে ফেলা হয়েছে!', 'success');
    }
  };

  const handleToggleResourceStatus = async (res: PdfResource) => {
    const newStatus: 'published' | 'draft' = (res.status === 'draft' || res.isDraft) ? 'published' : 'draft';
    const updatedRes: PdfResource = {
      ...res,
      status: newStatus,
      isDraft: newStatus === 'draft'
    };
    const result = await StorageService.saveResourceToSupabase(updatedRes);
    if (!result.success) {
      showToast(result.message || 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে', 'error');
      return;
    }
    await onRefreshData();
    showToast(newStatus === 'published' ? 'রিসোর্স লাইভ করা হয়েছে!' : 'রিসোর্স ড্রাফট করা হয়েছে', 'success');
  };

  // Article Actions
  // The admin article list is LIGHT (no body text), so an article
  // opened for editing may not carry its content yet. Fetch the full
  // article first in that case — otherwise the editor would open with
  // an empty body and saving would overwrite the real content with
  // just the summary.
  const handleEditArticle = async (art: Article) => {
    let full = art;
    if (!art.contentMarkdownBn && !art.contentMarkdownEn) {
      const fetched = await StorageService.getArticleBySlug(art.slug);
      if (fetched) full = fetched;
    }
    populateArticleForm(full);
  };

  const populateArticleForm = (art: Article) => {
    setEditingArticleId(art.id);
    setArtTitle(art.title || '');
    setArtTitleBn(art.titleBn || art.title || '');
    setArtSlug(art.slug || '');
    setArtAuthor(art.author || 'Admin');
    setArtAuthorDesignation(art.authorDesignation || '');
    setArtCategory(art.category || 'Diploma in Islamic Banking (Part 1)');
    setArtCategoryBn(art.categoryBn || 'ডিআইবি পার্ট-১ ও মূলনীতি');
    setArtSummary(art.summary || '');
    setArtSummaryBn(art.summaryBn || '');
    setArtContentEn(art.contentMarkdownEn || '');
    setArtContentBn(art.contentMarkdownBn || '');
    setArtTags((art.tags || []).join(', '));
    setArtKeywords((art.keywords || art.tags || []).join(', '));
    setArtCoverImage(art.coverImage || '/images/banner_bangladesh_banking_1793322325377.webp');
    setArtFeatured(art.featured === true);
    setArtPdfUrl(art.pdfUrl || art.pdf_url || '');
    setArtPdfRemoved(false);
    setArtStatus(art.status || (art.isDraft ? 'draft' : 'published'));
    setFormErrorMessage(null);
    setFormSuccessMessage(null);
    setActiveTab('new-article');
    showToast('আর্টিকেল এডিট ফর্মে লোড হয়েছে', 'info');
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSuccessMessage(null);
    setFormErrorMessage(null);

    if (!artTitle || !stripHtmlTags(artContentBn)) {
      const err = lang === 'bn' ? 'অনুগ্রহ করে আর্টিকেল শিরোনাম ও মূল বক্তব্য বাংলায় পূরণ করুন।' : 'Please fill out article title and content.';
      setFormErrorMessage(err);
      showToast(err, 'error');
      return;
    }

    const tagsArray = artTags.split(',').map(s => s.trim()).filter(Boolean);
    const keywordsArray = artKeywords.split(',').map(s => s.trim()).filter(Boolean);
    const cleanSlug = (artSlug || artTitle.toLowerCase())
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'article-note';

    const isEdit = Boolean(editingArticleId);
    const existing = editingArticleId ? articles.find(a => a.id === editingArticleId) : null;
    const articlePayload: Article = {
      id: editingArticleId || `art-${Date.now()}`,
      title: artTitle,
      titleBn: artTitleBn || artTitle,
      slug: cleanSlug,
      author: artAuthor,
      authorDesignation: artAuthorDesignation,
      readTime: '6 min read',
      category: artCategory,
      categoryBn: artCategoryBn,
      summary: artSummary,
      summaryBn: artSummaryBn,
      contentMarkdownEn: artContentEn || artSummary,
      contentMarkdownBn: artContentBn || artSummaryBn,
      tags: tagsArray,
      keywords: keywordsArray,
      coverImage: artCoverImage,
      featured: artFeatured,
      // Keep the loaded article's PDF when the field is empty; only an
      // explicit "remove PDF" tap (artPdfRemoved) may clear it.
      pdfUrl: artPdfUrl || (artPdfRemoved ? null : (existing?.pdfUrl || existing?.pdf_url || null)),
      pdf_url: artPdfUrl || (artPdfRemoved ? null : (existing?.pdfUrl || existing?.pdf_url || null)),
      status: artStatus,
      isDraft: artStatus === 'draft',
      publishedDate: existing?.publishedDate || new Date().toISOString().split('T')[0],
      publishedAt: existing?.publishedAt || existing?.publishedDate || new Date().toISOString().split('T')[0]
    };

    const result = await StorageService.saveArticleToSupabase(articlePayload, { allowPdfClear: artPdfRemoved });

    if (!result.success) {
      setFormErrorMessage(result.message);
      showToast(result.message || 'আর্টিকেল সেভ করা সম্ভব হয়নি', 'error');
      return;
    }

    await onRefreshData();
    const successMsg = isEdit 
      ? 'আর্টিকেল সফলভাবে আপডেট করা হয়েছে!' 
      : 'নতুন আর্টিকেল সফলভাবে তৈরি হয়েছে!';
    setFormSuccessMessage(successMsg);
    showToast(successMsg, 'success');
    setTimeout(() => {
      setFormSuccessMessage(null);
      resetArticleForm();
      setActiveTab('articles');
    }, 1200);
  };

  const handleToggleArticleHighlight = async (art: Article) => {
    const nextHighlightState = !art.featured;
    const result = await StorageService.toggleArticleHighlight(art);
    if (!result.success) {
      showToast(result.message || 'হাইলাইট স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে', 'error');
      return;
    }
    await onRefreshData();
    const msg = nextHighlightState
      ? 'আর্টিকেলটি সফলভাবে হাইলাইট করা হয়েছে! ⭐'
      : 'আর্টিকেলের হাইলাইট বাতিল করা হয়েছে';
    showToast(msg, 'success');
  };

  const handleToggleArticleStatus = async (art: Article) => {
    const newStatus: 'published' | 'draft' = (art.status === 'draft' || art.isDraft) ? 'published' : 'draft';
    const updatedArt: Article = {
      ...art,
      status: newStatus,
      isDraft: newStatus === 'draft'
    };
    const result = await StorageService.saveArticleToSupabase(updatedArt);
    if (!result.success) {
      showToast(result.message || 'স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে', 'error');
      return;
    }
    await onRefreshData();
    showToast(newStatus === 'published' ? 'আর্টিকেল প্রকাশিত করা হয়েছে!' : 'আর্টিকেল ড্রাফট করা হয়েছে', 'success');
  };

  // One-click format fix for an article saved from the admin form as plain
  // text ("## " headings showing literally, flat lists, no cover, no
  // menuCategory) — the same fixes that used to need a SQL run in the
  // Supabase Dashboard. The articles table in this panel is the LIGHT
  // query (metadata only, no body text), so the full article is fetched
  // first; saving an empty body would wipe the article. Only changes
  // what is actually missing; the wording is never touched.
  // The admin form always pre-fills this banner as the cover, so a
  // form-created article never has an "empty" cover — the auto-fix treats
  // the default banner as missing and replaces it with the thumbnail.
  const DEFAULT_COVER_IMAGE = '/images/banner_bangladesh_banking_1793322325377.webp';

  const handleAutoFixArticle = async (art: Article) => {
    if (!art.slug) return;
    // Confirmation is handled by the in-app modal (autoFixTarget), not by
    // native confirm() — see the wrench button onClick and the modal below.
    setFixingArticleId(art.id);
    try {
      const full = await StorageService.getArticleBySlug(art.slug);
      if (!full) {
        showToast('আর্টিকেলটি খুঁজে পাওয়া যায়নি।', 'error');
        return;
      }
      const fixed: string[] = [];
      let next: Article = { ...full };
      // (1) Content: the form's WYSIWYG leaves mixed output — <p> wrappers
      // around literal ## headings, pipe tables and &gt; quotes, with real
      // <a> links inside. fixMixedTipTapContent converts that (and plain
      // Markdown) into clean HTML; section headings become <h3> (house
      // style). It returns the input unchanged when nothing needs fixing.
      const raw = full.contentMarkdownBn || '';
      if (raw) {
        const html = fixMixedTipTapContent(raw);
        if (html && html !== raw) {
          next = { ...next, contentMarkdownBn: html };
          fixed.push('লেখার ফরম্যাট');
        }
      }
      // (2) Cover: conventional thumbnail path, when the cover is missing
      // or still the form's default banner, and the file exists.
      if ((!full.coverImage || full.coverImage === DEFAULT_COVER_IMAGE) && art.slug) {
        const coverPath = `/images/thumbs/${art.slug}.svg`;
        try {
          const res = await fetch(coverPath, { method: 'HEAD' });
          if (res.ok) {
            next = { ...next, coverImage: coverPath };
            fixed.push('কভার ছবি');
          }
        } catch {
          // Thumbnail check failed — leave the cover alone.
        }
      }
      // (3) menuCategory from the display category, only when missing.
      if (!full.menuCategory) {
        const menuByCategory: Record<string, Article['menuCategory']> = {
          'Diploma in Islamic Banking (Part 1)': 'dib-part-1',
          'Diploma in Islamic Banking (Part 2)': 'dib-part-2',
          'Islamic Economics & Banking': 'islamic-economics',
          'Islamic Essays & Research': 'islamic-essays',
          'Islamic Topics': 'islamic-essays',
          'NTRCA': 'ntrca',
        };
        const mapped = menuByCategory[full.category || ''];
        if (mapped) {
          next = { ...next, menuCategory: mapped };
          fixed.push('ক্যাটাগরি');
        }
      }
      if (fixed.length === 0) {
        showToast('এই আর্টিকেলের ফরম্যাট ইতিমধ্যে ঠিক আছে।', 'success');
        return;
      }
      const result = await StorageService.saveArticleToSupabase(next);
      if (!result.success) {
        showToast(result.message || 'ফরম্যাট ঠিক করা যায়নি।', 'error');
        return;
      }
      await onRefreshData();
      showToast(`ঠিক হয়েছে: ${fixed.join(', ')}।`, 'success');
    } finally {
      setFixingArticleId(null);
    }
  };

  const handleDeleteSelectedArticles = async () => {
    if (selectedArticleIds.length === 0) return;

    const count = selectedArticleIds.length;
    const confirmMsg = lang === 'bn'
      ? `আপনি কি নিশ্চিতভাবে নির্বাচিত ${count}টি আর্টিকেল এবং সেগুলোর সাথে সংযুক্ত সকল PDF ফাইল মুছে ফেলতে চান? এটি স্থায়ীভাবে ডিলিট হবে।`
      : `Are you sure you want to delete ${count} selected articles and their associated PDFs permanently?`;

    if (!confirm(confirmMsg)) return;

    setIsBatchDeleting(true);
    try {
      const selectedItems = articles
        .filter((a) => selectedArticleIds.includes(a.id))
        .map((a) => ({ id: a.id, pdfUrl: a.pdfUrl || a.pdf_url || undefined }));

      const actionRes = await deleteSelectedArticles(selectedItems);

      if (actionRes.success) {
        setSelectedArticleIds([]);
        await onRefreshData();
        const msg = lang === 'bn'
          ? `সফলভাবে ${actionRes.count}টি আর্টিকেল এবং PDF ফাইল মুছে ফেলা হয়েছে!`
          : `Successfully deleted ${actionRes.count} articles and associated PDFs!`;
        showToast(msg, 'success');
      } else {
        // Fallback to client StorageService
        const fallbackRes = await StorageService.deleteSelectedArticlesFromSupabase(selectedItems);
        if (fallbackRes.success) {
          setSelectedArticleIds([]);
          await onRefreshData();
          const msg = lang === 'bn'
            ? `সফলভাবে ${fallbackRes.count}টি আর্টিকেল মুছে ফেলা হয়েছে!`
            : `Successfully deleted ${fallbackRes.count} articles!`;
          showToast(msg, 'success');
        } else {
          showToast(fallbackRes.message || actionRes.error || 'আর্টিকেল ডিলিট করতে সমস্যা হয়েছে', 'error');
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'ব্যাচ ডিলিট ব্যর্থ হয়েছে', 'error');
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const resetArticleForm = () => {
    setEditingArticleId(null);
    setArtTitle('');
    setArtTitleBn('');
    setArtAuthor('Admin');
    setArtAuthorDesignation('');
    setArtCategory('Diploma in Islamic Banking (Part 1)');
    setArtCategoryBn('ডিআইবি পার্ট-১ ও মূলনীতি');
    setArtSummary('');
    setArtSummaryBn('');
    setArtContentEn('');
    setArtContentBn('');
    setArtTags('Islamic Banking, Bangladesh Economy, DIB');
    setArtKeywords('মুদারাবা সংজ্ঞা, রব্বুল মাল, DIB Part 1, ইসলামিক ব্যাংকিং');
    setArtSlug('');
    setArtCoverImage('/images/banner_bangladesh_banking_1793322325377.webp');
    setArtFeatured(false);
    setArtPdfUrl('');
    setArtPdfRemoved(false);
    setArtStatus('published');
    setFormErrorMessage(null);
    setFormSuccessMessage(null);
  };

  // Filtered resources for Admin view
  const adminFilteredResources = resources.filter(res => {
    if (resourceSearch.trim()) {
      const q = resourceSearch.toLowerCase();
      const matchTitle = res.title.toLowerCase().includes(q) || res.titleBn.toLowerCase().includes(q);
      const matchSubject = res.subject.toLowerCase().includes(q) || res.subjectBn.toLowerCase().includes(q);
      const matchYear = res.examYear.includes(q);
      const matchTags = res.tags.some(t => t.toLowerCase().includes(q));
      if (!matchTitle && !matchSubject && !matchYear && !matchTags) return false;
    }
    if (resourceFilterCourse !== 'ALL' && res.course !== resourceFilterCourse) {
      return false;
    }
    if (resourceFilterYear !== 'ALL' && res.examYear !== resourceFilterYear) {
      return false;
    }
    if (resourceFilterStatus !== 'ALL') {
      const isDraft = res.status === 'draft' || res.isDraft;
      if (resourceFilterStatus === 'draft' && !isDraft) return false;
      if (resourceFilterStatus === 'published' && isDraft) return false;
    }
    return true;
  });

  // Filtered articles for Admin view
  const adminFilteredArticles = articles.filter(art => {
    if (articleSearch.trim()) {
      const q = articleSearch.toLowerCase();
      const matchTitle = art.title.toLowerCase().includes(q) || art.titleBn.toLowerCase().includes(q);
      const matchAuthor = art.author.toLowerCase().includes(q);
      const matchCat = art.category.toLowerCase().includes(q) || art.categoryBn.toLowerCase().includes(q);
      if (!matchTitle && !matchAuthor && !matchCat) return false;
    }
    if (articleFilterStatus !== 'ALL') {
      const isDraft = art.status === 'draft' || art.isDraft;
      if (articleFilterStatus === 'draft' && !isDraft) return false;
      if (articleFilterStatus === 'published' && isDraft) return false;
    }
    return true;
  });

  // Article open in the edit form (if any) and the PDF already attached to it.
  // Used to show the owner what is attached before saving, even when the
  // form's PDF field itself is empty.
  const editingArticleForForm = editingArticleId ? articles.find(a => a.id === editingArticleId) : null;
  const existingFormPdfUrl = editingArticleForForm?.pdfUrl || editingArticleForForm?.pdf_url || '';

  // Import Backup JSON
  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const success = StorageService.importDatabaseBackup(reader.result);
        if (success) {
          onRefreshData();
          setBackupStatus('Database restored successfully from JSON!');
        } else {
          setBackupStatus('Failed to parse or restore JSON backup.');
        }
      }
    };
    reader.readAsText(file);
  };

  if (isCheckingSession) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
        <div className="bg-white rounded-2xl max-w-md w-full p-8 flex flex-col items-center justify-center shadow-2xl border border-stone-200 text-center animate-in fade-in duration-200 font-bengali">
          <div className="w-10 h-10 border-4 border-emerald-800 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-sm font-semibold text-stone-700">অ্যাডমিন সেশন যাচাই করা হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-bengali">
        <div 
          className="bg-white rounded-2xl max-w-md w-full p-6 sm:p-8 flex flex-col shadow-2xl border border-stone-200 text-center relative animate-in fade-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
            title="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-800 shadow-xs">
            <ShieldCheck className="w-8 h-8" />
          </div>

          <h2 className="text-xl font-bold text-stone-900 mb-1">
            অ্যাডমিন লগইন
          </h2>
          <p className="text-xs text-stone-500 mb-6 leading-relaxed">
            সাইট পরিচালনা ও ডেটা নিয়ন্ত্রণের জন্য আপনার অনুমোদিত ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।
          </p>

          <form onSubmit={handleLoginSubmit} className="space-y-4 text-left" autoComplete="off">
            {authErrorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{authErrorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                ইমেইল
              </label>
              <input
                type="email"
                required
                autoFocus
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (authErrorMsg) setAuthErrorMsg(null);
                }}
                placeholder="admin@example.com"
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 font-sans"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (authErrorMsg) setAuthErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700 pr-10 font-sans"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold rounded-xl transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              <Lock className="w-4 h-4 text-emerald-300" />
              <span>{isLoggingIn ? 'যাচাই করা হচ্ছে...' : 'লগইন'}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-stone-100 text-[11px] text-stone-500 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>সুরক্ষিত অ্যাডমিনিস্ট্রেটর পোর্টাল</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      {/* Floating Toast Notification */}
      {toast && (
        <div className="fixed top-5 right-5 z-[100] max-w-md animate-in fade-in slide-in-from-top-3 duration-300">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-sm font-medium ${
              toast.type === 'success'
                ? 'bg-emerald-950 text-white border-emerald-600 shadow-emerald-950/50'
                : toast.type === 'error'
                ? 'bg-red-950 text-white border-red-600 shadow-red-950/50'
                : 'bg-stone-900 text-white border-stone-700 shadow-stone-950/50'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />}
            {toast.type === 'info' && <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />}
            <span className="flex-1 font-bengali text-xs leading-relaxed">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="p-2 text-white/70 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              title="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div 
        className="bg-white rounded-2xl max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 bg-stone-900 text-stone-100 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800">
          <div className="flex min-w-0 flex-1 basis-full sm:basis-0 items-center gap-3">
            <div className="p-2 bg-emerald-950 text-emerald-400 rounded-lg shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-emerald-400 font-semibold tracking-wide uppercase">
                {lang === 'bn' ? 'অ্যাডমিনিস্ট্রেটর পোর্টাল' : 'Administrator Control Hub'}
              </div>
              <h2 className="text-base sm:text-lg font-bold leading-snug text-white">
                {lang === 'bn' ? 'রিসোর্স ম্যানেজমেন্ট ও কনটেন্ট পাবলিশিং' : 'Publishing & Content Management System'}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {session?.user?.email && (
              <div className="flex min-w-0 max-w-[160px] items-center gap-1.5 px-2.5 py-1 bg-stone-800 rounded-lg text-xs text-emerald-400 font-mono border border-stone-700/60 sm:max-w-none" title="সক্রিয় অ্যাডমিন অ্যাকাউন্ট">
                <span className="w-2 h-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
                <span className="min-w-0 truncate" title={session.user.email}>{session.user.email}</span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 bg-stone-800 hover:bg-red-900/60 text-stone-200 hover:text-red-200 rounded-lg transition-colors text-xs font-semibold cursor-pointer border border-stone-700/60"
              title="সেশন থেকে লগআউট করুন"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">লগআউট</span>
            </button>
            <button
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center p-2 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-lg transition-colors cursor-pointer"
              title="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation — shrink-0: this row is a scroll container (overflow-x-auto),
            so its automatic minimum size is 0 and the flex column would crush it to a
            sliver when the tab body is tall (bug seen 8 Dec 2026: only the bottom halves
            of the tab buttons were visible on mobile). */}
        <div className="shrink-0 flex items-center gap-1 px-3 sm:px-6 pt-3 bg-stone-100 border-b border-stone-200 overflow-x-auto text-xs [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setActiveTab('resources')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'resources' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {lang === 'bn' ? `পিডিএফ তালিকা (${resources.length})` : `PDF Archive (${resources.length})`}
          </button>
          <button
            onClick={() => { resetResourceForm(); setActiveTab('new-resource'); }}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'new-resource' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {editingResourceId 
              ? (lang === 'bn' ? 'রিসোর্স সম্পাদনা' : 'Edit Resource') 
              : (lang === 'bn' ? '+ নতুন পিডিএফ যোগ' : '+ Add New PDF')}
          </button>
          <button
            onClick={() => setActiveTab('seo-audit')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'seo-audit' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? 'গুগল এসইও অডিট ও অপ্টিমাইজার' : 'SEO Audit & Optimizer'}</span>
          </button>
          <button
            onClick={() => setActiveTab('articles')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'articles' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {lang === 'bn' ? `আর্টিকেলসমূহ (${articles.length})` : `Articles (${articles.length})`}
          </button>
          <button
            onClick={() => { resetArticleForm(); setActiveTab('new-article'); }}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'new-article' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {editingArticleId
              ? (lang === 'bn' ? 'আর্টিকেল সম্পাদনা' : 'Edit Article')
              : (lang === 'bn' ? '+ নতুন আর্টিকেল লিখুন' : '+ Write Article')}
          </button>
          <button
            onClick={() => setActiveTab('submissions')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'submissions' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? `জমা লেখা${submissionsLoaded ? ` (${submissions.length})` : ''}` : `Submissions${submissionsLoaded ? ` (${submissions.length})` : ''}`}</span>
          </button>
          <button
            onClick={() => setActiveTab('messages')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'messages' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? `বার্তা${messagesLoaded ? ` (${messages.length})` : ''}` : `Messages${messagesLoaded ? ` (${messages.length})` : ''}`}</span>
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'stats' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? 'পরিসংখ্যান' : 'Statistics'}</span>
          </button>
          <button
            onClick={() => setActiveTab('indexing')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'indexing' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? 'ইনডেক্সিং' : 'Indexing'}</span>
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'queue' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === 'bn' ? 'আর্টিকেল সারি' : 'Article Queue'}</span>
          </button>
          <button
            onClick={() => setActiveTab('quiz')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'quiz' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {lang === 'bn' ? `কুইজ প্রশ্ন (${quizQuestions.length})` : `Quiz Questions (${quizQuestions.length})`}
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
              activeTab === 'settings' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-700" />
            <span>{lang === 'bn' ? 'সেটিংস ও যাকাত নিসাব' : 'Settings & Zakat'}</span>
          </button>
          <button
            onClick={() => setActiveTab('backup')}
            className={`min-h-[44px] whitespace-nowrap shrink-0 px-4 py-2 font-semibold rounded-t-lg transition-colors ${
              activeTab === 'backup' ? 'bg-white text-emerald-900 border-t-2 border-emerald-800' : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {lang === 'bn' ? 'ব্যাকআপ ও রিস্টোর' : 'Backup & Restore'}
          </button>
        </div>

        {/* Live stats row — counts from state already loaded; tap a card to switch tabs */}
        <div className="shrink-0 grid grid-cols-2 gap-2 border-b border-stone-200 bg-stone-100 px-3 sm:px-6 py-3 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('resources')}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border bg-white px-2 py-2 shadow-xs transition-colors ${activeTab === 'resources' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 hover:border-emerald-700/40'}`}
          >
            <span className="text-lg font-bold leading-none text-emerald-900">{resources.length}</span>
            <span className="text-[11px] font-semibold text-stone-600">{lang === 'bn' ? 'পিডিএফ' : 'PDFs'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('articles')}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border bg-white px-2 py-2 shadow-xs transition-colors ${activeTab === 'articles' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 hover:border-emerald-700/40'}`}
          >
            <span className="text-lg font-bold leading-none text-emerald-900">{articles.length}</span>
            <span className="text-[11px] font-semibold text-stone-600">{lang === 'bn' ? 'আর্টিকেল' : 'Articles'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border bg-white px-2 py-2 shadow-xs transition-colors ${activeTab === 'submissions' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 hover:border-emerald-700/40'}`}
          >
            <span className="text-lg font-bold leading-none text-emerald-900">{submissionsLoaded ? submissions.filter((s) => s.status === 'pending').length : '…'}</span>
            <span className="text-[11px] font-semibold text-stone-600">{lang === 'bn' ? 'অপেক্ষমাণ জমা' : 'Pending'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className={`flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-xl border bg-white px-2 py-2 shadow-xs transition-colors ${activeTab === 'quiz' ? 'border-emerald-700 bg-emerald-50' : 'border-stone-200 hover:border-emerald-700/40'}`}
          >
            <span className="text-lg font-bold leading-none text-emerald-900">{quizQuestions.length}</span>
            <span className="text-[11px] font-semibold text-stone-600">{lang === 'bn' ? 'কুইজ প্রশ্ন' : 'Quiz Qs'}</span>
          </button>
        </div>

        {/* Tab Body — flex-1 min-h-0: this scroll area takes the remaining panel height
            and absorbs all flex shrink, so header/tab bar/stats never get crushed. */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">


          {/* TAB 1: ALL RESOURCES LIST & BROKEN LINK CHECK */}
          {activeTab === 'resources' && (
            <div className="space-y-4">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'সকল সংরক্ষিত ডিআইবি ও ইসলামিক রিসোর্স' : 'Managed Resources Archive'}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {lang === 'bn'
                      ? 'যেকোনো রিসোর্স সম্পাদনা করতে বা লিংক প্রতিস্থাপন করতে এডিট বোতাম ব্যবহার করুন।'
                      : 'Edit metadata, replace broken download URLs, or remove outdated past papers.'}
                  </p>
                </div>
                <button
                  onClick={() => { resetResourceForm(); setActiveTab('new-resource'); }}
                  className="w-full sm:w-auto justify-center min-h-[44px] px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন যুক্ত করুন' : 'Add New'}</span>
                </button>
              </div>

              {/* Admin Search & Filter Toolbar */}
              <div className="bg-stone-50 border border-stone-200 p-3 rounded-xl flex flex-wrap items-center gap-2 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={resourceSearch}
                    onChange={(e) => setResourceSearch(e.target.value)}
                    placeholder={lang === 'bn' ? 'পিডিএফ শিরোনাম, বিষয় বা সাল দিয়ে খুঁজুন...' : 'Search by title, subject or year...'}
                    className="w-full pl-8 pr-3 py-2.5 min-h-[44px] bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                  {resourceSearch && (
                    <button
                      onClick={() => setResourceSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center sm:flex-wrap">
                  <select
                    value={resourceFilterCourse}
                    onChange={(e) => setResourceFilterCourse(e.target.value)}
                    className="w-full sm:w-auto min-h-[44px] px-2.5 py-2.5 bg-white border border-stone-200 rounded-lg text-stone-700 text-xs"
                  >
                    <option value="ALL">{lang === 'bn' ? 'সকল কোর্স (All)' : 'All Courses'}</option>
                    <option value="DIB-1">DIB Part-1</option>
                    <option value="DIB-2">DIB Part-2</option>
                    <option value="DIB-General">DIB General</option>
                    <option value="Islamic-Banking">Islamic Banking</option>
                  </select>

                  <select
                    value={resourceFilterStatus}
                    onChange={(e) => setResourceFilterStatus(e.target.value as 'ALL' | 'published' | 'draft')}
                    className="w-full sm:w-auto min-h-[44px] px-2.5 py-2.5 bg-white border border-stone-200 rounded-lg text-stone-700 text-xs"
                  >
                    <option value="ALL">{lang === 'bn' ? 'সকল স্ট্যাটাস' : 'All Status'}</option>
                    <option value="published">{lang === 'bn' ? 'প্রকাশিত (Published)' : 'Published'}</option>
                    <option value="draft">{lang === 'bn' ? 'ড্রাফট (Draft)' : 'Draft'}</option>
                  </select>

                  <select
                    value={resourceFilterYear}
                    onChange={(e) => setResourceFilterYear(e.target.value)}
                    className="w-full sm:w-auto min-h-[44px] px-2.5 py-2.5 bg-white border border-stone-200 rounded-lg text-stone-700 text-xs"
                  >
                    <option value="ALL">{lang === 'bn' ? 'সকল সাল' : 'All Years'}</option>
                    {examYearsList.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>

                  {(resourceSearch || resourceFilterCourse !== 'ALL' || resourceFilterStatus !== 'ALL' || resourceFilterYear !== 'ALL') && (
                    <button
                      onClick={() => {
                        setResourceSearch('');
                        setResourceFilterCourse('ALL');
                        setResourceFilterStatus('ALL');
                        setResourceFilterYear('ALL');
                      }}
                      className="px-2.5 py-1.5 text-stone-500 hover:text-stone-900 underline text-xs cursor-pointer"
                    >
                      {lang === 'bn' ? 'রিসেট' : 'Reset'}
                    </button>
                  )}
                </div>
              </div>

              {/* Table */}
              {/* Mobile card list (below md) — same data & handlers as the table below */}
              <div className="space-y-3 md:hidden">
                {adminFilteredResources.length > 0 ? (
                  adminFilteredResources.map((res) => {
                    const hasDirect = Boolean(res.pdfFileUrl);
                    const hasDrive = Boolean(res.googleDriveUrl);
                    const isBroken = !hasDirect && !hasDrive;
                    const isDraft = res.status === 'draft' || res.isDraft;
                    return (
                      <article key={res.id} className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                        <h4 className="text-sm font-bold leading-snug text-stone-900">{res.titleBn || res.title}</h4>
                        {res.titleBn && res.title && res.title !== res.titleBn && (
                          <p className="mt-0.5 text-[11px] text-stone-400">{res.title}</p>
                        )}
                        <p className="mt-1.5 text-xs text-stone-600">
                          <span className="font-semibold text-emerald-800">{res.course}</span> · {res.examYear}{res.fileSize ? ` · ${res.fileSize}` : ''}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleResourceStatus(res)}
                            className={`inline-flex min-h-[36px] items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                              isDraft
                                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            }`}
                            title={lang === 'bn' ? 'ক্লিক করে স্ট্যাটাস পরিবর্তন করুন' : 'Click to toggle status'}
                          >
                            {isDraft ? (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                {lang === 'bn' ? 'ড্রাফট' : 'Draft'}
                              </>
                            ) : (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                {lang === 'bn' ? 'প্রকাশিত' : 'Published'}
                              </>
                            )}
                          </button>
                          {isBroken ? (
                            <span className="inline-flex items-center gap-1 text-red-600 font-bold bg-red-50 px-2 py-1 rounded text-[11px]">
                              <AlertTriangle className="w-3 h-3" /> Broken / Missing
                            </span>
                          ) : (
                            <>
                              {hasDirect && <span className="text-[11px] font-semibold text-emerald-700">✓ Uploaded PDF</span>}
                              {hasDrive && <span className="text-[11px] font-semibold text-blue-700">✓ Google Drive URL</span>}
                            </>
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-1 border-t border-stone-100 pt-3">
                          {onPreviewResource && (
                            <button
                              onClick={() => onPreviewResource(res)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition-colors"
                              title={lang === 'bn' ? 'পিডিএফ প্রিভিউ দেখুন' : 'Preview PDF'}
                              aria-label={lang === 'bn' ? 'পিডিএফ প্রিভিউ দেখুন' : 'Preview PDF'}
                            >
                              <Eye className="w-5 h-5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleEditResource(res)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition-colors"
                            title={lang === 'bn' ? 'রিসোর্স সম্পাদনা করুন' : 'Edit Resource'}
                            aria-label={lang === 'bn' ? 'রিসোর্স সম্পাদনা করুন' : 'Edit Resource'}
                          >
                            <Edit3 className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => handleDeleteResource(res.id, res.titleBn || res.title)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                            title={lang === 'bn' ? 'রিসোর্স মুছুন' : 'Delete Resource'}
                            aria-label={lang === 'bn' ? 'রিসোর্স মুছুন' : 'Delete Resource'}
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="rounded-xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
                    {lang === 'bn' ? 'কোনো রিসোর্স খুঁজে পাওয়া যায়নি।' : 'No resources match your search or filters.'}
                  </p>
                )}
              </div>
              <div className="hidden border border-stone-200 rounded-xl overflow-hidden bg-white shadow-xs md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-stone-50 text-stone-600 font-semibold border-b border-stone-200">
                      <tr>
                        <th className="p-3">Title / শিরোনাম</th>
                        <th className="p-3">Course / সাল</th>
                        <th className="p-3">স্ট্যাটাস</th>
                        <th className="p-3">Download Source</th>
                        <th className="p-3">File Size</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {adminFilteredResources.length > 0 ? (
                        adminFilteredResources.map((res) => {
                          const hasDirect = Boolean(res.pdfFileUrl);
                          const hasDrive = Boolean(res.googleDriveUrl);
                          const isBroken = !hasDirect && !hasDrive;
                          const isDraft = res.status === 'draft' || res.isDraft;

                          return (
                            <tr key={res.id} className="hover:bg-stone-50 transition-colors">
                              <td className="p-3 font-medium text-stone-900 max-w-xs truncate">
                                <div className="font-semibold">{res.titleBn || res.title}</div>
                                <div className="text-[11px] text-stone-400 truncate">{res.title}</div>
                              </td>
                              <td className="p-3 text-stone-600 whitespace-nowrap">
                                <span className="font-semibold text-emerald-800">{res.course}</span> · {res.examYear}
                              </td>
                              <td className="p-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleToggleResourceStatus(res)}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                    isDraft
                                      ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                      : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                  }`}
                                  title={lang === 'bn' ? 'ক্লিক করে স্ট্যাটাস পরিবর্তন করুন' : 'Click to toggle status'}
                                >
                                  {isDraft ? (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                      {lang === 'bn' ? 'ড্রাফট' : 'Draft'}
                                    </>
                                  ) : (
                                    <>
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                      {lang === 'bn' ? 'প্রকাশিত' : 'Published'}
                                    </>
                                  )}
                                </button>
                              </td>
                              <td className="p-3 whitespace-nowrap">
                                {isBroken ? (
                                  <span className="inline-flex items-center gap-1 text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded">
                                    <AlertTriangle className="w-3 h-3" /> Broken / Missing
                                  </span>
                                ) : (
                                  <div className="space-y-0.5">
                                    {hasDirect && <span className="block text-emerald-700">✓ Uploaded PDF</span>}
                                    {hasDrive && <span className="block text-blue-700">✓ Google Drive URL</span>}
                                  </div>
                                )}
                              </td>
                              <td className="p-3 text-stone-500 whitespace-nowrap">
                                {res.fileSize}
                              </td>
                              <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                {onPreviewResource && (
                                  <button
                                    onClick={() => onPreviewResource(res)}
                                    className="p-1.5 text-stone-600 hover:text-emerald-800 rounded hover:bg-stone-100 transition-colors"
                                    title={lang === 'bn' ? 'পিডিএফ প্রিভিউ দেখুন' : 'Preview PDF'}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => handleEditResource(res)}
                                  className="p-1.5 text-stone-600 hover:text-emerald-800 rounded hover:bg-stone-100 transition-colors"
                                  title={lang === 'bn' ? 'রিসোর্স সম্পাদনা করুন' : 'Edit Resource'}
                                  aria-label={lang === 'bn' ? 'রিসোর্স সম্পাদনা করুন' : 'Edit Resource'}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteResource(res.id, res.titleBn || res.title)}
                                  className="p-1.5 text-stone-600 hover:text-red-700 rounded hover:bg-red-50 transition-colors"
                                  title={lang === 'bn' ? 'রিসোর্স মুছুন' : 'Delete Resource'}
                                  aria-label={lang === 'bn' ? 'রিসোর্স মুছুন' : 'Delete Resource'}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-stone-500">
                            {lang === 'bn' ? 'কোনো রিসোর্স খুঁজে পাওয়া যায়নি।' : 'No resources match your search or filters.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CREATE / EDIT RESOURCE */}
          {activeTab === 'new-resource' && (
            <form onSubmit={handleSaveResource} className="space-y-5">
              <div className="border-b border-stone-200 pb-3">
                <h3 className="text-base font-bold text-stone-900">
                  {editingResourceId ? 'Edit Examination PDF Resource' : 'Publish New Educational PDF Resource'}
                </h3>
                <p className="text-xs text-stone-500">
                  Fill in resource metadata, upload direct PDF file or provide a Google Drive share link.
                </p>
              </div>

              {formSuccessMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-700" />
                  <span>{formSuccessMessage}</span>
                </div>
              )}

              {formErrorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span>{formErrorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Title (English) *</label>
                  <input
                    type="text"
                    required
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="e.g. 98th DIB Exam: Islamic Economics Question & Solution"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">শিরোনাম (বাংলায়) *</label>
                  <input
                    type="text"
                    required
                    value={resTitleBn}
                    onChange={(e) => setResTitleBn(e.target.value)}
                    placeholder="যেমন: ৯৮তম ডিআইবি পরীক্ষা: ইসলামিক অর্থনীতি প্রশ্ন ও সমাধান"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 font-bengali"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Subject / বিষয় *</label>
                  <select
                    value={resSubject}
                    onChange={(e) => setResSubject(e.target.value)}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  >
                    {subjectsList.slice(1).map((sub, i) => (
                      <option key={i} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">Course Track *</label>
                  <select
                    value={resCourse}
                    onChange={(e) => setResCourse(e.target.value as CourseType)}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  >
                    <option value="DIB-1">DIB Part-1 (আইবিবি)</option>
                    <option value="DIB-2">DIB Part-2 (আইবিবি)</option>
                    <option value="DIB-General">DIB General Compilation</option>
                    <option value="Islamic-Banking">Islamic Banking & Finance</option>
                    <option value="Quran-Hadith">Quran & Hadith</option>
                    <option value="Fiqh-Fatwa">Fiqh & Fatwa</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">Exam Year & Session *</label>
                  <div className="flex gap-2">
                    <select
                      value={resExamYear}
                      onChange={(e) => setResExamYear(e.target.value)}
                      className="w-1/2 p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                    >
                      {examYearsList.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <select
                      value={resExamSession}
                      onChange={(e) => setResExamSession(e.target.value as ExamSession)}
                      className="w-1/2 p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                    >
                      <option value="May">May</option>
                      <option value="November">November</option>
                      <option value="Special">Special</option>
                      <option value="All">All / Annual</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Category / রিসোর্স ধরন *</label>
                  <select
                    value={resCategory}
                    onChange={(e) => setResCategory(e.target.value as ResourceCategory)}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  >
                    <option value="Solved-Answer">{lang === 'bn' ? 'সমাধানকৃত প্রশ্নপত্র (Solved-Answer)' : 'Solved Questions & Answers'}</option>
                    <option value="Question-Paper">{lang === 'bn' ? 'মূল প্রশ্নপত্র (Question Paper)' : 'Official Exam Question'}</option>
                    <option value="Hand-Note">{lang === 'bn' ? 'হ্যান্ডনোট / স্টাডি নোট (Hand-Note)' : 'Study Guide / Notes'}</option>
                    <option value="Syllabus">{lang === 'bn' ? 'সিলেবাস ও আউটলাইন (Syllabus)' : 'Official Syllabus'}</option>
                    <option value="Reference-Book">{lang === 'bn' ? 'রেফারেন্স বই (Reference Book)' : 'Reference Book'}</option>
                    <option value="Guideline">{lang === 'bn' ? 'পরীক্ষা প্রস্তুতি গাইড (Guideline)' : 'Preparation Guideline'}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">ভাষা (Language) *</label>
                  <select
                    value={resLanguage}
                    onChange={(e) => setResLanguage(e.target.value as 'bn' | 'en' | 'bilingual')}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  >
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="en">ইংরেজি (English)</option>
                    <option value="bilingual">দ্বিভাষিক (Bilingual)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-stone-700 mb-1">পাবলিকেশন স্ট্যাটাস *</label>
                  <div className="flex items-center gap-3 p-2 bg-stone-50 border border-stone-200 rounded-lg h-[38px]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="resStatusOption"
                        checked={resStatus === 'published'}
                        onChange={() => setResStatus('published')}
                        className="text-emerald-700 focus:ring-emerald-700 cursor-pointer"
                      />
                      <span className="font-semibold text-emerald-800 text-xs">প্রকাশিত (Live)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="resStatusOption"
                        checked={resStatus === 'draft'}
                        onChange={() => setResStatus('draft')}
                        className="text-amber-700 focus:ring-amber-700 cursor-pointer"
                      />
                      <span className="font-semibold text-amber-800 text-xs">ড্রাফট (Draft)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Source Section: Direct Upload OR Google Drive URL */}
              <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900 text-xs">
                    File Source (Direct PDF Upload or Google Drive URL)
                  </span>
                  <span className="text-[11px] text-stone-500">Either direct or external URL supported</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {/* Direct upload */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-stone-700">Option A: Direct PDF Upload (Supabase 'pdfs')</label>
                      <span className="text-[10px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">সর্বোচ্চ ৩০ MB</span>
                    </div>
                    <div className="border-2 border-dashed border-stone-300 rounded-lg p-3 text-center bg-white hover:bg-stone-50 transition-colors">
                      <Upload className="w-5 h-5 text-stone-400 mx-auto mb-1" />
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={handleFileUpload}
                        className="text-xs text-stone-500 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-emerald-800 file:text-white cursor-pointer"
                      />
                      {uploadProgress !== null && (
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-[11px] text-stone-500">
                            <span>আপলোড হচ্ছে...</span>
                            <span>{uploadProgress}%</span>
                          </div>
                          <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                            <div 
                              className="bg-emerald-600 h-full transition-all duration-200" 
                              style={{ width: `${uploadProgress}%` }} 
                            />
                          </div>
                        </div>
                      )}
                      {resFileUrl && (
                        <div className="text-[11px] text-emerald-700 font-semibold mt-1.5 flex items-center justify-center gap-1">
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ফাইল প্রস্তুত ({resFileSize})</span>
                          {uploadFileName && <span className="text-stone-400 font-normal">· {uploadFileName}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* External Google Drive URL */}
                  <div>
                    <label className="block font-medium text-stone-700 mb-1">Option B: External Google Drive URL</label>
                    <div className="space-y-1">
                      <input
                        type="url"
                        value={resDriveUrl}
                        onChange={(e) => setResDriveUrl(e.target.value)}
                        placeholder="https://drive.google.com/file/d/.../view"
                        className="w-full min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900"
                      />
                      <span className="text-[11px] text-stone-400 block">
                        গুগল ড্রাইভ বা ওয়ানড্রাইভের শেয়ারেবল পাবলিক লিংক (বড় ফাইলের জন্য বিশেষভাবে সুপারিশকৃত)।
                      </span>
                    </div>
                  </div>
                </div>

                {/* Page count — editable. The library card and the preview
                    modal show this number, so it must be the PDF's REAL
                    page count. It used to be a hidden form default of 30
                    (no input existed), which is how the 63-page Code 106
                    book ended up labelled "30 পৃষ্ঠা". */}
                <div className="pt-1">
                  <label className="block font-medium text-stone-700 mb-1">
                    পৃষ্ঠা সংখ্যা (Page Count) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={resPageCount}
                    onChange={(e) => setResPageCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full sm:w-48 min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900"
                  />
                  <span className="text-[11px] text-stone-400 block mt-1">
                    PDF ফাইলের আসল পৃষ্ঠা সংখ্যা লিখুন — লাইব্রেরি ও প্রিভিউতে এটাই দেখাবে।
                  </span>
                </div>
              </div>

              {/* Description & Topics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Description (English)</label>
                  <textarea
                    rows={3}
                    value={resDescription}
                    onChange={(e) => setResDescription(e.target.value)}
                    placeholder="Brief description of past questions, answers, and syllabus covered..."
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">বিবরণ (বাংলায়)</label>
                  <textarea
                    rows={3}
                    value={resDescriptionBn}
                    onChange={(e) => setResDescriptionBn(e.target.value)}
                    placeholder="প্রশ্নপত্র ও মডেল উত্তরের বিবরণ বাংলায়..."
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 font-bengali"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Key Topics (Comma separated)</label>
                  <input
                    type="text"
                    value={resKeyTopics}
                    onChange={(e) => setResKeyTopics(e.target.value)}
                    placeholder="Mudaraba, Musharaka Mutanaqisa, Bank Company Act 1991"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Tags (Comma separated)</label>
                  <input
                    type="text"
                    value={resTags}
                    onChange={(e) => setResTags(e.target.value)}
                    placeholder="DIB, IBB, Solved Questions, 2024"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => { resetResourceForm(); setActiveTab('resources'); }}
                  className="px-4 py-2 bg-stone-100 text-stone-700 text-xs font-semibold rounded-lg hover:bg-stone-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 min-h-[44px] bg-emerald-800 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors shadow-xs"
                >
                  {editingResourceId ? 'Update Resource' : 'Publish Resource'}
                </button>
              </div>
            </form>
          )}

          {/* TAB: SEO AUDIT & OPTIMIZATION */}
          {activeTab === 'seo-audit' && (
            <AdminSeoAuditTab
              resources={resources}
              onRefreshData={onRefreshData}
              onEditResource={handleEditResource}
              lang={lang}
            />
          )}

          {/* TAB 3: ARTICLES LIST */}
          {activeTab === 'articles' && (
            <div className="space-y-4">
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'ইসলামিক ব্যাংকিং আর্টিকেল ও গবেষণাপত্র' : 'Islamic Banking Articles & Columns'}
                  </h3>
                  <p className="text-xs text-stone-500">
                    {lang === 'bn'
                      ? 'ডিপ্লোমা শিক্ষার্থী ও ব্যাংক কর্মকর্তাদের জন্য প্রকাশিত গবেষণামূলক নিবন্ধ পরিচালনা করুন।'
                      : 'Manage bilingual articles published for Bangladeshi students and bankers.'}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEditingArticleId(null);
                    setArtTitle('');
                    setArtTitleBn('');
                    setArtContentBn('');
                    setArtContentEn('');
                    setArtStatus('published');
                    setActiveTab('new-article');
                  }}
                  className="w-full sm:w-auto justify-center min-h-[44px] px-4 py-2.5 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন আর্টিকেল লিখুন' : 'Write Article'}</span>
                </button>
              </div>

              {/* Articles Search & Filter Toolbar */}
              <div className="bg-stone-50 border border-stone-200 p-3 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder={lang === 'bn' ? 'শিরোনাম, লেখক বা কি-ওয়ার্ড দিয়ে খুঁজুন...' : 'Search by title, author, or keyword...'}
                    className="w-full pl-8 pr-3 py-2.5 min-h-[44px] bg-white border border-stone-200 rounded-lg text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                  {articleSearch && (
                    <button
                      onClick={() => setArticleSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  {selectedArticleIds.length > 0 && (
                    <button
                      type="button"
                      disabled={isBatchDeleting}
                      onClick={handleDeleteSelectedArticles}
                      className="px-3 py-2.5 min-h-[44px] bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                      title="নির্বাচিত আর্টিকেল ও PDF ফাইলগুলো স্থায়ীভাবে ডিলিট করুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {isBatchDeleting
                          ? (lang === 'bn' ? 'মুছে ফেলা হচ্ছে...' : 'Deleting...')
                          : (lang === 'bn' ? `নির্বাচিতগুলো মুছুন (${selectedArticleIds.length})` : `Delete Selected (${selectedArticleIds.length})`)}
                      </span>
                    </button>
                  )}

                  <select
                    value={articleFilterStatus}
                    onChange={(e) => setArticleFilterStatus(e.target.value as 'ALL' | 'published' | 'draft')}
                    className="w-full sm:w-auto min-h-[44px] px-2.5 py-2.5 bg-white border border-stone-200 rounded-lg text-stone-700 text-xs"
                  >
                    <option value="ALL">{lang === 'bn' ? 'সকল স্ট্যাটাস' : 'All Status'}</option>
                    <option value="published">{lang === 'bn' ? 'প্রকাশিত (Published)' : 'Published'}</option>
                    <option value="draft">{lang === 'bn' ? 'ড্রাফট (Draft)' : 'Draft'}</option>
                  </select>

                  {(articleSearch || articleFilterStatus !== 'ALL') && (
                    <button
                      onClick={() => {
                        setArticleSearch('');
                        setArticleFilterStatus('ALL');
                      }}
                      className="px-2.5 py-1.5 text-stone-500 hover:text-stone-900 underline text-xs cursor-pointer"
                    >
                      {lang === 'bn' ? 'রিসেট' : 'Reset'}
                    </button>
                  )}
                </div>
              </div>

              {/* Mobile card list (below md) — same data & handlers as the table below */}
              <div className="space-y-3 md:hidden">
                {adminFilteredArticles.length > 0 ? (
                  adminFilteredArticles.map((art) => {
                    const isDraft = art.status === 'draft' || art.isDraft;
                    const isHighlighted = art.featured === true;
                    const isSelected = selectedArticleIds.includes(art.id);
                    return (
                      <article
                        key={art.id}
                        className={`rounded-xl border p-4 shadow-xs ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/60'
                            : isHighlighted
                            ? 'border-amber-300 bg-amber-50/40'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              const id = art.id;
                              if (e.target.checked) {
                                setSelectedArticleIds((prev) => [...prev, id]);
                              } else {
                                setSelectedArticleIds((prev) => prev.filter((item) => item !== id));
                              }
                            }}
                            className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800 rounded border-stone-300 focus:ring-emerald-700 cursor-pointer"
                            aria-label={art.titleBn || art.title}
                          />
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-bold leading-snug text-stone-900">{art.titleBn}</h4>
                            <p className="mt-0.5 break-all font-mono text-[11px] text-stone-400">/{art.slug}</p>
                          </div>
                          {isHighlighted && (
                            <span className="inline-flex shrink-0 items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                              <span>হাইলাইটেড</span>
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs text-stone-600">
                          {art.categoryBn || art.category || 'সাধারণ'} · {art.author} · {art.publishedDate}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isHighlighted}
                              onClick={() => handleToggleArticleHighlight(art)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
                                isHighlighted ? 'bg-amber-500' : 'bg-stone-300'
                              }`}
                              title={isHighlighted ? 'হাইলাইট বন্ধ করতে ক্লিক করুন' : 'হোমপেজে হাইলাইট করতে ক্লিক করুন'}
                            >
                              <span
                                className={`pointer-events-none inline-flex h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out items-center justify-center ${
                                  isHighlighted ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              >
                                <Star
                                  className={`w-3 h-3 ${
                                    isHighlighted ? 'fill-amber-400 text-amber-500' : 'text-stone-400'
                                  }`}
                                />
                              </span>
                            </button>
                            <span className={`text-[11px] font-bold ${isHighlighted ? 'text-amber-800' : 'text-stone-400'}`}>
                              {isHighlighted ? 'চালু ⭐' : 'বন্ধ'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleArticleStatus(art)}
                            className={`inline-flex min-h-[36px] items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                              isDraft
                                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            }`}
                            title={lang === 'bn' ? 'ক্লিক করে স্ট্যাটাস পরিবর্তন করুন' : 'Click to toggle status'}
                          >
                            {isDraft ? (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                {lang === 'bn' ? 'ড্রাফট' : 'Draft'}
                              </>
                            ) : (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                {lang === 'bn' ? 'প্রকাশিত' : 'Published'}
                              </>
                            )}
                          </button>
                        </div>
                        <div className="mt-3 flex items-center gap-1 border-t border-stone-100 pt-3">
                          <a
                            href={`/diploma/${art.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition-colors"
                            title="পাবলিক পেজ দেখুন"
                            aria-label="পাবলিক পেজ দেখুন"
                          >
                            <ExternalLink className="w-5 h-5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleEditArticle(art)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition-colors cursor-pointer"
                            title="আর্টিকেল এডিট করুন"
                            aria-label="আর্টিকেল এডিট করুন"
                          >
                            <Edit3 className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            disabled={fixingArticleId === art.id}
                            onClick={() => setAutoFixTarget(art)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-2.5 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 transition-colors cursor-pointer disabled:opacity-50"
                            title="ফরম্যাট ঠিক করুন — শিরোনাম, তালিকা, কভার ও ক্যাটাগরি এক ক্লিকে (SQL ছাড়া)"
                            aria-label="ফরম্যাট ঠিক করুন"
                          >
                            <Wrench className="w-5 h-5" />
                          </button>
                          <span className="[&_button]:min-h-[44px] [&_button]:min-w-[44px] [&_button]:p-2.5">
                            <DeleteArticleButton
                              articleId={art.id}
                              pdfUrl={art.pdfUrl || art.pdf_url || undefined}
                              title={art.titleBn || art.title}
                              showLabel={false}
                              onDeleteSuccess={() => {
                                onRefreshData();
                                showToast('আর্টিকেল এবং সম্পর্কিত ফাইল সফলভাবে মুছে ফেলা হয়েছে!', 'success');
                              }}
                            />
                          </span>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="rounded-xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
                    {lang === 'bn' ? 'কোনো আর্টিকেল পাওয়া যায়নি।' : 'No articles match your search or filter.'}
                  </p>
                )}
              </div>
              <div className="hidden border border-stone-200 rounded-xl overflow-hidden bg-white shadow-xs md:block">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 text-stone-600 font-semibold border-b border-stone-200">
                    <tr>
                      <th className="p-3 text-center w-10">
                        <input
                          type="checkbox"
                          checked={
                            adminFilteredArticles.length > 0 &&
                            adminFilteredArticles.every((art) => selectedArticleIds.includes(art.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              const allIds = adminFilteredArticles.map((art) => art.id);
                              setSelectedArticleIds((prev) => Array.from(new Set([...prev, ...allIds])));
                            } else {
                              const currentFilteredIds = new Set(adminFilteredArticles.map((art) => art.id));
                              setSelectedArticleIds((prev) => prev.filter((id) => !currentFilteredIds.has(id)));
                            }
                          }}
                          className="w-4 h-4 text-emerald-800 rounded border-stone-300 focus:ring-emerald-700 cursor-pointer"
                          title="সবগুলো আর্টিকেল নির্বাচন করুন"
                        />
                      </th>
                      <th className="p-3">Title / শিরোনাম</th>
                      <th className="p-3">Category / ক্যাটাগরি</th>
                      <th className="p-3">Author / লেখক</th>
                      <th className="p-3 text-center">হাইলাইট (Highlight)</th>
                      <th className="p-3">স্ট্যাটাস</th>
                      <th className="p-3">Published Date</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {adminFilteredArticles.length > 0 ? (
                      adminFilteredArticles.map((art) => {
                        const isDraft = art.status === 'draft' || art.isDraft;
                        const isHighlighted = art.featured === true;
                        const isSelected = selectedArticleIds.includes(art.id);

                        return (
                          <tr 
                            key={art.id} 
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-emerald-50/60'
                                : isHighlighted 
                                ? 'bg-amber-50/40 hover:bg-amber-50/70 border-l-4 border-l-amber-500' 
                                : 'hover:bg-stone-50'
                            }`}
                          >
                            <td className="p-3 text-center w-10" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={(e) => {
                                  const id = art.id;
                                  if (e.target.checked) {
                                    setSelectedArticleIds((prev) => [...prev, id]);
                                  } else {
                                    setSelectedArticleIds((prev) => prev.filter((item) => item !== id));
                                  }
                                }}
                                className="w-4 h-4 text-emerald-800 rounded border-stone-300 focus:ring-emerald-700 cursor-pointer"
                              />
                            </td>
                            <td className="p-3 font-medium text-stone-900 max-w-xs">
                              <div className="flex items-start gap-2">
                                {isHighlighted ? (
                                  <div 
                                    className="p-1.5 bg-amber-100 text-amber-600 rounded-lg shrink-0 mt-0.5 shadow-2xs" 
                                    title="হোমপেজে হাইলাইটেড আর্টিকেল"
                                  >
                                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                                  </div>
                                ) : (
                                  <div 
                                    className="p-1.5 bg-stone-100 text-stone-400 rounded-lg shrink-0 mt-0.5" 
                                    title="সাধারণ আর্টিকেল"
                                  >
                                    <Star className="w-4 h-4 text-stone-300" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-semibold text-stone-900 flex items-center gap-1.5 flex-wrap">
                                    <span>{art.titleBn}</span>
                                    {isHighlighted && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" />
                                        <span>হাইলাইটেড</span>
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-stone-400 font-mono truncate">/{art.slug}</div>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 text-stone-600 whitespace-nowrap">
                              <span className="px-2 py-0.5 bg-stone-100 text-stone-700 rounded text-[11px]">
                                {art.categoryBn || art.category || 'সাধারণ'}
                              </span>
                            </td>
                            <td className="p-3 text-stone-600 whitespace-nowrap">{art.author}</td>
                            <td className="p-3 text-center whitespace-nowrap">
                              {/* Highlight Switch / Checkbox Toggle */}
                              <div className="inline-flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={isHighlighted}
                                  onClick={() => handleToggleArticleHighlight(art)}
                                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-1 ${
                                    isHighlighted ? 'bg-amber-500' : 'bg-stone-300'
                                  }`}
                                  title={isHighlighted ? 'হাইলাইট বন্ধ করতে ক্লিক করুন' : 'হোমপেজে হাইলাইট করতে ক্লিক করুন'}
                                >
                                  <span
                                    className={`pointer-events-none inline-flex h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out items-center justify-center ${
                                      isHighlighted ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                                  >
                                    <Star
                                      className={`w-3 h-3 ${
                                        isHighlighted ? 'fill-amber-400 text-amber-500' : 'text-stone-400'
                                      }`}
                                    />
                                  </span>
                                </button>
                                <span className={`text-[11px] font-bold ${isHighlighted ? 'text-amber-800' : 'text-stone-400'}`}>
                                  {isHighlighted ? 'চালু ⭐' : 'বন্ধ'}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleToggleArticleStatus(art)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                                  isDraft
                                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                    : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                }`}
                                title={lang === 'bn' ? 'ক্লিক করে স্ট্যাটাস পরিবর্তন করুন' : 'Click to toggle status'}
                              >
                                {isDraft ? (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    {lang === 'bn' ? 'ড্রাফট' : 'Draft'}
                                  </>
                                ) : (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                    {lang === 'bn' ? 'প্রকাশিত' : 'Published'}
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="p-3 text-stone-500 whitespace-nowrap">{art.publishedDate}</td>
                            <td className="p-3 text-right space-x-1 whitespace-nowrap">
                              <a
                                href={`/diploma/${art.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center p-1.5 text-stone-600 hover:text-emerald-800 rounded hover:bg-stone-100 transition-colors"
                                title="পাবলিক পেজ দেখুন"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleEditArticle(art)}
                                className="p-1.5 text-stone-600 hover:text-emerald-800 rounded hover:bg-stone-100 transition-colors cursor-pointer"
                                title="আর্টিকেল এডিট করুন"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={fixingArticleId === art.id}
                                onClick={() => setAutoFixTarget(art)}
                                className="p-1.5 text-stone-600 hover:text-emerald-800 rounded hover:bg-stone-100 transition-colors cursor-pointer disabled:opacity-50"
                                title="ফরম্যাট ঠিক করুন — শিরোনাম, তালিকা, কভার ও ক্যাটাগরি এক ক্লিকে (SQL ছাড়া)"
                              >
                                <Wrench className="w-4 h-4" />
                              </button>
                              <DeleteArticleButton
                                articleId={art.id}
                                pdfUrl={art.pdfUrl || art.pdf_url || undefined}
                                title={art.titleBn || art.title}
                                showLabel={false}
                                onDeleteSuccess={() => {
                                  onRefreshData();
                                  showToast('আর্টিকেল এবং সম্পর্কিত ফাইল সফলভাবে মুছে ফেলা হয়েছে!', 'success');
                                }}
                              />
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-stone-500">
                          {lang === 'bn' ? 'কোনো আর্টিকেল পাওয়া যায়নি।' : 'No articles match your search or filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AUTO-FIX CONFIRM MODAL — in-app (no native confirm(), so the
              button works in automated browsers too). */}
          {autoFixTarget && (
            <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-bengali">
              <div
                className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-800">
                  <Wrench className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-stone-900 text-center mb-2">
                  {lang === 'bn' ? 'ফরম্যাট ঠিক করবেন?' : 'Fix the formatting?'}
                </h3>
                <p className="text-sm text-stone-700 text-center mb-1 font-semibold">
                  {autoFixTarget.titleBn || autoFixTarget.title}
                </p>
                <p className="text-sm text-stone-600 text-center mb-5">
                  {lang === 'bn'
                    ? 'শিরোনাম (##), তালিকা ও বোল্ড ঠিক হবে; কভার ছবি ও ক্যাটাগরি না থাকলে বসে যাবে। লেখার কথা বদলাবে না।'
                    : 'Headings, lists and bold will be fixed; cover image and category will be set if missing. The wording stays unchanged.'}
                </p>
                <div className="flex gap-3 justify-center">
                  <button
                    type="button"
                    disabled={fixingArticleId === autoFixTarget.id}
                    onClick={async () => {
                      const target = autoFixTarget;
                      setAutoFixTarget(null);
                      if (target) await handleAutoFixArticle(target);
                    }}
                    className="px-5 py-2.5 min-h-[44px] bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {fixingArticleId === autoFixTarget.id
                      ? (lang === 'bn' ? 'ঠিক করা হচ্ছে...' : 'Fixing...')
                      : (lang === 'bn' ? 'হ্যাঁ, ঠিক করুন' : 'Yes, fix it')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoFixTarget(null)}
                    className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: WRITE / EDIT ARTICLE */}
          {activeTab === 'new-article' && (
            <form onSubmit={handleSaveArticle} className="space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-stone-900">
                    {editingArticleId ? 'আর্টিকেল সম্পাদনা (Edit Article)' : 'নতুন ব্যাংকিং আর্টিকেল লিখুন (New Article)'}
                  </h3>
                  {editingArticleId && (
                    <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-[11px] font-semibold border border-amber-300">
                      এডিটিং মোড
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-stone-600 font-medium">স্ট্যাটাস:</span>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="artStatusRadio"
                      checked={artStatus === 'published'}
                      onChange={() => setArtStatus('published')}
                      className="text-emerald-700 focus:ring-emerald-700"
                    />
                    <span className="font-semibold text-emerald-800">প্রকাশিত</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="radio"
                      name="artStatusRadio"
                      checked={artStatus === 'draft'}
                      onChange={() => setArtStatus('draft')}
                      className="text-amber-700 focus:ring-amber-700"
                    />
                    <span className="font-semibold text-amber-800">ড্রাফট</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Article Title (English)</label>
                  <input
                    type="text"
                    required
                    value={artTitle}
                    onChange={(e) => setArtTitle(e.target.value)}
                    placeholder="e.g. Analysis of Mudaraba and Musharaka Modes"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">আর্টিকেলের শিরোনাম (বাংলায়) *</label>
                  <input
                    type="text"
                    required
                    value={artTitleBn}
                    onChange={(e) => setArtTitleBn(e.target.value)}
                    placeholder="যেমন: মুদারাবা ও মুশারাকা পদ্ধতির বাস্তব প্রয়োগ"
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 font-bengali"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Author Name</label>
                  <input
                    type="text"
                    value={artAuthor}
                    onChange={(e) => setArtAuthor(e.target.value)}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">Author Title / Designation</label>
                  <input
                    type="text"
                    value={artAuthorDesignation}
                    onChange={(e) => setArtAuthorDesignation(e.target.value)}
                    className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900"
                  />
                </div>
              </div>

              {/* Distinct URL Slug & Keywords */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50 p-3 rounded-xl border border-stone-200">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-stone-700">Permanent URL Slug *</label>
                    <span className="text-[10px] text-emerald-800 font-medium">/{artSlug || 'mudaraba-definition'}</span>
                  </div>
                  <div className="flex items-center">
                    <span className="bg-stone-200 text-stone-600 px-2 py-2 rounded-l-lg border border-r-0 border-stone-300 font-mono text-[11px]">
                      /diploma/
                    </span>
                    <input
                      type="text"
                      value={artSlug}
                      onChange={(e) => setArtSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                      placeholder="mudaraba-definition"
                      className="w-full p-2 bg-white border border-stone-300 rounded-r-lg text-stone-900 font-mono text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    এসইও কি-ওয়ার্ড (Keywords - Comma separated)
                  </label>
                  <input
                    type="text"
                    value={artKeywords}
                    onChange={(e) => setArtKeywords(e.target.value)}
                    placeholder="মুদারাবা সংজ্ঞা, রব্বুল মাল, DIB Part 1, AAOIFI"
                    className="w-full p-2 bg-white border border-stone-300 rounded-lg text-stone-900 text-xs"
                  />
                </div>
              </div>

              {/* Category & Highlight Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-stone-50 p-3 rounded-xl border border-stone-200">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">ক্যাটাগরি (Category) *</label>
                  <select
                    value={artCategoryBn}
                    onChange={(e) => {
                      const bn = e.target.value;
                      setArtCategoryBn(bn);
                      if (bn === 'ডিআইবি পার্ট-১ ও মূলনীতি') setArtCategory('Diploma in Islamic Banking (Part 1)');
                      else if (bn === 'ডিআইবি পার্ট-২ ও সমাধান') setArtCategory('Diploma in Islamic Banking (Part 2)');
                      else if (bn === 'ইসলামী অর্থনীতি ও ব্যাংকিং') setArtCategory('Islamic Economics & Banking');
                      else if (bn === 'ইসলামী প্রবন্ধ ও গবেষণা') setArtCategory('Islamic Essays & Research');
                      else if (bn === 'নিয়োগ বিজ্ঞপ্তি') setArtCategory('Job Circulars');
                      else if (bn === 'শিক্ষা সংবাদ') setArtCategory('Education News');
                      else setArtCategory('Miscellaneous');
                    }}
                    className="w-full p-2 bg-white border border-stone-300 rounded-lg text-stone-900 text-xs font-bengali"
                  >
                    <option value="ডিআইবি পার্ট-১ ও মূলনীতি">ডিআইবি পার্ট-১ ও মূলনীতি</option>
                    <option value="ডিআইবি পার্ট-২ ও সমাধান">ডিআইবি পার্ট-২ ও সমাধান</option>
                    <option value="ইসলামী অর্থনীতি ও ব্যাংকিং">ইসলামী অর্থনীতি ও ব্যাংকিং</option>
                    <option value="ইসলামী প্রবন্ধ ও গবেষণা">ইসলামী প্রবন্ধ ও গবেষণা</option>
                    <option value="নিয়োগ বিজ্ঞপ্তি">নিয়োগ বিজ্ঞপ্তি</option>
                    <option value="শিক্ষা সংবাদ">শিক্ষা সংবাদ</option>
                    <option value="বিবিধ ও সাধারণ">বিবিধ ও সাধারণ</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center">
                  <label className="font-semibold text-stone-700 mb-1">হোমপেজ ফিচার ও হাইলাইট</label>
                  <label className="flex items-center gap-2.5 p-2 bg-white border border-amber-200 rounded-lg cursor-pointer hover:bg-amber-50/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={artFeatured}
                      onChange={(e) => setArtFeatured(e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded border-stone-300 focus:ring-amber-500"
                    />
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>হোমপেজের 'হাইলাইটেড আর্টিকেল' সেকশনে দেখান (Highlight)</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Cover Image with Supabase Storage 'covers' Bucket */}
              <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="font-semibold text-stone-700">
                      কভার ছবি / থাম্বনেল (Cover Image)
                    </label>
                    <span className="text-[10px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">সর্বোচ্চ ৫ MB (JPG, PNG, WebP)</span>
                  </div>
                  <span className="text-[11px] text-emerald-800 font-medium">Supabase Storage 'covers' বাকেট</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    ref={artImageInputRef}
                    accept="image/*"
                    onChange={handleArtCoverUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingCover}
                    onClick={() => artImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#047857] hover:bg-[#065f46] disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingCover ? 'আপলোড হচ্ছে...' : 'কভার ছবি আপলোড (Supabase Storage)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setArtCoverImage('/images/banner_bangladesh_banking_1793322325377.webp')}
                    className="px-2.5 py-1.5 bg-white border border-stone-300 hover:border-emerald-600 rounded-lg text-stone-700 text-xs"
                  >
                    ব্যাংকিং ব্যানার
                  </button>
                  <button
                    type="button"
                    onClick={() => setArtCoverImage('/images/category_diploma_banking_1793322326189.webp')}
                    className="px-2.5 py-1.5 bg-white border border-stone-300 hover:border-emerald-600 rounded-lg text-stone-700 text-xs"
                  >
                    ডিআইবি পাঠাগার
                  </button>
                </div>

                {coverUploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-stone-500">
                      <span>Supabase 'covers' বাকেটে আপলোড হচ্ছে...</span>
                      <span>{coverUploadProgress}%</span>
                    </div>
                    <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-600 h-full transition-all duration-300" 
                        style={{ width: `${coverUploadProgress}%` }} 
                      />
                    </div>
                  </div>
                )}

                {artCoverImage && (
                  <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-stone-200">
                    <img
                      src={artCoverImage}
                      alt="Thumbnail Preview"
                      className="w-20 h-14 object-cover rounded border border-stone-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-800">কভার ছবি যুক্ত হয়েছে</div>
                      <div className="text-[10px] text-stone-500 font-mono truncate">{artCoverImage}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setArtCoverImage('')}
                      className="text-stone-400 hover:text-red-600 p-1"
                      title="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* PDF Document Upload with Supabase Storage 'pdfs' Bucket */}
              <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="font-semibold text-stone-700">
                      সংযুক্ত পিডিএফ ডকুমেন্ট (PDF Attachment)
                    </label>
                    <span className="text-[10px] text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded border border-stone-200">সর্বোচ্চ ৩০ MB (.pdf)</span>
                  </div>
                  <span className="text-[11px] text-emerald-800 font-medium">Supabase 'pdfs' বাকেট</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    ref={artPdfInputRef}
                    accept=".pdf,application/pdf"
                    onChange={handleArtPdfUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingPdf}
                    onClick={() => artPdfInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-800 hover:bg-stone-900 disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingPdf ? 'PDF আপলোড হচ্ছে...' : 'PDF ফাইল আপলোড (Supabase Storage)'}</span>
                  </button>
                </div>

                {artPdfUploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-stone-500">
                      <span>Supabase 'pdfs' বাকেটে আপলোড হচ্ছে...</span>
                      <span>{artPdfUploadProgress}%</span>
                    </div>
                    <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-emerald-600 h-full transition-all duration-300" 
                        style={{ width: `${artPdfUploadProgress}%` }} 
                      />
                    </div>
                  </div>
                )}

                {artPdfUrl && (
                  <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-stone-200">
                    <FileText className="w-6 h-6 text-emerald-800 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-800">পিডিএফ সংযুক্ত করা হয়েছে</div>
                      <div className="text-[10px] text-stone-500 font-mono truncate">{artPdfUrl}</div>
                    </div>
                    <a
                      href={artPdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 text-stone-400 hover:text-emerald-800"
                      title="দেখুন"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => { setArtPdfUrl(''); setArtPdfRemoved(true); }}
                      className="text-stone-400 hover:text-red-600 p-1"
                      title="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* PDF already attached to the article being edited: show it even
                    when the form's PDF field is empty, so a save never silently
                    detaches it. */}
                {!artPdfUrl && editingArticleId && !existingFormPdfUrl && (
                  <div className="text-[11px] text-stone-500 bg-white p-2.5 rounded-lg border border-stone-200">
                    কোনো PDF সংযুক্ত নেই
                  </div>
                )}
                {!artPdfUrl && existingFormPdfUrl && !artPdfRemoved && (
                  <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-stone-200">
                    <FileText className="w-6 h-6 text-emerald-800 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-emerald-800">সংযুক্ত PDF (আগে থেকে আছে — সেভ করলে থেকে যাবে)</div>
                      <div className="text-[10px] text-stone-500 font-mono truncate">{existingFormPdfUrl.split('/').pop()?.split('?')[0] || existingFormPdfUrl}</div>
                    </div>
                    <a
                      href={existingFormPdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1 text-stone-400 hover:text-emerald-800"
                      title="দেখুন"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setArtPdfRemoved(true)}
                      className="text-stone-400 hover:text-red-600 p-1"
                      title="PDF সরান"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {!artPdfUrl && existingFormPdfUrl && artPdfRemoved && (
                  <div className="flex items-center gap-3 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                    <div className="flex-1 min-w-0 text-[11px] font-medium text-amber-800">
                      সেভ করলে সংযুক্ত PDF টি সরিয়ে ফেলা হবে।
                    </div>
                    <button
                      type="button"
                      onClick={() => { setArtPdfRemoved(false); setArtPdfUrl(existingFormPdfUrl); }}
                      className="px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-amber-800 text-[11px] font-semibold cursor-pointer"
                    >
                      ফিরিয়ে আনুন
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1">সংক্ষিপ্ত সারসংক্ষেপ (বাংলা) *</label>
                <textarea
                  rows={2}
                  required
                  value={artSummaryBn}
                  onChange={(e) => setArtSummaryBn(e.target.value)}
                  placeholder="আর্টিকেলের মূল বক্তব্য সংক্ষেপে লিখুন..."
                  className="w-full min-h-[44px] p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 font-bengali"
                />
              </div>

              {/* Full Article Content with TipTap WYSIWYG Rich Text Editor */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">
                  পূর্ণাঙ্গ মূল আর্টিকেল (বাংলায়) *
                </label>
                <RichTextEditor
                  id="admin-article-content-bn"
                  value={artContentBn}
                  onChange={setArtContentBn}
                  placeholder="প্রবন্ধের বিষয়বস্তু বাংলায় লিখুন..."
                  minHeightClass="min-h-[280px]"
                />
              </div>

              <div>
                <label className="block font-medium text-stone-700 mb-1.5">
                  Full Article (English Translation - Optional)
                </label>
                <RichTextEditor
                  id="admin-article-content-en"
                  value={artContentEn}
                  onChange={setArtContentEn}
                  placeholder="Write English translation here (optional)..."
                  minHeightClass="min-h-[180px]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    resetArticleForm();
                    setActiveTab('articles');
                  }}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  বাতিল করুন (Cancel)
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 min-h-[44px] bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  {editingArticleId ? 'আপডেট সেভ করুন (Update)' : 'সেভ ও প্রকাশ করুন (Publish)'}
                </button>
              </div>
            </form>
          )}

          {/* TAB: DAILY QUIZ QUESTIONS */}
          {activeTab === 'quiz' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'দৈনিক কুইজ প্রশ্ন' : 'Daily Quiz Questions'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'প্রতিদিন ৩টি করে প্রশ্ন ঘুরে ঘুরে দেখানো হয়। নিচের ৩০টি বান্ডেল প্রশ্ন সবসময় থাকে; নতুন প্রশ্ন যোগ করলে সেগুলো তার পরে ঘুরবে।'
                      : 'Three questions rotate every day. The 30 bundled questions are always there; new questions rotate after them.'}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                  {lang === 'bn' ? `মোট ${quizQuestions.length}টি প্রশ্ন` : `${quizQuestions.length} questions total`}
                </span>
              </div>

              {quizTablesReady === false && (
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 leading-relaxed">
                  <p className="font-bold mb-1">কুইজের ডাটাবেজ টেবিল এখনো তৈরি হয়নি</p>
                  <p>
                    নতুন প্রশ্ন যোগ করতে ও অংশগ্রহণের সংখ্যা গুনতে প্রথমে Supabase SQL Editor-এ{' '}
                    <code className="px-1 py-0.5 bg-white border border-amber-200 rounded font-mono">supabase/migrations/20261119_quiz.sql</code>{' '}
                    ফাইলটি চালাতে হবে। SQL না চালানো পর্যন্ত কুইজটি বান্ডেলের ৩০টি প্রশ্ন দিয়েই চলবে, আর সংখ্যাগুলো দেখানো হবে না।
                  </p>
                </div>
              )}

              {/* Add Question Form */}
              <form onSubmit={handleSaveQuizQuestion} className="p-5 bg-stone-50 rounded-xl border border-stone-200 space-y-4">
                <div className="font-bold text-stone-900 text-sm">নতুন প্রশ্ন যোগ করুন</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-medium text-stone-700 mb-1">বিষয় (Topic) *</label>
                    <input
                      type="text"
                      required
                      value={quizTopic}
                      onChange={(e) => setQuizTopic(e.target.value)}
                      placeholder="যেমন: যাকাত"
                      className="w-full min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900 font-bengali"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-stone-700 mb-1">সঠিক উত্তর কোন অপশন? *</label>
                    <div className="flex items-center gap-3 pt-2.5">
                      {['ক', 'খ', 'গ', 'ঘ'].map((label, i) => (
                        <label key={i} className="flex items-center gap-1 cursor-pointer font-semibold text-stone-700">
                          <input
                            type="radio"
                            name="quizCorrectRadio"
                            checked={quizCorrect === i}
                            onChange={() => setQuizCorrect(i)}
                            className="text-emerald-700 focus:ring-emerald-700"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">প্রশ্ন *</label>
                  <textarea
                    required
                    rows={2}
                    value={quizQuestion}
                    onChange={(e) => setQuizQuestion(e.target.value)}
                    placeholder="যেমন: যাকাতের খাত কয়টি?"
                    className="w-full min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900 font-bengali"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {quizOptions.map((opt, i) => (
                    <div key={i}>
                      <label className="block font-medium text-stone-700 mb-1">
                        {['ক', 'খ', 'গ', 'ঘ'][i]} নম্বর অপশন *
                      </label>
                      <input
                        type="text"
                        required
                        value={opt}
                        onChange={(e) => {
                          const next = [...quizOptions];
                          next[i] = e.target.value;
                          setQuizOptions(next);
                        }}
                        placeholder={`অপশন ${['ক', 'খ', 'গ', 'ঘ'][i]}`}
                        className="w-full min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900 font-bengali"
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <label className="block font-medium text-stone-700 mb-1">ব্যাখ্যা (এক লাইন, ঐচ্ছিক)</label>
                  <textarea
                    rows={2}
                    value={quizExplanation}
                    onChange={(e) => setQuizExplanation(e.target.value)}
                    placeholder="যেমন: সূরা তাওবার ৬০ নম্বর আয়াতে ৮টি খাতের কথা আছে।"
                    className="w-full min-h-[44px] p-2.5 bg-white border border-stone-200 rounded-lg text-stone-900 font-bengali"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSavingQuiz || quizTablesReady === false}
                  className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                    isSavingQuiz || quizTablesReady === false
                      ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                      : 'bg-emerald-800 hover:bg-emerald-700 text-white cursor-pointer'
                  }`}
                >
                  {isSavingQuiz ? 'যোগ হচ্ছে…' : 'প্রশ্ন যোগ করুন'}
                </button>
              </form>

              {/* Question List */}
              <div className="space-y-3">
                {quizQuestions.map((q, idx) => (
                  <div key={q.id} className="p-4 bg-white rounded-xl border border-stone-200">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200 mb-1.5">
                          {q.topic}
                        </span>
                        <p className="font-bold text-stone-900 font-bengali">
                          {idx + 1}. {q.question}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-stone-400">
                        {q.id.startsWith('db-') ? 'অ্যাডমিন-যোগ' : 'বান্ডেল'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2">
                      {q.options.map((opt, i) => (
                        <div
                          key={i}
                          className={`px-3 py-1.5 rounded-lg border text-stone-700 font-bengali ${
                            i === q.correctIndex
                              ? 'bg-emerald-50 border-emerald-300 font-semibold text-emerald-900'
                              : 'bg-stone-50 border-stone-200'
                          }`}
                        >
                          {['ক', 'খ', 'গ', 'ঘ'][i]}. {opt}
                          {i === q.correctIndex && ' ✓'}
                        </div>
                      ))}
                    </div>
                    {q.explanation && (
                      <p className="text-stone-500 mt-2 font-bengali">ব্যাখ্যা: {q.explanation}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: SETTINGS & ZAKAT CALCULATOR CONFIGURATION */}
          {activeTab === 'settings' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200">
                <div>
                  <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-emerald-800" />
                    <span>সাইট সেটিংস ও যাকাত ক্যালকুলেটর কনফিগারেশন</span>
                  </h3>
                  <p className="text-stone-500 mt-1">
                    যাকাতের নিসাব মানদণ্ড, হালনাগাদের তারিখ এবং স্বর্ণ ও রৌপ্যের বর্তমান বাজারদর পরিবর্তন ও সংরক্ষণ করুন।
                  </p>
                </div>
              </div>

              {/* Live Preview Box of Nisab Banner */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-white px-2.5 py-0.5 rounded-full border border-emerald-200 inline-block mb-2">
                  লাইভ প্রিভিউ (Banner Preview)
                </span>
                <p className="text-xs font-medium text-[#065f46]">যাকাতের নিসাব</p>
                <div className="text-2xl sm:text-3xl font-extrabold text-[#047857] my-1">
                  ৳ {(function() {
                    const num = Math.round(Number(nisabAmountInput) || 173250);
                    try { return new Intl.NumberFormat('bn-BD').format(num); } catch { return String(num); }
                  })()}
                </div>
                <p className="text-[11px] text-[#047857] underline decoration-[#34d399] underline-offset-4">
                  সর্বশেষ হালনাগাদ {lastUpdatedDateInput || '০৪/১১/২০২৬'}
                </p>
              </div>

              {/* Live gold/silver price readout — what the public calculator is using right now */}
              <LiveGoldPriceReadout />

              {/* Settings Form */}
              <form onSubmit={handleSaveAppSettings} className="space-y-5">
                <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 space-y-4">
                  <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                    <span>১. যাকাত ক্যালকুলেটর ও নিসাব মানদণ্ড</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-mono">
                      app_settings
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* nisab_amount_bdt */}
                    <div>
                      <label className="block font-semibold text-stone-800 mb-1">
                        যাকাতের নিসাব (টাকা) - nisab_amount_bdt *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="1"
                        value={nisabAmountInput}
                        onChange={(e) => setNisabAmountInput(e.target.value)}
                        placeholder="173250"
                        className="w-full p-2.5 bg-white border border-stone-300 rounded-lg text-stone-900 font-sans focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                      <span className="text-[11px] text-stone-500 mt-1 block">
                        সাধারণ সম্পদ ও নগদ টাকার ক্ষেত্রে নিসাবের সমপরিমাণ টাকা (যেমন: ১৭৩২৫০)।
                      </span>
                    </div>

                    {/* last_updated_date */}
                    <div>
                      <label className="block font-semibold text-stone-800 mb-1">
                        সর্বশেষ হালনাগাদ তারিখ - last_updated_date *
                      </label>
                      <input
                        type="text"
                        required
                        value={lastUpdatedDateInput}
                        onChange={(e) => setLastUpdatedDateInput(e.target.value)}
                        placeholder="০৪/১১/২০২৬"
                        className="w-full p-2.5 bg-white border border-stone-300 rounded-lg text-stone-900 font-sans focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                      <span className="text-[11px] text-stone-500 mt-1 block">
                        ব্যানারে "সর্বশেষ হালনাগাদ [তারিখ]" হিসেবে প্রদর্শিত হবে।
                      </span>
                    </div>

                    {/* gold_rate_22k_per_gram */}
                    <div>
                      <label className="block font-semibold text-stone-800 mb-1">
                        ২২ ক্যারেট স্বর্ণের দর প্রতি গ্রাম (টাকা) - gold_rate_22k_per_gram *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="any"
                        value={goldRateInput}
                        onChange={(e) => setGoldRateInput(e.target.value)}
                        placeholder="11500"
                        className="w-full p-2.5 bg-white border border-stone-300 rounded-lg text-stone-900 font-sans focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                      <span className="text-[11px] text-stone-500 mt-1 block">
                        স্বর্ণের ওজন ভরি বা গ্রাম দিলে এই রেট অনুযায়ী স্বয়ংক্রিয় বাজারমূল্য হিসাব হবে।
                      </span>
                    </div>

                    {/* silver_rate_per_gram */}
                    <div>
                      <label className="block font-semibold text-stone-800 mb-1">
                        রৌপ্যের দর প্রতি গ্রাম (টাকা) - silver_rate_per_gram *
                      </label>
                      <input
                        type="number"
                        required
                        min="0"
                        step="any"
                        value={silverRateInput}
                        onChange={(e) => setSilverRateInput(e.target.value)}
                        placeholder="282.85"
                        className="w-full p-2.5 bg-white border border-stone-300 rounded-lg text-stone-900 font-sans focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                      <span className="text-[11px] text-stone-500 mt-1 block">
                        রৌপ্যের ওজন দিলে এই রেট অনুযায়ী স্বয়ংক্রিয় বাজারমূল্য হিসাব হবে।
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-stone-200">
                  <div className="text-[11px] text-stone-500">
                    * সেভ করলে সার্ভার অ্যাকশন এবং Supabase ডাটাবেস টেবিল <code className="text-emerald-800 font-mono">app_settings</code> ও <code className="text-emerald-800 font-mono">site_settings</code> আপডেট হবে।
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="px-6 py-2.5 min-h-[44px] bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span>{isSavingSettings ? 'সংরক্ষণ করা হচ্ছে...' : 'সেটিংস আপডেট করুন (Save Settings)'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 5: BACKUP & RESTORE */}
          {/* TAB: GUEST ARTICLE SUBMISSIONS (জমা লেখা) */}
          {activeTab === 'submissions' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'জমা লেখা' : 'Guest Article Submissions'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'পাঠকরা "লেখা পাঠান" পাতা থেকে যে লেখাগুলো জমা দিয়েছেন — নতুনগুলো আগে দেখানো হয়। যাচাই করে অবস্থা বদলান; প্রকাশ করতে চাইলে "নতুন আর্টিকেল" ট্যাব থেকে আর্টিকেল হিসেবে প্রকাশ করুন।'
                      : 'Writing sent by readers from the "Write for Us" page — newest first. Review each one and update its status; to publish one, create it from the "Write Article" tab.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                    {lang === 'bn' ? `মোট ${submissions.length}টি` : `${submissions.length} total`}
                  </span>
                  <button
                    onClick={loadSubmissions}
                    disabled={submissionsLoading}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{submissionsLoading ? 'আনা হচ্ছে…' : 'রিফ্রেশ'}</span>
                  </button>
                </div>
              </div>

              {submissionsLoading && submissions.length === 0 && (
                <p className="text-stone-500">জমা লেখা আনা হচ্ছে…</p>
              )}

              {submissionsError && (
                <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 leading-relaxed">
                  {submissionsError}
                </div>
              )}

              {!submissionsLoading && !submissionsError && submissions.length === 0 && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <Inbox className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm">এখনো কোনো লেখা জমা পড়েনি</p>
                  <p className="text-stone-500 mt-1">পাঠক "লেখা পাঠান" পাতা থেকে লেখা জমা দিলে তা এখানে দেখা যাবে।</p>
                </div>
              )}

              <div className="space-y-3">
                {submissions.map((sub) => {
                  const isExpanded = expandedSubmissionId === sub.id;
                  const isConfirmingDelete = confirmDeleteId === sub.id;
                  const isDeleting = deletingSubmissionId === sub.id;
                  const isUpdating = updatingSubmissionId === sub.id;
                  const whatsappLink = submissionWhatsappLink(sub.whatsapp);
                  const previewLimit = 280;
                  const showToggle = sub.content.length > previewLimit;
                  const shownContent = !showToggle || isExpanded
                    ? sub.content
                    : `${sub.content.slice(0, previewLimit)}…`;
                  return (
                    <div key={sub.id} className="p-4 bg-white rounded-xl border border-stone-200 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-stone-900 leading-snug">{sub.title}</h4>
                          <p className="text-stone-500 mt-1">
                            <span className="font-semibold text-stone-700">{sub.name}</span>
                            {' • '}
                            <a href={`mailto:${sub.email}`} className="text-emerald-800 hover:underline break-all">{sub.email}</a>
                            {whatsappLink && (
                              <>
                                {' • '}
                                <a href={whatsappLink} target="_blank" rel="noreferrer" className="text-emerald-800 hover:underline break-all">WhatsApp: {sub.whatsapp}</a>
                              </>
                            )}
                            {' • '}
                            <span>{submissionCategoryLabel(sub.category)}</span>
                            {sub.profession && (
                              <>
                                {' • '}
                                <span>পেশা: {sub.profession}</span>
                              </>
                            )}
                            {' • '}
                            <span>{formatSubmissionDate(sub.created_at)}</span>
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full font-semibold border shrink-0 ${submissionStatusBadgeClass(sub.status)}`}>
                          {submissionStatusLabel(sub.status)}
                        </span>
                      </div>

                      <div className="p-3 bg-stone-50 rounded-lg border border-stone-100 text-stone-700 leading-relaxed whitespace-pre-wrap break-words">
                        {shownContent}
                      </div>
                      {showToggle && (
                        <button
                          onClick={() => setExpandedSubmissionId(isExpanded ? null : sub.id)}
                          className="text-emerald-800 hover:text-emerald-700 font-semibold cursor-pointer"
                        >
                          {isExpanded ? 'সংক্ষেপে দেখুন' : 'পুরো লেখা দেখুন'}
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
                        <label className="font-semibold text-stone-700">অবস্থা:</label>
                        <select
                          value={sub.status}
                          disabled={isUpdating}
                          onChange={(e) => handleSubmissionStatusChange(sub.id, e.target.value as ArticleSubmission['status'])}
                          className="p-2 bg-white border border-stone-200 rounded-lg text-stone-900 font-semibold disabled:opacity-50"
                        >
                          {SUBMISSION_STATUSES.map((s) => (
                            <option key={s} value={s}>{submissionStatusLabel(s)}</option>
                          ))}
                        </select>
                        {isUpdating && <span className="text-stone-500">বদলানো হচ্ছে…</span>}
                        <span className="flex-1" />
                        {!isConfirmingDelete ? (
                          <button
                            onClick={() => setConfirmDeleteId(sub.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 font-semibold hover:bg-red-50 transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>মুছুন</span>
                          </button>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span className="text-red-700 font-semibold">মুছে ফেলবেন?</span>
                            <button
                              onClick={() => handleDeleteSubmission(sub.id)}
                              disabled={isDeleting}
                              className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isDeleting ? 'মোছা হচ্ছে…' : 'হ্যাঁ, মুছুন'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isDeleting}
                              className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              বাতিল
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: বার্তা (contact_messages inbox) */}
          {activeTab === 'messages' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'বার্তা' : 'Contact Messages'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'যোগাযোগ ফরম থেকে পাঠানো বার্তাগুলো — নতুনগুলো আগে দেখানো হয়। জবাব দিতে চাইলে ইমেইলে ক্লিক করুন।'
                      : 'Messages sent from the contact form — newest first. Click an email address to reply.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                    {lang === 'bn' ? `মোট ${messages.length}টি` : `${messages.length} total`}
                  </span>
                  {messagesLoaded && messages.some((m) => !m.is_read) && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-semibold border border-amber-200">
                      {lang === 'bn' ? `অপঠিত ${messages.filter((m) => !m.is_read).length}টি` : `${messages.filter((m) => !m.is_read).length} unread`}
                    </span>
                  )}
                  <button
                    onClick={loadMessages}
                    disabled={messagesLoading}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{messagesLoading ? 'আনা হচ্ছে…' : 'রিফ্রেশ'}</span>
                  </button>
                </div>
              </div>

              {messagesLoading && messages.length === 0 && (
                <p className="text-stone-500">বার্তা আনা হচ্ছে…</p>
              )}

              {messagesError && (
                <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 leading-relaxed">
                  {messagesError}
                </div>
              )}

              {!messagesLoading && !messagesError && messages.length === 0 && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <Mail className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm">এখনো কোনো বার্তা আসেনি</p>
                  <p className="text-stone-500 mt-1">কেউ যোগাযোগ ফরম থেকে বার্তা পাঠালে তা এখানে দেখা যাবে।</p>
                </div>
              )}

              <div className="space-y-3">
                {messages.map((msg) => {
                  const isExpanded = expandedMessageId === msg.id;
                  const isConfirmingDelete = confirmDeleteMessageId === msg.id;
                  const isDeleting = deletingMessageId === msg.id;
                  const isUpdating = updatingMessageId === msg.id;
                  const previewLimit = 280;
                  const showToggle = msg.message.length > previewLimit;
                  const shownMessage = !showToggle || isExpanded
                    ? msg.message
                    : `${msg.message.slice(0, previewLimit)}…`;
                  return (
                    <div key={msg.id} className="p-4 bg-white rounded-xl border border-stone-200 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-stone-900 leading-snug">{msg.subject || '—'}</h4>
                          <p className="text-stone-500 mt-1">
                            <span className="font-semibold text-stone-700">{msg.name}</span>
                            {' • '}
                            <a href={`mailto:${msg.email}`} className="text-emerald-800 hover:underline break-all">{msg.email}</a>
                            {' • '}
                            <span>{formatSubmissionDate(msg.created_at)}</span>
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full font-semibold border shrink-0 ${msg.is_read ? 'bg-stone-100 text-stone-600 border-stone-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                          {msg.is_read ? 'পড়া হয়েছে' : 'অপঠিত'}
                        </span>
                      </div>

                      <div className="p-3 bg-stone-50 rounded-lg border border-stone-100 text-stone-700 leading-relaxed whitespace-pre-wrap break-words">
                        {shownMessage}
                      </div>
                      {showToggle && (
                        <button
                          onClick={() => setExpandedMessageId(isExpanded ? null : msg.id)}
                          className="text-emerald-800 hover:text-emerald-700 font-semibold cursor-pointer"
                        >
                          {isExpanded ? 'সংক্ষেপে দেখুন' : 'পুরো বার্তা দেখুন'}
                        </button>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
                        <button
                          onClick={() => handleMessageFlagChange(msg.id, 'is_read', !msg.is_read)}
                          disabled={isUpdating}
                          className="px-3 py-1.5 min-h-[44px] rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {msg.is_read ? 'অপঠিত করুন' : 'পড়া হয়েছে'}
                        </button>
                        <button
                          onClick={() => handleMessageFlagChange(msg.id, 'is_replied', !msg.is_replied)}
                          disabled={isUpdating}
                          className={`px-3 py-1.5 min-h-[44px] rounded-lg border font-semibold transition-colors cursor-pointer disabled:opacity-50 ${msg.is_replied ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'}`}
                        >
                          {msg.is_replied ? '✓ জবাব দেওয়া হয়েছে' : 'জবাব দেওয়া হয়েছে'}
                        </button>
                        {isUpdating && <span className="text-stone-500">বদলানো হচ্ছে…</span>}
                        <span className="flex-1" />
                        {!isConfirmingDelete ? (
                          <button
                            onClick={() => setConfirmDeleteMessageId(msg.id)}
                            className="px-3 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 font-semibold hover:bg-red-50 transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>মুছুন</span>
                          </button>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span className="text-red-700 font-semibold">মুছে ফেলবেন?</span>
                            <button
                              onClick={() => handleDeleteMessage(msg.id)}
                              disabled={isDeleting}
                              className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isDeleting ? 'মোছা হচ্ছে…' : 'হ্যাঁ, মুছুন'}
                            </button>
                            <button
                              onClick={() => setConfirmDeleteMessageId(null)}
                              disabled={isDeleting}
                              className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              বাতিল
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: পরিসংখ্যান (real data only) */}
          {activeTab === 'stats' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'পরিসংখ্যান' : 'Statistics'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'সাইটের আসল ভিজিটর ও পাঠকসংখ্যা — কোনো সংখ্যাই অনুমান বা আগে থেকে লেখা নয়।'
                      : 'Real visitor and reader numbers — nothing here is estimated or hardcoded.'}
                  </p>
                </div>
                <button
                  onClick={loadStats}
                  disabled={statsLoading}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{statsLoading ? 'আনা হচ্ছে…' : 'রিফ্রেশ'}</span>
                </button>
              </div>

              {statsLoading && !statsLoaded && (
                <p className="text-stone-500">পরিসংখ্যান আনা হচ্ছে…</p>
              )}

              {statsError && (
                <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 leading-relaxed">
                  {statsError}
                </div>
              )}

              {!statsLoading && !statsError && statsLoaded && (
                <>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{totalVisitors === null ? '—' : totalVisitors.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">মোট ভিজিটর</p>
                    </div>
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{articles.length.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">আর্টিকেল</p>
                    </div>
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{resources.length.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">পিডিএফ রিসোর্স</p>
                    </div>
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{submissions.filter((s) => s.status === 'pending').length.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">অপেক্ষমাণ জমা লেখা</p>
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-3">
                    <h4 className="text-sm font-bold text-stone-900">সবচেয়ে বেশি পড়া পাতা (সেরা ১০)</h4>
                    {popularPages.length === 0 ? (
                      <p className="text-stone-500">এখনো কোনো আর্টিকেল পড়ার হিসাব আসেনি।</p>
                    ) : (
                      <ol className="space-y-2">
                        {popularPages.map((page, i) => (
                          <li key={page.slug} className="flex items-center gap-3">
                            <span className="w-5 shrink-0 text-center font-bold text-stone-400">{(i + 1).toLocaleString('bn-BD')}</span>
                            <span className="min-w-0 flex-1 truncate font-semibold text-stone-800">{page.title}</span>
                            <span className="shrink-0 font-bold text-emerald-900">{page.views.toLocaleString('bn-BD')} বার</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-3">
                    <h4 className="text-sm font-bold text-stone-900">শেষ ৭ দিনের দৈনিক ভিজিটর</h4>
                    {dailyVisits === null ? (
                      <p className="text-stone-500 leading-relaxed">দৈনিক ধারা দেখতে SQL চালান (admin-additions-1-4.sql)</p>
                    ) : (
                      <div className="space-y-2">
                        {dailyVisits.map((row) => {
                          const max = Math.max(1, ...dailyVisits.map((r) => r.visits));
                          return (
                            <div key={row.day} className="flex items-center gap-3">
                              <span className="w-16 shrink-0 font-semibold text-stone-600">{formatStatsDay(row.day)}</span>
                              <div className="flex-1 h-4 rounded bg-stone-100 overflow-hidden">
                                <div className="h-full bg-emerald-700 rounded" style={{ width: `${Math.max(row.visits > 0 ? 4 : 0, (row.visits / max) * 100)}%` }} />
                              </div>
                              <span className="w-12 shrink-0 text-right font-bold text-emerald-900">{row.visits.toLocaleString('bn-BD')}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB: ইনডেক্সিং (latest GSC snapshot) */}
          {activeTab === 'indexing' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'ইনডেক্সিং' : 'Indexing'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'দৈনিক ১৫:০০ গুগল সার্চ কনসোল চেকের সর্বশেষ ফল — এখান থেকে সরাসরি গুগলে কিছু চাওয়া হয় না।'
                      : 'Latest result of the daily 15:00 Google Search Console check — nothing is requested from Google here.'}
                  </p>
                </div>
                <button
                  onClick={loadIndexing}
                  disabled={gscLoading}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{gscLoading ? 'আনা হচ্ছে…' : 'রিফ্রেশ'}</span>
                </button>
              </div>

              {gscLoading && !gscLoaded && (
                <p className="text-stone-500">ইনডেক্সিং তথ্য আনা হচ্ছে…</p>
              )}

              {gscError && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <Gauge className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm leading-relaxed">{gscError}</p>
                </div>
              )}

              {!gscLoading && !gscError && gscLoaded && gscSnapshot === null && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <Gauge className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm">এখনো তথ্য আসেনি — দৈনিক ১৫:০০ চেকের ফল এখানে আসবে (SQL: admin-additions-1-4.sql)</p>
                </div>
              )}

              {!gscLoading && !gscError && gscSnapshot !== null && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{gscSnapshot.indexed_count === null ? '—' : gscSnapshot.indexed_count.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">ইনডেক্স হয়েছে</p>
                    </div>
                    <div className="p-4 bg-white rounded-xl border border-stone-200 text-center">
                      <p className="text-lg font-bold text-emerald-900">{gscSnapshot.not_indexed_count === null ? '—' : gscSnapshot.not_indexed_count.toLocaleString('bn-BD')}</p>
                      <p className="font-semibold text-stone-600 mt-0.5">ইনডেক্স হয়নি</p>
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-2">
                    <p className="text-stone-700">
                      <span className="font-semibold">সর্বশেষ চেক: </span>
                      {formatSnapshotDateTime(gscSnapshot.checked_at) ?? '—'}
                    </p>
                    {gscSnapshot.quota_state && (
                      <p className="text-stone-700">
                        <span className="font-semibold">কোটার অবস্থা: </span>
                        {gscSnapshot.quota_state}
                      </p>
                    )}
                    {gscSnapshot.last_request_url && (
                      <p className="text-stone-700 leading-relaxed">
                        <span className="font-semibold">সর্বশেষ অনুরোধ: </span>
                        <span className="break-all">{gscSnapshot.last_request_url}</span>
                        {gscSnapshot.last_request_status && (
                          <>
                            {' — '}
                            <span className="font-semibold">{gscSnapshot.last_request_status}</span>
                          </>
                        )}
                        {gscSnapshot.last_request_at && (
                          <>
                            {' ('}
                            {formatSnapshotDateTime(gscSnapshot.last_request_at)}
                            {')'}
                          </>
                        )}
                      </p>
                    )}
                    {gscSnapshot.notes && (
                      <p className="text-stone-700 leading-relaxed whitespace-pre-wrap break-words">
                        <span className="font-semibold">মন্তব্য: </span>
                        {gscSnapshot.notes}
                      </p>
                    )}
                  </div>

                  {gscSnapshot.not_indexed_breakdown && Object.keys(gscSnapshot.not_indexed_breakdown).length > 0 && (
                    <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-2">
                      <h4 className="text-sm font-bold text-stone-900">ইনডেক্স না হওয়ার কারণ</h4>
                      <ul className="space-y-1.5">
                        {Object.entries(gscSnapshot.not_indexed_breakdown).map(([reason, count]) => (
                          <li key={reason} className="flex items-center justify-between gap-3">
                            <span className="text-stone-700">{reason}</span>
                            <span className="font-bold text-stone-900 shrink-0">{Number(count).toLocaleString('bn-BD')}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}

              <div className="p-4 bg-white rounded-xl border border-stone-200 space-y-3">
                <h4 className="text-sm font-bold text-stone-900">অগ্রাধিকার পাতা</h4>
                <ul className="space-y-2">
                  {GSC_PRIORITY_PAGES.map((page) => {
                    const status = gscSnapshot?.priority_status?.[page.url] ?? null;
                    return (
                      <li key={page.url} className="flex items-start justify-between gap-3">
                        <a href={page.url} target="_blank" rel="noreferrer" className="min-w-0 text-emerald-800 hover:underline break-all">
                          {page.label}
                        </a>
                        <span className={`shrink-0 px-2.5 py-1 rounded-full font-semibold border ${status ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-stone-100 text-stone-600 border-stone-200'}`}>
                          {status ?? 'অবস্থা জানা নেই'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {/* TAB: আর্টিকেল সারি (daily article queue — read-only) */}
          {activeTab === 'queue' && (
            <div className="space-y-6 text-xs">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    {lang === 'bn' ? 'আর্টিকেল সারি' : 'Article Queue'}
                  </h3>
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'প্রতিদিন একটি করে আর্টিকেল প্রকাশের সারি — ক্রমানুযায়ী সাজানো। "প্রকাশ করুন" চাপলে নতুন আর্টিকেল লেখার ট্যাব খুলবে।'
                      : 'One article per day, in order. "Publish" opens the Write Article tab.'}
                  </p>
                </div>
                <button
                  onClick={loadQueue}
                  disabled={queueLoading}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 font-semibold hover:bg-stone-50 transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{queueLoading ? 'আনা হচ্ছে…' : 'রিফ্রেশ'}</span>
                </button>
              </div>

              {queueLoading && !queueLoaded && (
                <p className="text-stone-500">আর্টিকেল সারি আনা হচ্ছে…</p>
              )}

              {queueError && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <ListChecks className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm leading-relaxed">{queueError}</p>
                </div>
              )}

              {!queueLoading && !queueError && queueLoaded && queueRows.length === 0 && (
                <div className="p-8 text-center rounded-xl border border-stone-200 bg-stone-50">
                  <ListChecks className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-bold text-stone-700 text-sm">সারিতে কোনো আর্টিকেল নেই</p>
                </div>
              )}

              <div className="space-y-3">
                {queueRows.map((row) => (
                  <div key={row.position} className={`p-4 bg-white rounded-xl border space-y-2 ${row.status === 'NEXT' ? 'border-amber-300 ring-1 ring-amber-200' : 'border-stone-200'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-stone-900 leading-snug">
                          <span className="text-stone-400">{row.position.toLocaleString('bn-BD')}. </span>
                          {row.topic}
                        </p>
                        <p className="text-stone-500 mt-1 break-all">/{row.slug}</p>
                        {row.status_note && (
                          <p className="text-stone-500 mt-1">কারণ: {row.status_note}</p>
                        )}
                        {row.status === 'DONE' && row.published_at && (
                          <p className="text-stone-500 mt-1">
                            প্রকাশিত: {formatSubmissionDate(`${row.published_at}T00:00:00+06:00`)}
                          </p>
                        )}
                      </div>
                      <span className={`px-2.5 py-1 rounded-full font-semibold border shrink-0 ${queueStatusBadgeClass(row.status)}`}>
                        {queueStatusLabel(row.status)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-stone-100">
                      {row.status === 'DONE' && row.live_url && (
                        <a
                          href={row.live_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 min-h-[44px] rounded-lg border border-stone-200 bg-white text-emerald-800 font-semibold hover:bg-stone-50 transition-colors flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>লাইভ দেখুন</span>
                        </a>
                      )}
                      {row.status === 'NEXT' && (
                        <button
                          onClick={() => { resetArticleForm(); setActiveTab('new-article'); }}
                          className="px-4 py-2.5 min-h-[44px] bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>প্রকাশ করুন</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-6 text-xs">
              <div>
                <h3 className="text-base font-bold text-stone-900">Database Backup & Disaster Recovery</h3>
                <p className="text-stone-500 mt-1">
                  Export complete data into an encrypted JSON format, or restore from a previous JSON backup file.
                </p>
              </div>

              {backupStatus && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg">
                  {backupStatus}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                  <div className="font-bold text-stone-900 text-sm">Download Complete Backup</div>
                  <p className="text-stone-600">
                    Saves all PDF resources, past question models, uploaded files, and banking articles to a local JSON file.
                  </p>
                  <button
                    onClick={() => {
                      const json = StorageService.exportDatabaseBackup();
                      const blob = new Blob([json], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `backup_${new Date().toISOString().split('T')[0]}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                      setBackupStatus('Backup JSON downloaded successfully!');
                    }}
                    className="px-4 py-2.5 min-h-[44px] bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download JSON Backup</span>
                  </button>
                </div>

                <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                  <div className="font-bold text-stone-900 text-sm">Restore from Backup</div>
                  <p className="text-stone-600">
                    Upload a previously downloaded JSON backup file to instantly restore your library database.
                  </p>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJsonFile}
                    className="text-stone-500 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:text-xs file:bg-stone-800 file:text-white"
                  />
                </div>


              </div>

              {/* Supabase Admin Account Info */}
              <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-800" />
                  <div className="font-bold text-stone-900 text-sm">
                    {lang === 'bn' ? 'সক্রিয় অ্যাডমিন অ্যাকাউন্ট' : 'Active Admin Account'}
                  </div>
                </div>
                <div className="text-stone-600 space-y-1">
                  <p>
                    <span className="font-semibold text-stone-700">{lang === 'bn' ? 'ইমেইল: ' : 'Email: '}</span>
                    <span className="font-mono text-emerald-800 font-medium">{session?.user?.email || 'N/A'}</span>
                  </p>
                  <p className="text-[11px] text-stone-500">
                    <span className="font-semibold">{lang === 'bn' ? 'ইউজার আইডি: ' : 'User ID: '}</span>
                    <span className="font-mono">{session?.user?.id || 'N/A'}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-4 py-2 bg-stone-800 hover:bg-red-900 text-white rounded-lg font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লগআউট' : 'Logout'}</span>
                </button>
              </div>

              <div className="pt-4 border-t border-stone-200">
                <button
                  onClick={() => {
                    if (confirm('Reset all library data back to initial high-yield DIB past question papers and sample data?')) {
                      StorageService.resetToDefault();
                      onRefreshData();
                      setBackupStatus('Database reset to authentic initial sample data.');
                    }
                  }}
                  className="text-red-700 hover:text-red-800 underline font-medium"
                >
                  Reset Library to Default Initial DIB Resources
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
