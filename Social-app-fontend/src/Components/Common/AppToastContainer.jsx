import React from "react";
import { ToastContainer, cssTransition } from "react-toastify";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

const igToastTransition = cssTransition({
  enter: "ig-toast-enter",
  exit: "ig-toast-exit",
  collapseDuration: 150,
});

export function ToastStatusIcon({ type }) {
  switch (type) {
    case "error":
      return (
        <AlertCircle
          size={16}
          strokeWidth={1.75}
          className="text-ig-like"
          aria-hidden="true"
        />
      );
    case "success":
      return (
        <CheckCircle2
          size={16}
          strokeWidth={1.75}
          className="text-ig-text"
          aria-hidden="true"
        />
      );
    case "info":
      return (
        <Info
          size={16}
          strokeWidth={1.75}
          className="text-ig-accent"
          aria-hidden="true"
        />
      );
    case "warning":
      return (
        <AlertTriangle
          size={16}
          strokeWidth={1.75}
          className="text-ig-muted"
          aria-hidden="true"
        />
      );
    default:
      return null;
  }
}

export function ToastCloseButton({ closeToast }) {
  return (
    <button
      type="button"
      onClick={closeToast}
      aria-label="Đóng thông báo"
      className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ig-faint transition-colors duration-120 hover:bg-ig-raised hover:text-ig-text"
    >
      <X size={14} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

const AppToastContainer = () => {
  return (
    <ToastContainer
      position="top-center"
      autoClose={3500}
      limit={3}
      newestOnTop
      hideProgressBar
      closeOnClick
      pauseOnHover
      draggable={false}
      theme="dark"
      transition={igToastTransition}
      icon={({ type }) => <ToastStatusIcon type={type} />}
      closeButton={({ closeToast }) => (
        <ToastCloseButton closeToast={closeToast} />
      )}
      className="ig-toast-container"
      toastClassName="ig-toast-item"
    />
  );
};

export default AppToastContainer;
