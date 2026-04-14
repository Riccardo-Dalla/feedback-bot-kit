'use strict';

var chunkAOOYC4LV_js = require('./chunk-AOOYC4LV.js');
var chunk6MQEI2DS_js = require('./chunk-6MQEI2DS.js');
var chunkNKYDZYSJ_js = require('./chunk-NKYDZYSJ.js');
var react = require('react');
var reactDom = require('react-dom');
var jsxRuntime = require('react/jsx-runtime');

var defaultCategories = [
  { value: "bug", label: "Bug", emoji: "\u{1F41B}" },
  { value: "enhancement", label: "Enhancement", emoji: "\u2728" },
  { value: "question", label: "Question", emoji: "\u2753" }
];
function FeedbackButton({
  apiEndpoint = "/api/feedback",
  position = "bottom-right",
  buttonLabel = "Feedback",
  categories = defaultCategories,
  enableScreenshots = true,
  onSubmit,
  onError,
  className
}) {
  const [isOpen, setIsOpen] = react.useState(false);
  const [isSubmitting, setIsSubmitting] = react.useState(false);
  const [category, setCategory] = react.useState("");
  const [description, setDescription] = react.useState("");
  const [screenshot, setScreenshot] = react.useState(null);
  const [mounted, setMounted] = react.useState(false);
  react.useEffect(() => {
    setMounted(true);
  }, []);
  const captureScreenshot = react.useCallback(async () => {
    if (!enableScreenshots) return;
    try {
      const { domToBlob } = await import('modern-screenshot');
      const blob = await domToBlob(document.documentElement, {
        filter: (el) => {
          if (el instanceof Element) {
            return !el.hasAttribute("data-feedback-ui");
          }
          return true;
        }
      });
      if (blob) {
        const reader = new FileReader();
        reader.onloadend = () => setScreenshot(reader.result);
        reader.readAsDataURL(blob);
      }
    } catch (err) {
      console.warn("Screenshot capture failed:", err);
    }
  }, [enableScreenshots]);
  const handleOpen = () => {
    setIsOpen(true);
    captureScreenshot();
  };
  const handleClose = () => {
    setIsOpen(false);
    setCategory("");
    setDescription("");
    setScreenshot(null);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!category || !description) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          description,
          screenshot,
          pageUrl: window.location.href
        })
      });
      if (!res.ok) throw new Error("Failed to submit feedback");
      const data = await res.json();
      onSubmit?.({ category, description, screenshotUrl: data.screenshotUrl });
      handleClose();
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error("Unknown error"));
    } finally {
      setIsSubmitting(false);
    }
  };
  const positionClasses = {
    "bottom-right": "bottom-4 right-4",
    "bottom-left": "bottom-4 left-4",
    "top-right": "top-4 right-4",
    "top-left": "top-4 left-4"
  };
  const button = /* @__PURE__ */ jsxRuntime.jsx(
    "button",
    {
      onClick: handleOpen,
      "data-feedback-ui": true,
      className: `fixed ${positionClasses[position]} z-50 px-4 py-2 bg-blue-600 text-white rounded-lg shadow-lg hover:bg-blue-700 transition-colors ${className || ""}`,
      children: buttonLabel
    }
  );
  const modal = isOpen && /* @__PURE__ */ jsxRuntime.jsx(
    "div",
    {
      "data-feedback-ui": true,
      className: "fixed inset-0 z-50 flex items-center justify-center bg-black/50",
      onClick: handleClose,
      children: /* @__PURE__ */ jsxRuntime.jsxs(
        "div",
        {
          className: "bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md mx-4",
          onClick: (e) => e.stopPropagation(),
          children: [
            /* @__PURE__ */ jsxRuntime.jsx("h2", { className: "text-lg font-semibold mb-4 text-gray-900 dark:text-white", children: "Send Feedback" }),
            /* @__PURE__ */ jsxRuntime.jsxs("form", { onSubmit: handleSubmit, children: [
              /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mb-4", children: [
                /* @__PURE__ */ jsxRuntime.jsx("label", { className: "block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300", children: "Type" }),
                /* @__PURE__ */ jsxRuntime.jsx("div", { className: "flex gap-2", children: categories.map((cat) => /* @__PURE__ */ jsxRuntime.jsxs(
                  "button",
                  {
                    type: "button",
                    onClick: () => setCategory(cat.value),
                    className: `flex-1 py-2 px-3 rounded-lg border transition-colors ${category === cat.value ? "border-blue-500 bg-blue-50 dark:bg-blue-900/30" : "border-gray-300 dark:border-gray-600 hover:border-gray-400"}`,
                    children: [
                      cat.emoji && /* @__PURE__ */ jsxRuntime.jsx("span", { className: "mr-1", children: cat.emoji }),
                      cat.label
                    ]
                  },
                  cat.value
                )) })
              ] }),
              /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mb-4", children: [
                /* @__PURE__ */ jsxRuntime.jsx("label", { className: "block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300", children: "Description" }),
                /* @__PURE__ */ jsxRuntime.jsx(
                  "textarea",
                  {
                    value: description,
                    onChange: (e) => setDescription(e.target.value),
                    placeholder: "Describe your feedback...",
                    rows: 4,
                    className: "w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white",
                    required: true
                  }
                )
              ] }),
              enableScreenshots && screenshot && /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "mb-4", children: [
                /* @__PURE__ */ jsxRuntime.jsx("label", { className: "block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300", children: "Screenshot" }),
                /* @__PURE__ */ jsxRuntime.jsx(
                  "img",
                  {
                    src: screenshot,
                    alt: "Screenshot",
                    className: "w-full rounded-lg border border-gray-300 dark:border-gray-600"
                  }
                )
              ] }),
              /* @__PURE__ */ jsxRuntime.jsxs("div", { className: "flex gap-2", children: [
                /* @__PURE__ */ jsxRuntime.jsx(
                  "button",
                  {
                    type: "button",
                    onClick: handleClose,
                    className: "flex-1 py-2 px-4 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors",
                    children: "Cancel"
                  }
                ),
                /* @__PURE__ */ jsxRuntime.jsx(
                  "button",
                  {
                    type: "submit",
                    disabled: isSubmitting || !category || !description,
                    className: "flex-1 py-2 px-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors",
                    children: isSubmitting ? "Sending..." : "Send"
                  }
                )
              ] })
            ] })
          ]
        }
      )
    }
  );
  if (!mounted) return null;
  return /* @__PURE__ */ jsxRuntime.jsxs(jsxRuntime.Fragment, { children: [
    reactDom.createPortal(button, document.body),
    modal && reactDom.createPortal(modal, document.body)
  ] });
}

Object.defineProperty(exports, "createFeedback", {
  enumerable: true,
  get: function () { return chunkAOOYC4LV_js.createFeedback; }
});
Object.defineProperty(exports, "feedbackHandler", {
  enumerable: true,
  get: function () { return chunkAOOYC4LV_js.POST; }
});
Object.defineProperty(exports, "feedbackStatusHandler", {
  enumerable: true,
  get: function () { return chunkAOOYC4LV_js.GET; }
});
Object.defineProperty(exports, "telegramWebhookHandler", {
  enumerable: true,
  get: function () { return chunk6MQEI2DS_js.POST; }
});
Object.defineProperty(exports, "telegramWebhookSetup", {
  enumerable: true,
  get: function () { return chunk6MQEI2DS_js.GET; }
});
Object.defineProperty(exports, "closeGitHubIssue", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.closeGitHubIssue; }
});
Object.defineProperty(exports, "createGitHubIssue", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.createGitHubIssue; }
});
Object.defineProperty(exports, "downloadTelegramFile", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.downloadTelegramFile; }
});
Object.defineProperty(exports, "getConfig", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.getConfig; }
});
Object.defineProperty(exports, "listGitHubIssues", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.listGitHubIssues; }
});
Object.defineProperty(exports, "sendTelegramNotification", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.sendTelegramNotification; }
});
Object.defineProperty(exports, "triggerAgent", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.triggerAgent; }
});
Object.defineProperty(exports, "triggerGitHubAction", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.triggerGitHubAction; }
});
Object.defineProperty(exports, "uploadScreenshot", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.uploadScreenshot; }
});
Object.defineProperty(exports, "uploadScreenshotFromDataUrl", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.uploadScreenshotFromDataUrl; }
});
Object.defineProperty(exports, "validateConfig", {
  enumerable: true,
  get: function () { return chunkNKYDZYSJ_js.validateConfig; }
});
exports.FeedbackButton = FeedbackButton;
