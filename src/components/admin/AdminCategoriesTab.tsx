import React, { useState } from 'react';
import { Edit3, Eye, EyeOff, FolderPlus, Trash2 } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedText } from '../../i18n/translations';
import { normalizeCategorySlug } from '../../utils/admin';
import type { CategoryRecord, CategoryScope } from '../../types/marketplace';

export const AdminCategoriesTab: React.FC = () => {
  const {
    language,
    categoryRecords,
    stores,
    listings,
    adminUpsertCategory,
    adminDeleteCategory,
  } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugInput, setSlugInput] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [scope, setScope] = useState<CategoryScope>('all');
  const [sortOrder, setSortOrder] = useState(10);
  const [isActive, setIsActive] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setSlugInput('');
    setNameAr('');
    setNameFr('');
    setNameEn('');
    setScope('all');
    setSortOrder(categoryRecords.length + 1);
    setIsActive(true);
    setErrorMsg(null);
  };

  const startEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setSlugInput(cat.id);
    setNameAr(cat.nameAr);
    setNameFr(cat.nameFr);
    setNameEn(cat.nameEn);
    setScope(cat.scope);
    setSortOrder(cat.sortOrder);
    setIsActive(cat.isActive);
    setErrorMsg(null);
  };

  const getUsageCount = (catId: string) =>
    stores.filter((s) => s.categoryId === catId).length +
    listings.filter((l) => l.categoryId === catId).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('form');
    setErrorMsg(null);
    const res = await adminUpsertCategory({
      id: editingId ?? slugInput,
      nameAr: nameAr.trim(),
      nameFr: nameFr.trim() || nameEn.trim() || nameAr.trim(),
      nameEn: nameEn.trim() || nameAr.trim(),
      scope,
      isActive,
      sortOrder,
    });
    setBusyId(null);
    if (res.ok) {
      resetForm();
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Form */}
      <section className="lg:col-span-4 bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#0B3B2C]" />
            <h2 className="text-sm sm:text-base font-bold text-[#111C17]">
              {editingId
                ? txt('تعديل التصنيف', 'Edit Category', 'Modifier catégorie')
                : txt('إضافة تصنيف جديد', 'Add New Category', 'Nouvelle catégorie')}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#52635B] hover:text-[#111C17] cursor-pointer"
            >
              {txt('إلغاء', 'Cancel', 'Annuler')}
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#111C17]">
              {txt('المعرف اللطيف (Slug بالإنجليزية)', 'Category Slug ID', 'Identifiant (Slug)')}
            </span>
            <input
              type="text"
              required
              disabled={Boolean(editingId)}
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder="olive-oil-chlef"
              className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular disabled:bg-[#FAFBF9]"
            />
            {!editingId && slugInput && (
              <span className="text-[11px] text-[#52635B] font-mono-tabular">
                {normalizeCategorySlug(slugInput) || '—'}
              </span>
            )}
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#111C17]">
              {txt('الاسم بالعربية *', 'Arabic Name *', 'Nom en arabe *')}
            </span>
            <input
              type="text"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: زيت الزيتون والعسل"
              className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#111C17]">
              {txt('الاسم بالفرنسية', 'French Name', 'Nom en français')}
            </span>
            <input
              type="text"
              value={nameFr}
              onChange={(e) => setNameFr(e.target.value)}
              placeholder="Huile d'olive & Miel"
              className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#111C17]">
              {txt('الاسم بالإنجليزية', 'English Name', 'Nom en anglais')}
            </span>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="Olive Oil & Honey"
              className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#111C17]">
                {txt('النطاق', 'Scope', 'Portée')}
              </span>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as CategoryScope)}
                className="w-full h-10 px-2.5 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-[#FAFBF9]"
              >
                <option value="all">{txt('الكل', 'All', 'Tout')}</option>
                <option value="product">{txt('منتجات', 'Products', 'Produits')}</option>
                <option value="service">{txt('خدمات', 'Services', 'Services')}</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#111C17]">
                {txt('الترتيب', 'Sort Order', 'Ordre')}
              </span>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm tabular-nums"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[#111C17] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#0B3B2C]"
            />
            <span>{txt('تصنيف مفعل وظاهر في السوق', 'Active in marketplace', 'Actif dans le marché')}</span>
          </label>

          {errorMsg && <p className="text-xs font-semibold text-red-700">{errorMsg}</p>}

          <button
            type="submit"
            disabled={busyId === 'form'}
            className="w-full h-10 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {editingId
              ? txt('حفظ التعديلات', 'Update Category', 'Enregistrer')
              : txt('إضافة التصنيف', 'Create Category', 'Créer')}
          </button>
        </form>
      </section>

      {/* Categories Table */}
      <section className="lg:col-span-8 bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
        <div className="p-4 flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-[#111C17]">
            {txt('التصنيفات المرتبطة بقاعدة البيانات', 'Database Categories', 'Catégories en base')} (
            {categoryRecords.length})
          </h3>
        </div>

        {categoryRecords.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#52635B]">
            {txt('لا توجد تصنيفات مسجلة.', 'No categories loaded.', 'Aucune catégorie.')}
          </div>
        ) : (
          categoryRecords.map((cat) => {
            const usage = getUsageCount(cat.id);
            return (
              <div
                key={cat.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#111C17]">
                      {language === 'ar'
                        ? cat.nameAr
                        : language === 'fr'
                          ? cat.nameFr
                          : cat.nameEn}
                    </span>
                    <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B]">
                      {cat.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        cat.isActive
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {cat.isActive ? txt('مفعل', 'Active', 'Actif') : txt('معطل', 'Inactive', 'Inactif')}
                    </span>
                  </div>

                  <div className="text-xs text-[#52635B] flex flex-wrap gap-x-3">
                    <span>{cat.nameFr}</span>
                    <span>· {cat.nameEn}</span>
                    <span className="tabular-nums">
                      · {txt('المرتبط:', 'Linked:', 'Liés :')} {usage}
                    </span>
                    <span className="tabular-nums">
                      · #{cat.sortOrder}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{txt('تعديل', 'Edit', 'Modifier')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={async () => {
                      setBusyId(cat.id);
                      await adminUpsertCategory({
                        id: cat.id,
                        nameAr: cat.nameAr,
                        nameFr: cat.nameFr,
                        nameEn: cat.nameEn,
                        scope: cat.scope,
                        isActive: !cat.isActive,
                        sortOrder: cat.sortOrder,
                      });
                      setBusyId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#52635B] hover:text-[#111C17] cursor-pointer"
                  >
                    {cat.isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{txt('تعطيل', 'Disable', 'Désactiver')}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>{txt('تفعيل', 'Enable', 'Activer')}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === cat.id}
                    onClick={async () => {
                      setBusyId(cat.id);
                      await adminDeleteCategory(cat.id);
                      setBusyId(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{txt('حذف', 'Delete', 'Supprimer')}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
