import React from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';

const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary', // 'primary' | 'danger'
  loading = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div
        role="dialog"
        aria-modal="true"
        className="bg-white border border-[#E8EDF2] rounded-lg shadow-lg w-full max-w-md p-6"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E8EDF2]">
          <div className="flex items-center gap-2.5">
            {variant === 'danger' ? (
              <div className="w-9 h-9 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-[#C62828]">
                <AlertTriangle className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-[#1D5D91]">
                <HelpCircle className="w-5 h-5" />
              </div>
            )}
            <h3 className="text-base font-bold text-[#123B63]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#64748B] hover:text-[#263445] p-1"
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#263445] leading-relaxed my-4">{message}</p>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E8EDF2]">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="btn-gov-secondary px-4 py-2 text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm ${
              variant === 'danger' ? 'btn-gov-danger' : 'btn-gov-primary'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
