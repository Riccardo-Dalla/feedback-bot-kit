'use client';

import { useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface FeedbackButtonProps {
  apiEndpoint?: string;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  buttonLabel?: string;
  categories?: { value: string; label: string; emoji?: string }[];
  enableScreenshots?: boolean;
  onSubmit?: (data: { category: string; description: string; screenshotUrl?: string }) => void;
  onError?: (error: Error) => void;
  className?: string;
}

const defaultCategories = [
  { value: 'bug', label: 'Bug', emoji: '🐛' },
  { value: 'enhancement', label: 'Enhancement', emoji: '✨' },
  { value: 'question', label: 'Question', emoji: '❓' },
];

export function FeedbackButton({
  apiEndpoint = '/api/feedback',
  position = 'bottom-right',
  buttonLabel = 'Feedback',
  categories = defaultCategories,
  enableScreenshots = true,
  onSubmit,
  onError,
  className,
}: FeedbackButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const captureScreenshot = useCallback(async () => {
    if (!enableScreenshots) return;
    
    try {
      const { domToBlob } = await import('modern-screenshot');
      const blob = await domToBlob(document.documentElement, {
        filter: (el: Node) => {
          if (el instanceof Element) {
            return !el.hasAttribute('data-feedback-ui');
          }
          return true;
        },
      });
      
      if (blob) {
        const reader = new FileReader();
        reader.onloadend = () => setScreenshot(reader.result as string);
        reader.readAsDataURL(blob);
      }
    } catch (err) {
      console.warn('Screenshot capture failed:', err);
    }
  }, [enableScreenshots]);

  const handleOpen = () => {
    setIsOpen(true);
    captureScreenshot();
  };

  const handleClose = () => {
    setIsOpen(false);
    setCategory('');
    setDescription('');
    setScreenshot(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || !description) return;

    setIsSubmitting(true);
    
    try {
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          description,
          screenshot,
          pageUrl: window.location.href,
        }),
      });

      if (!res.ok) throw new Error('Failed to submit feedback');

      const data = await res.json();
      onSubmit?.({ category, description, screenshotUrl: data.screenshotUrl });
      handleClose();
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const positionClasses = {
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
  };

  const button = (
    <button
      onClick={handleOpen}
      data-feedback-ui
      className={`fixed ${positionClasses[position]} z-50 px-4 py-2 bg-blue-600 text-white rounded-lg shadow-lg hover:bg-blue-700 transition-colors ${className || ''}`}
    >
      {buttonLabel}
    </button>
  );

  const modal = isOpen && (
    <div
      data-feedback-ui
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={handleClose}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
          Send Feedback
        </h2>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              Type
            </label>
            <div className="flex gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`flex-1 py-2 px-3 rounded-lg border transition-colors ${
                    category === cat.value
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30'
                      : 'border-gray-300 dark:border-gray-600 hover:border-gray-400'
                  }`}
                >
                  {cat.emoji && <span className="mr-1">{cat.emoji}</span>}
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your feedback..."
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              required
            />
          </div>

          {enableScreenshots && screenshot && (
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
                Screenshot
              </label>
              <img
                src={screenshot}
                alt="Screenshot"
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600"
              />
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !category || !description}
              className="flex-1 py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? 'Sending...' : 'Send'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (!mounted) return null;

  return (
    <>
      {createPortal(button, document.body)}
      {modal && createPortal(modal, document.body)}
    </>
  );
}
