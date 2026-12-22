/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/purity */
/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect } from 'react';
import {
    FiPlus,
    FiSearch,
    FiEdit2,
    FiTrash2,
    FiRefreshCw,
    FiTag,
    FiPercent,
    FiCalendar,
    FiX,
    FiLayers,
    FiPackage,
    FiTruck,
    FiToggleLeft,
    FiToggleRight,
} from 'react-icons/fi';
import {
    useGetCouponsQuery,
    useCreateCouponMutation,
    useUpdateCouponMutation,
    useDeleteCouponMutation,
} from '@/redux/api/couponApi';
import { useGetProductsQuery } from '@/redux/api/productApi';
import { useGetCategoriesQuery } from '@/redux/api/categoryApi';
import { catalogueChoices, COUPON_DIVISIONS } from '@/lib/catalogueChoices';
import toast from 'react-hot-toast';

// Coupon days are Dhaka days: the server keeps the start at 00:00 and the last day until
// 23:59:59 in Dhaka, so the form shows and sends the Dhaka calendar day ("2026-12-31").
const formatDate = (date: string | Date) => {
    if (!date) return '';
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
};

const displayDate = (date: string | Date) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Dhaka',
    });
};

/** Not past the end (23:59:59 Dhaka) of the coupon's last day — the server's own rule. */
const runsToday = (expiresAt: string | Date) => {
    const day = formatDate(expiresAt);
    return Boolean(day) && Date.now() <= new Date(`${day}T23:59:59.999+06:00`).getTime();
};

/** Started: from 00:00 Dhaka of the start day (no start day = from when it was made). */
const hasStarted = (startDate?: string | Date | null) => {
    const day = startDate ? formatDate(startDate) : '';
    return !day || Date.now() >= new Date(`${day}T00:00:00.000+06:00`).getTime();
};

/** What the shop sees for a coupon today, by the same rules the checkout uses. */
const statusOf = (c: any): { label: string; cls: string } => {
    if (!c.isActive) return { label: 'Disabled', cls: 'bg-gray-100 text-gray-600' };
    if (!runsToday(c.expiresAt)) return { label: 'Expired', cls: 'bg-red-50 text-red-700' };
    if (!hasStarted(c.startDate)) return { label: 'Scheduled', cls: 'bg-blue-50 text-blue-700' };
    if (c.usageLimit && (c.usedCount || 0) >= c.usageLimit) return { label: 'Used up', cls: 'bg-amber-50 text-amber-700' };
    return { label: 'Active', cls: 'bg-green-50 text-green-700' };
};

/** Letters, digits, - and _ in capitals: what the customer types at checkout. */
const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);

// Multi-select like component for products/categories
const SelectionBox = ({
    label,
    items,
    selectedIds,
    onToggle,
    isLoading
}: {
    label: string,
    items: any[],
    selectedIds: string[],
    onToggle: (id: string) => void,
    isLoading: boolean
}) => {
    const [search, setSearch] = useState('');
    const filteredItems = items.filter(item =>
        (item.name || item.title || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="space-y-2 border border-gray-100 rounded-md p-3 bg-gray-50/30">
            <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-gray-500 uppercase">{label}</label>
                <span className="text-[10px] font-bold text-[var(--color-primary)] bg-[var(--color-primary-lightest)] px-2 py-0.5 rounded-full">
                    {selectedIds.length} Selected
                </span>
            </div>
            <div className="relative">
                <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                <input
                    type="text"
                    placeholder={`Search ${label.toLowerCase()}...`}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-gray-200 rounded outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                {isLoading ? (
                    <p className="text-[10px] text-gray-400 animate-pulse">Loading items...</p>
                ) : filteredItems.length === 0 ? (
                    <p className="text-[10px] text-gray-400 italic">No items found</p>
                ) : (
                    filteredItems.map(item => (
                        <label key={item._id} className="flex items-center gap-2 p-1.5 hover:bg-white rounded cursor-pointer transition-colors">
                            <input
                                type="checkbox"
                                checked={selectedIds.includes(item._id)}
                                onChange={() => onToggle(item._id)}
                                className="w-3.5 h-3.5 text-[var(--color-primary)] border-gray-300 rounded focus:ring-0"
                            />
                            <span className="text-xs text-gray-700 truncate">{item.name || item.title}</span>
                        </label>
                    ))
                )}
            </div>
        </div>
    );
};

// Modal Component for Create/Edit
const CouponModal = ({
    isOpen,
    onClose,
    onSubmit,
    editingCoupon,
    saving = false,
}: {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: any) => void;
    editingCoupon?: any;
    saving?: boolean;
}) => {
    const [formData, setFormData] = useState({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: '',
        maxDiscount: '',
        minPurchase: '',
        startDate: formatDate(new Date()),
        endDate: formatDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
        usageLimit: '',
        usagePerUser: '',
        applicableTo: 'all',
        specificProducts: [] as string[],
        specificCategories: [] as string[],
        specificSlugs: [] as string[],
        specificDivisions: [] as string[],
        isActive: true,
    });

    const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({ limit: 1000 });
    const { data: categoriesData, isLoading: isLoadingCategories } = useGetCategoriesQuery({ limit: 1000 });

    useEffect(() => {
        if (editingCoupon) {
            setFormData({
                code: editingCoupon.code || '',
                description: editingCoupon.description || '',
                discountType: editingCoupon.discountType || 'percentage',
                discountValue: editingCoupon.discountValue !== undefined && editingCoupon.discountValue !== null ? String(editingCoupon.discountValue) : '',
                maxDiscount: editingCoupon.maxDiscount ? String(editingCoupon.maxDiscount) : '',
                minPurchase: (editingCoupon.minOrderAmount ?? editingCoupon.minPurchase) ? String(editingCoupon.minOrderAmount ?? editingCoupon.minPurchase) : '',
                // No start day stays no start day (usable from when it was made).
                startDate: editingCoupon.startDate ? formatDate(editingCoupon.startDate) : '',
                endDate: editingCoupon.expiresAt ? formatDate(editingCoupon.expiresAt) : (editingCoupon.endDate ? formatDate(editingCoupon.endDate) : formatDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))),
                usageLimit: editingCoupon.usageLimit ? String(editingCoupon.usageLimit) : '',
                usagePerUser: editingCoupon.perUserLimit ? String(editingCoupon.perUserLimit) : '',
                applicableTo: editingCoupon.applicableTo || 'all',
                specificProducts: editingCoupon.specificProducts || [],
                specificCategories: editingCoupon.specificCategories || [],
                specificSlugs: editingCoupon.specificSlugs || [],
                specificDivisions: editingCoupon.specificDivisions || [],
                isActive: editingCoupon.isActive ?? true,
            });
        } else {
            setFormData({
                code: '',
                description: '',
                discountType: 'percentage',
                discountValue: '',
                maxDiscount: '',
                minPurchase: '',
                startDate: formatDate(new Date()),
                endDate: formatDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)),
                usageLimit: '',
                usagePerUser: '',
                applicableTo: 'all',
                specificProducts: [],
                specificCategories: [],
                specificSlugs: [],
                specificDivisions: [],
                isActive: true,
            });
        }
    }, [editingCoupon, isOpen]);

    if (!isOpen) return null;

    // Orders remember their coupon by its code: once used, the code stays.
    const codeLocked = Boolean(editingCoupon && (editingCoupon.usedCount || 0) > 0);

    const numericFields = ['discountValue', 'minPurchase', 'maxDiscount', 'usageLimit', 'usagePerUser'];

    const handleNumericKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key) ||
            e.ctrlKey || e.metaKey) {
            return;
        }
        if (!/^[0-9]$/.test(e.key)) {
            e.preventDefault();
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        let finalValue = value;
        if (name === 'code') finalValue = cleanCode(value);
        if (numericFields.includes(name)) {
            finalValue = value.replace(/[^0-9]/g, '');
            if (name === 'discountValue' && formData.discountType === 'percentage' && Number(finalValue) > 100) {
                finalValue = '100';
            }
        }
        setFormData(prev => {
            const next: any = { ...prev, [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : finalValue };
            if (name === 'discountType' && finalValue === 'percentage' && Number(next.discountValue) > 100) next.discountValue = '100';
            return next;
        });
    };

    const toggleItem = (listName: 'specificProducts' | 'specificCategories' | 'specificSlugs' | 'specificDivisions', id: string) => {
        setFormData(prev => ({
            ...prev,
            [listName]: prev[listName].includes(id)
                ? prev[listName].filter(i => i !== id)
                : [...prev[listName], id]
        }));
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-md w-full max-w-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
                <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                    <h3 className="font-bold text-gray-800 text-lg">{editingCoupon ? 'Edit' : 'Create'} Coupon</h3>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><FiX size={20} /></button>
                </div>
                <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Coupon Code</label>
                        <input
                            name="code"
                            type="text"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-bold uppercase disabled:bg-gray-100 disabled:text-gray-500"
                            placeholder="MEGA2024"
                            value={formData.code}
                            onChange={handleChange}
                            disabled={codeLocked}
                        />
                        <p className="text-[10px] text-gray-400 mt-1">
                            {codeLocked
                                ? 'This coupon is already on orders, so its code cannot change.'
                                : 'Letters, digits, - and _ only. Each code must be new.'}
                        </p>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Description</label>
                        <textarea
                            name="description"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium h-20 resize-none"
                            placeholder="Get 20% off on all items..."
                            value={formData.description}
                            onChange={handleChange}
                        />
                    </div>

                    {/* Applicability Selection */}
                    <div className="space-y-4 pt-2 border-t border-gray-100">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Apply Coupon To</label>
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    { id: 'all', label: 'Full Store', icon: FiPackage },
                                    { id: 'specific_products', label: 'Specific Products', icon: FiTag },
                                    { id: 'specific_categories', label: 'Specific Categories', icon: FiLayers },
                                ].map((option) => (
                                    <button
                                        key={option.id}
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, applicableTo: option.id }))}
                                        className={`flex flex-col items-center justify-center p-3 rounded-md border transition-all gap-2 ${formData.applicableTo === option.id
                                                ? 'bg-[var(--color-primary-lightest)] border-[var(--color-primary)] text-[var(--color-primary)] shadow-sm'
                                                : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                                            }`}
                                    >
                                        <option.icon size={18} />
                                        <span className="text-[10px] font-bold uppercase">{option.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Karmo's own website products (mattress, foam, pillows…) and the shop's other products are listed apart. */}
                        {formData.applicableTo === 'specific_products' && (
                            <div className="space-y-3">
                                <SelectionBox
                                    label="Website products"
                                    items={catalogueChoices()}
                                    selectedIds={formData.specificSlugs}
                                    onToggle={(id) => toggleItem('specificSlugs', id)}
                                    isLoading={false}
                                />
                                {(productsData?.data || []).length > 0 && (
                                    <SelectionBox
                                        label="Other products"
                                        items={productsData?.data || []}
                                        selectedIds={formData.specificProducts}
                                        onToggle={(id) => toggleItem('specificProducts', id)}
                                        isLoading={isLoadingProducts}
                                    />
                                )}
                            </div>
                        )}

                        {formData.applicableTo === 'specific_categories' && (
                            <div className="space-y-3">
                                <SelectionBox
                                    label="Divisions"
                                    items={COUPON_DIVISIONS}
                                    selectedIds={formData.specificDivisions}
                                    onToggle={(id) => toggleItem('specificDivisions', id)}
                                    isLoading={false}
                                />
                                {(categoriesData?.data || []).length > 0 && (
                                    <SelectionBox
                                        label="Other categories"
                                        items={categoriesData?.data || []}
                                        selectedIds={formData.specificCategories}
                                        onToggle={(id) => toggleItem('specificCategories', id)}
                                        isLoading={isLoadingCategories}
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Discount Type</label>
                            <select
                                name="discountType"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                value={formData.discountType}
                                onChange={handleChange}
                            >
                                <option value="percentage">Percentage (%)</option>
                                <option value="fixed">Fixed Amount (৳)</option>
                                <option value="free_shipping">Free Shipping</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Discount Value</label>
                            <input
                                name="discountValue"
                                type="text"
                                inputMode="numeric"
                                placeholder={formData.discountType === 'percentage' ? 'e.g. 20 (for 20%)' : 'e.g. 100'}
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium disabled:bg-gray-100 disabled:text-gray-400"
                                disabled={formData.discountType === 'free_shipping'}
                                value={formData.discountType === 'free_shipping' ? '' : formData.discountValue}
                                onChange={handleChange}
                                onKeyDown={handleNumericKeyDown}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Min Purchase (৳)</label>
                            <input
                                name="minPurchase"
                                type="text"
                                inputMode="numeric"
                                placeholder="e.g. 500 (optional)"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                value={formData.minPurchase}
                                onChange={handleChange}
                                onKeyDown={handleNumericKeyDown}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Max Discount (৳ - Percentage only)</label>
                            <input
                                name="maxDiscount"
                                type="text"
                                inputMode="numeric"
                                placeholder="e.g. 200 (optional)"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium disabled:bg-gray-100 disabled:text-gray-400"
                                disabled={formData.discountType !== 'percentage'}
                                value={formData.maxDiscount}
                                onChange={handleChange}
                                onKeyDown={handleNumericKeyDown}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Start Date (optional)</label>
                            <input
                                name="startDate"
                                type="date"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                value={formData.startDate}
                                onChange={handleChange}
                            />
                            <p className="text-[10px] text-gray-400 mt-1">From 00:00 of this day. Empty = from now.</p>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Last Day</label>
                            <input
                                name="endDate"
                                type="date"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                value={formData.endDate}
                                min={formData.startDate || undefined}
                                onChange={handleChange}
                            />
                            <p className="text-[10px] text-gray-400 mt-1">Works until 23:59 of this day.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Total Usage Limit</label>
                            <input
                                name="usageLimit"
                                type="text"
                                inputMode="numeric"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                placeholder="Leave empty for unlimited"
                                value={formData.usageLimit}
                                onChange={handleChange}
                                onKeyDown={handleNumericKeyDown}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase mb-1.5">Limit Per User</label>
                            <input
                                name="usagePerUser"
                                type="text"
                                inputMode="numeric"
                                placeholder="Leave empty for unlimited"
                                className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none font-medium"
                                value={formData.usagePerUser}
                                onChange={handleChange}
                                onKeyDown={handleNumericKeyDown}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                        <input
                            name="isActive"
                            type="checkbox"
                            id="isActive"
                            checked={formData.isActive}
                            onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                            className="w-4 h-4 text-[var(--color-primary)] rounded focus:ring-0"
                        />
                        <label htmlFor="isActive" className="text-sm font-semibold text-gray-700">Coupon is Active</label>
                    </div>
                </div>
                <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50/50">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-bold text-gray-500 hover:text-gray-700 transition-colors">Cancel</button>
                    <button
                        onClick={() => onSubmit(formData)}
                        disabled={saving}
                        className="px-6 py-2 bg-[var(--color-primary)] text-white rounded-md text-sm font-bold shadow-md hover:bg-[var(--color-primary-dark)] transition-all disabled:opacity-60"
                    >
                        {saving ? 'Saving…' : editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default function CouponsPage() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingCoupon, setEditingCoupon] = useState<any>(null);
    const [search, setSearch] = useState('');

    const { data: couponsData, isLoading, isFetching, isError, refetch } = useGetCouponsQuery(undefined);
    const [createCoupon, { isLoading: isCreating }] = useCreateCouponMutation();
    const [updateCoupon, { isLoading: isUpdating }] = useUpdateCouponMutation();
    const [deleteCoupon] = useDeleteCouponMutation();

    const handleCreate = () => {
        setEditingCoupon(null);
        setIsModalOpen(true);
    };

    const handleEdit = (coupon: any) => {
        setEditingCoupon(coupon);
        setIsModalOpen(true);
    };

    const handleDelete = async (coupon: any) => {
        const used = coupon.usedCount || 0;
        const msg = used > 0
            ? `Delete coupon ${coupon.code}? It is on ${used} order(s); those orders keep their discount. To only stop it, untick "Active" instead.`
            : `Delete coupon ${coupon.code}?`;
        if (!window.confirm(msg)) return;
        try {
            await deleteCoupon(coupon._id).unwrap();
            toast.success('Coupon deleted');
        } catch (err: any) {
            toast.error(err.data?.message || 'Delete failed');
        }
    };

    const toggleActive = async (coupon: any) => {
        try {
            await updateCoupon({ id: coupon._id, isActive: !coupon.isActive }).unwrap();
            toast.success(coupon.isActive ? `${coupon.code} turned off` : `${coupon.code} turned on`);
        } catch (err: any) {
            toast.error(err.data?.message || 'Could not change the coupon');
        }
    };

    const handleSubmit = async (data: any) => {
        // Map the form to the coupon model's actual fields.
        const payload: any = {
            code: cleanCode(data.code || ''),
            description: (data.description || '').trim(),
            discountType: data.discountType,
            discountValue: data.discountType === 'free_shipping' ? 0 : Number(data.discountValue) || 0,
            maxDiscount: data.discountType === 'percentage' ? (Number(data.maxDiscount) || null) : null,
            minOrderAmount: Number(data.minPurchase) || 0,
            expiresAt: data.endDate,
            isActive: data.isActive,
            // Applicability + per-user + start date (now honored server-side).
            applicableTo: data.applicableTo || 'all',
            specificProducts: data.applicableTo === 'specific_products' ? (data.specificProducts || []) : [],
            specificCategories: data.applicableTo === 'specific_categories' ? (data.specificCategories || []) : [],
            specificSlugs: data.applicableTo === 'specific_products' ? (data.specificSlugs || []) : [],
            specificDivisions: data.applicableTo === 'specific_categories' ? (data.specificDivisions || []) : [],
            // Empty = no limit (null clears a limit set before).
            usageLimit: Number(data.usageLimit) || null,
            perUserLimit: Number(data.usagePerUser) || null,
            startDate: data.startDate || null,
        };
        if (!payload.code) { toast.error('Enter a coupon code'); return; }
        if (payload.discountType === 'percentage' && (payload.discountValue < 1 || payload.discountValue > 100)) {
            toast.error('A percentage coupon needs a value from 1 to 100'); return;
        }
        if (payload.discountType === 'fixed' && payload.discountValue <= 0) {
            toast.error('A fixed coupon needs an amount above 0'); return;
        }
        if (!payload.expiresAt) { toast.error('Pick the last day of the coupon'); return; }
        if (payload.startDate && payload.startDate > payload.expiresAt) {
            toast.error('The last day cannot be before the start date'); return;
        }
        if (payload.applicableTo === 'specific_products' && !payload.specificSlugs.length && !payload.specificProducts.length) {
            toast.error('Pick at least one product for this coupon');
            return;
        }
        if (payload.applicableTo === 'specific_categories' && !payload.specificDivisions.length && !payload.specificCategories.length) {
            toast.error('Pick at least one division for this coupon');
            return;
        }
        try {
            if (editingCoupon) {
                await updateCoupon({ id: editingCoupon._id, ...payload }).unwrap();
                toast.success('Coupon updated');
            } else {
                await createCoupon(payload).unwrap();
                toast.success('Coupon created');
            }
            setIsModalOpen(false);
        } catch (err: any) {
            toast.error(err.data?.message || 'Action failed');
        }
    };

    const coupons = couponsData?.data || [];
    const filteredCoupons = coupons.filter((c: any) =>
        (c.code || '').toLowerCase().includes(search.toLowerCase()) ||
        (c.description || '').toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 tracking-tight">Coupons & Discounts</h1>
                    <p className="text-gray-500 mt-1">Manage promotional codes and special offers</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => refetch()}
                        className="px-4 py-2.5 bg-white border border-gray-200 rounded-md text-sm font-medium hover:bg-gray-50 flex items-center gap-2 transition-all shadow-sm"
                    >
                        <FiRefreshCw size={16} className={isFetching ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                    <button
                        onClick={handleCreate}
                        className="px-4 py-2.5 bg-[var(--color-primary)] text-white rounded-md text-sm font-semibold hover:bg-[var(--color-primary-dark)] flex items-center gap-2 transition-all shadow-sm"
                    >
                        <FiPlus size={16} />
                        Add Coupon
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-md border border-gray-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by code or name..."
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-md focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Coupons List */}
            <div className="bg-white rounded-md shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Coupon Details</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Discount</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Applicable To</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Validity</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {isLoading ? (
                                [...Array(5)].map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={5} className="px-6 py-4"><div className="h-12 bg-gray-100 rounded w-full"></div></td>
                                    </tr>
                                ))
                            ) : isError && !couponsData ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-red-600">
                                        Could not load the coupons. <button type="button" onClick={() => refetch()} className="font-medium text-[var(--color-primary)] underline">Try again</button>
                                    </td>
                                </tr>
                            ) : filteredCoupons.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-500">{search ? 'No coupon matches this search.' : 'No coupons yet.'}</td>
                                </tr>
                            ) : (
                                filteredCoupons.map((coupon: any) => (
                                    <tr key={coupon._id} className="hover:bg-gray-50/50">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-md bg-[var(--color-primary-lightest)] flex items-center justify-center text-[var(--color-primary)]">
                                                    <FiTag size={20} />
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-gray-800 uppercase tracking-wide">{coupon.code}</p>
                                                    <p className="text-xs text-gray-500">{coupon.description}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-bold text-emerald-600 flex items-center gap-1">
                                                    {coupon.discountType === 'percentage' ? <><FiPercent size={14} /> {coupon.discountValue}%</>
                                                        : coupon.discountType === 'free_shipping' ? <><FiTruck size={14} /> Free Shipping</>
                                                        : <>৳{coupon.discountValue}</>}
                                                </span>
                                                <span className="text-[10px] text-gray-400 mt-0.5">Min. Order: ৳{coupon.minOrderAmount ?? coupon.minPurchase ?? 0}</span>
                                                <span className="text-[10px] text-gray-400">Used {coupon.usedCount || 0}{coupon.usageLimit ? ` of ${coupon.usageLimit}` : ''}{coupon.perUserLimit ? ` · ${coupon.perUserLimit} per customer` : ''}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                {coupon.applicableTo === 'specific_products' ? (
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1.5">
                                                        <FiTag className="text-purple-500" size={12} /> {(coupon.specificProducts?.length || 0) + (coupon.specificSlugs?.length || 0)} Product{((coupon.specificProducts?.length || 0) + (coupon.specificSlugs?.length || 0)) !== 1 ? 's' : ''}
                                                    </span>
                                                ) : coupon.applicableTo === 'specific_categories' ? (
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1.5">
                                                        <FiLayers className="text-amber-500" size={12} /> {[...(coupon.specificDivisions || []).map((d: string) => COUPON_DIVISIONS.find((x) => x._id === d)?.name || d), ...((coupon.specificCategories?.length || 0) ? [`${coupon.specificCategories.length} other`] : [])].join(', ') || '0 Categories'}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1.5">
                                                        <FiPackage className="text-blue-500" size={12} /> All Products
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col text-xs text-gray-600 gap-1">
                                                {coupon.startDate && (
                                                    <p className="text-[10px] text-gray-400 leading-none">From {displayDate(coupon.startDate)}</p>
                                                )}
                                                <p className="flex items-center gap-1.5 font-medium leading-none"><FiCalendar size={12} className="text-gray-400" /> Until {displayDate(coupon.expiresAt)}</p>
                                                <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase w-fit mt-1 ${statusOf(coupon).cls}`}>
                                                    {statusOf(coupon).label}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => toggleActive(coupon)}
                                                    title={coupon.isActive ? 'Turn off' : 'Turn on'}
                                                    className={`p-2 rounded-md border border-gray-100 bg-gray-50 transition-colors ${coupon.isActive ? 'text-green-600 hover:text-gray-500' : 'text-gray-400 hover:text-green-600'}`}
                                                >
                                                    {coupon.isActive ? <FiToggleRight size={16} /> : <FiToggleLeft size={16} />}
                                                </button>
                                                <button
                                                    onClick={() => handleEdit(coupon)}
                                                    title="Edit"
                                                    className="p-2 text-gray-400 hover:text-blue-500 bg-gray-50 rounded-md border border-gray-100 transition-colors"
                                                >
                                                    <FiEdit2 size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(coupon)}
                                                    title="Delete"
                                                    className="p-2 text-gray-400 hover:text-red-500 bg-gray-50 rounded-md border border-gray-100 transition-colors"
                                                >
                                                    <FiTrash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <CouponModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleSubmit}
                editingCoupon={editingCoupon}
                saving={isCreating || isUpdating}
            />

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(0,0,0,0.1);
                    border-radius: 10px;
                }
            `}</style>
        </div>
    );
}
