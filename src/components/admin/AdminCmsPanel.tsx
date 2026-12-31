import React, { Suspense, useState } from 'react';
import {
  Award,
  Edit3,
  Image as ImageIcon,
  Newspaper,
  Pin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { NewsCategory, NewsItem } from '../../types/school';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';
import { sanitizePlainText, sanitizeSafeImageUrl } from '../../utils/sanitize';
import { localizeNews, localizeNewsCategory, tr } from '../../i18n/localize';

const AdminDisciplineHonors = lazyWithRetry(() =>
  import('./AdminDisciplineHonors').then((m) => ({ default: m.AdminDisciplineHonors }))
);

export const AdminCmsPanel: React.FC = () => {
  const {
    state,
    addNewsItem,
    updateNewsItem,
    deleteNewsItem,
    uploadSchoolFile,
    showToast,
    lang,
    t,
  } = useSchool();

  const [cmsSubTab, setCmsSubTab] = useState<'news' | 'honors'>('news');
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsTitleRu, setNewsTitleRu] = useState('');
  const [newsTitleEn, setNewsTitleEn] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Xəbərlər');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsSummaryRu, setNewsSummaryRu] = useState('');
  const [newsSummaryEn, setNewsSummaryEn] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsContentRu, setNewsContentRu] = useState('');
  const [newsContentEn, setNewsContentEn] = useState('');
  const [newsImageUrl, setNewsImageUrl] = useState('');
  const [newsImageUploading, setNewsImageUploading] = useState(false);
  const [newsPinned, setNewsPinned] = useState(false);
  const [newsLangTab, setNewsLangTab] = useState<'az' | 'ru' | 'en'>('az');

  const resetForm = () => {
    setEditingNewsId(null);
    setNewsTitle('');
    setNewsTitleRu('');
    setNewsTitleEn('');
    setNewsSummary('');
    setNewsSummaryRu('');
    setNewsSummaryEn('');
    setNewsContent('');
    setNewsContentRu('');
    setNewsContentEn('');
    setNewsImageUrl('');
    setNewsPinned(false);
    setNewsLangTab('az');
  };

  const handleNewsImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewsImageUploading(true);
    const res = await uploadSchoolFile(file, 'news_image');
    setNewsImageUploading(false);
    if (res.ok && res.file) {
      setNewsImageUrl(res.file.url);
      showToast(tr(lang, 'Şəkil yükləndi', 'Изображение загружено', 'Image uploaded'), 'success');
    }
  };

  const handleSaveNews = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newsTitle, { maxLength: 200 });
    const cleanSummary = sanitizePlainText(newsSummary, { maxLength: 500 });
    const cleanContent = sanitizePlainText(newsContent, { maxLength: 5000, multiline: true });
    if (!cleanTitle || !cleanSummary) {
      showToast(
        tr(lang, 'Azərbaycan dilində başlıq və xülasə tələb olunur.', 'Укажите заголовок и краткое описание на азербайджанском.', 'Azerbaijani title and summary are required.'),
        'warning'
      );
      return;
    }

    const trimmedImg = newsImageUrl.trim();
    const safeImg = trimmedImg ? sanitizeSafeImageUrl(trimmedImg) : undefined;
    if (trimmedImg && !safeImg) {
      showToast(
        tr(lang, 'Şəkil yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş fayl ola bilər.', 'Допускается только безопасный HTTPS-адрес или загруженный файл.', 'Image must be a safe HTTPS URL or an uploaded image file.'),
        'error'
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    if (editingNewsId) {
      const existing = state.news.find((n) => n.id === editingNewsId);
      if (existing) {
        updateNewsItem({
          ...existing,
          title: cleanTitle,
          titleRu: newsTitleRu.trim() || undefined,
          titleEn: newsTitleEn.trim() || undefined,
          category: newsCategory,
          summary: cleanSummary,
          summaryRu: newsSummaryRu.trim() || undefined,
          summaryEn: newsSummaryEn.trim() || undefined,
          content: cleanContent || cleanSummary,
          contentRu: newsContentRu.trim() || undefined,
          contentEn: newsContentEn.trim() || undefined,
          author: 'Lisey Rəhbərliyi',
          imageUrl: safeImg,
          pinned: newsPinned,
          featured: newsPinned,
        });
        if (newsPinned) {
          state.news.forEach((n) => {
            if (n.id !== editingNewsId && (n.pinned || n.featured)) {
              updateNewsItem({ ...n, pinned: false, featured: false });
            }
          });
        }
      }
    } else {
      addNewsItem({
        title: cleanTitle,
        titleRu: newsTitleRu.trim() || undefined,
        titleEn: newsTitleEn.trim() || undefined,
        category: newsCategory,
        date: today,
        summary: cleanSummary,
        summaryRu: newsSummaryRu.trim() || undefined,
        summaryEn: newsSummaryEn.trim() || undefined,
        content: cleanContent || cleanSummary,
        contentRu: newsContentRu.trim() || undefined,
        contentEn: newsContentEn.trim() || undefined,
        author: 'Lisey Rəhbərliyi',
        imageUrl: safeImg,
        pinned: newsPinned,
        featured: newsPinned,
      });
      if (newsPinned) {
        state.news.forEach((n) => {
          if (n.pinned || n.featured) {
            updateNewsItem({ ...n, pinned: false, featured: false });
          }
        });
      }
    }
    resetForm();
  };

  const togglePinNews = (item: NewsItem) => {
    const nextPinned = !item.pinned && !item.featured;
    state.news.forEach((n) => {
      if (n.id === item.id) {
        updateNewsItem({ ...n, pinned: nextPinned, featured: nextPinned });
      } else if (nextPinned && (n.pinned || n.featured)) {
        updateNewsItem({ ...n, pinned: false, featured: false });
      }
    });
    showToast(
      nextPinned
        ? tr(lang, 'Xəbər ana səhifədə böyük sabitləndi.', 'Новость закреплена крупно на главной странице.', 'News pinned large on home page.')
        : tr(lang, 'Sabitlənmə ləğv edildi.', 'Закрепление снято.', 'Pin removed.'),
      'info'
    );
  };

  const startEditNews = (item: NewsItem) => {
    setEditingNewsId(item.id);
    setNewsTitle(item.title);
    setNewsTitleRu(item.titleRu || '');
    setNewsTitleEn(item.titleEn || '');
    setNewsCategory(item.category);
    setNewsSummary(item.summary);
    setNewsSummaryRu(item.summaryRu || '');
    setNewsSummaryEn(item.summaryEn || '');
    setNewsContent(item.content);
    setNewsContentRu(item.contentRu || '');
    setNewsContentEn(item.contentEn || '');
    setNewsImageUrl(item.imageUrl || '');
    setNewsPinned(Boolean(item.pinned || item.featured));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] w-fit">
          <button
            type="button"
            onClick={() => setCmsSubTab('news')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              cmsSubTab === 'news'
                ? 'bg-[#5B6CF9] text-white shadow-xs'
                : 'text-[#7A8296] dark:text-slate-300 hover:text-[#1F2430] dark:hover:text-white'
            }`}
          >
            <Newspaper className="w-4 h-4" />
            <span>{tr(lang, 'Xəbərlər və elanlar', 'Новости и объявления', 'News & announcements')}</span>
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                cmsSubTab === 'news'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F7F8FC] dark:bg-slate-800 text-[#7A8296]'
              }`}
            >
              {state.news.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCmsSubTab('honors')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              cmsSubTab === 'honors'
                ? 'bg-[#5B6CF9] text-white shadow-xs'
                : 'text-[#7A8296] dark:text-slate-300 hover:text-[#1F2430] dark:hover:text-white'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>{tr(lang, 'Tərif və şərəf lövhəsi', 'Похвала и доска почёта', 'Honors & awards')}</span>
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                cmsSubTab === 'honors'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#F7F8FC] dark:bg-slate-800 text-[#7A8296]'
              }`}
            >
              {state.honors.length}
            </span>
          </button>
        </div>
      </div>

      {cmsSubTab === 'honors' ? (
        <Suspense fallback={<PanelLoaderFallback />}>
          <AdminDisciplineHonors />
        </Suspense>
      ) : (
        <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveNews}
            className="@4xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4 h-fit"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg">
                {editingNewsId
                  ? tr(lang, 'Yazını redaktə et', 'Редактировать публикацию', 'Edit article')
                  : tr(lang, 'Yeni xəbər / elan dərc et', 'Опубликовать новость / объявление', 'Publish news / announcement')}
              </h2>
              <div className="inline-flex items-center p-0.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {(['az', 'ru', 'en'] as const).map((code) => {
                  const hasData =
                    code === 'az'
                      ? Boolean(newsTitle.trim())
                      : code === 'ru'
                      ? Boolean(newsTitleRu.trim())
                      : Boolean(newsTitleEn.trim());
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setNewsLangTab(code)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase transition-colors flex items-center gap-1 ${
                        newsLangTab === code
                          ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                          : 'text-[#7A8296] dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{code}</span>
                      {hasData && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            newsLangTab === code ? 'bg-emerald-300' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Kateqoriya', 'Категория', 'Category')}
              </label>
              <select
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="Xəbərlər">{localizeNewsCategory('Xəbərlər', lang)}</option>
                <option value="Elanlar">{localizeNewsCategory('Elanlar', lang)}</option>
                <option value="Nailiyyətlər">{localizeNewsCategory('Nailiyyətlər', lang)}</option>
              </select>
            </div>

            {newsLangTab === 'az' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Başlıq (AZ)', 'Заголовок (AZ)', 'Title (AZ)')}</label>
                  <input
                    type="text"
                    required
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder={tr(lang, 'Yazının başlığı...', 'Заголовок статьи...', 'Article title...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qısa xülasə (AZ)', 'Краткое описание (AZ)', 'Short summary (AZ)')}</label>
                  <textarea
                    rows={2}
                    required
                    value={newsSummary}
                    onChange={(e) => setNewsSummary(e.target.value)}
                    placeholder={tr(lang, 'Ana səhifə kartında görünəcək qısa mətn...', 'Краткий текст для карточки на главной...', 'Short summary shown on home card...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Tam mətn (AZ)', 'Полный текст (AZ)', 'Full content (AZ)')}</label>
                  <textarea
                    rows={4}
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    placeholder={tr(lang, 'Modal pəncərədə açılacaq tam məqalə...', 'Полный текст статьи в окне...', 'Full article text in detail view...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            {newsLangTab === 'ru' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Başlıq (RU — rus dili)', 'Заголовок (RU)', 'Title (RU)')}</label>
                  <input
                    type="text"
                    value={newsTitleRu}
                    onChange={(e) => setNewsTitleRu(e.target.value)}
                    placeholder="Заголовок новости на русском языке..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qısa xülasə (RU)', 'Краткое описание (RU)', 'Short summary (RU)')}</label>
                  <textarea
                    rows={2}
                    value={newsSummaryRu}
                    onChange={(e) => setNewsSummaryRu(e.target.value)}
                    placeholder="Краткое описание на русском..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Tam mətn (RU)', 'Полный текст (RU)', 'Full content (RU)')}</label>
                  <textarea
                    rows={4}
                    value={newsContentRu}
                    onChange={(e) => setNewsContentRu(e.target.value)}
                    placeholder="Полный текст новости на русском..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            {newsLangTab === 'en' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Başlıq (EN — ingilis dili)', 'Заголовок (EN)', 'Title (EN)')}</label>
                  <input
                    type="text"
                    value={newsTitleEn}
                    onChange={(e) => setNewsTitleEn(e.target.value)}
                    placeholder="News headline in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qısa xülasə (EN)', 'Краткое описание (EN)', 'Short summary (EN)')}</label>
                  <textarea
                    rows={2}
                    value={newsSummaryEn}
                    onChange={(e) => setNewsSummaryEn(e.target.value)}
                    placeholder="Short summary in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Tam mətn (EN)', 'Полный текст (EN)', 'Full content (EN)')}</label>
                  <textarea
                    rows={4}
                    value={newsContentEn}
                    onChange={(e) => setNewsContentEn(e.target.value)}
                    placeholder="Full article body in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold">
                {tr(lang, 'Xəbər / elan şəkli (istəyə bağlı)', 'Изображение (необязательно)', 'News image (optional)')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/20 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors shrink-0">
                  <Upload className="w-4 h-4" />
                  <span>
                    {newsImageUploading
                      ? tr(lang, 'Yüklənir...', 'Загрузка...', 'Uploading...')
                      : tr(lang, 'Şəkil yüklə', 'Загрузить фото', 'Upload image')}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleNewsImageSelect}
                    disabled={newsImageUploading}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={newsImageUrl}
                  onChange={(e) => setNewsImageUrl(e.target.value)}
                  placeholder={tr(lang, 'və ya https://... şəkil linki daxil edin', 'или вставьте https://... ссылку', 'or paste https://... image URL')}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                />
              </div>
              {sanitizeSafeImageUrl(newsImageUrl) ? (
                <div className="relative rounded-lg overflow-hidden border border-[#E8ECF5] dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                  <img
                    src={sanitizeSafeImageUrl(newsImageUrl)}
                    alt={tr(lang, 'Seçilmiş şəkil', 'Выбранное изображение', 'Selected image')}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewsImageUrl('')}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold hover:bg-rose-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Şəkli sil', 'Удалить фото', 'Remove image')}</span>
                  </button>
                </div>
              ) : newsImageUrl.trim() ? (
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  {tr(lang, 'Yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş PNG/JPG/WEBP/GIF şəkli dəstəklənir.', 'Поддерживается только безопасный HTTPS URL или загруженный PNG/JPG/WEBP/GIF.', 'Only safe HTTPS URLs or uploaded PNG/JPG/WEBP/GIF images are supported.')}
                </div>
              ) : (
                <div className="text-xs text-[#7A8296] dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'PNG, JPG, WEBP və ya GIF (maks. 200 MB)', 'PNG, JPG, WEBP или GIF (макс. 200 МБ)', 'PNG, JPG, WEBP, or GIF (max 200 MB)')}</span>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-lg bg-[#F7F8FC] dark:bg-slate-900 border border-[#E8ECF5] dark:border-[#28324A] hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors">
              <input
                type="checkbox"
                checked={newsPinned}
                onChange={(e) => setNewsPinned(e.target.checked)}
                className="w-4 h-4 rounded text-[#5B6CF9] focus:ring-[#5B6CF9] border-gray-300"
              />
              <span className="text-xs font-bold text-[#1F2430] dark:text-slate-200 inline-flex items-center gap-1.5">
                <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {tr(lang, 'Ana səhifədə böyük sabitlənsin (Sabitlənmiş xəbər)', 'Закрепить крупно на главной (Закреплённая новость)', 'Pin large on home page (Featured news)')}
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={newsImageUploading}
                className="flex-1 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold disabled:opacity-60"
              >
                {editingNewsId
                  ? tr(lang, 'Dəyişiklikləri saxla', 'Сохранить изменения', 'Save changes')
                  : tr(lang, 'Dərc et', 'Опубликовать', 'Publish')}
              </button>
              {editingNewsId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-sm"
                >
                  {t('cancelBtn')}
                </button>
              )}
            </div>
          </form>

          <div className="@4xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4">
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Dərc edilmiş yazılar', 'Опубликованные материалы', 'Published articles')} ({state.news.length})
            </h2>
            <div className="space-y-3">
              {state.news.map((item) => {
                const safeThumb = sanitizeSafeImageUrl(item.imageUrl);
                const loc = localizeNews(item, lang);
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {safeThumb && (
                        <img
                          src={safeThumb}
                          alt={loc.title}
                          loading="lazy"
                          decoding="async"
                          className="w-12 h-12 rounded-lg object-cover border border-[#E8ECF5] dark:border-slate-700 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7A8296] dark:text-slate-300">
                          <span className="font-semibold text-[#2563EB]">{loc.category}</span> ·{' '}
                          <span>{item.date}</span>
                          <span className="inline-flex items-center gap-1 ml-1 text-xs font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              AZ
                            </span>
                            {item.titleRu && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                                RU
                              </span>
                            )}
                            {item.titleEn && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                EN
                              </span>
                            )}
                          </span>
                          {(item.pinned || item.featured) && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                              <Pin className="w-2.5 h-2.5 fill-current" />
                              {tr(lang, 'Sabitlənib', 'Закреплено', 'Pinned')}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-sm truncate mt-0.5">{loc.title}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePinNews(item)}
                        title={
                          item.pinned || item.featured
                            ? tr(lang, 'Sabitlənməni ləğv et', 'Открепить', 'Unpin')
                            : tr(lang, 'Ana səhifədə böyük sabitlə', 'Закрепить на главной', 'Pin on home page')
                        }
                        className={`p-2 rounded-lg border transition-colors ${
                          item.pinned || item.featured
                            ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 shadow-xs'
                            : 'border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] hover:text-[#5B6CF9] hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label="Pin news"
                      >
                        <Pin className={`w-4 h-4 ${item.pinned || item.featured ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditNews(item)}
                        className="p-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={tr(lang, 'Redaktə et', 'Редактировать', 'Edit')}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNewsItem(item.id)}
                        className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label={tr(lang, 'Sil', 'Удалить', 'Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
