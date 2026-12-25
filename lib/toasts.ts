"use client";

import { toast } from "react-toastify";
import { getUserFriendlyErrorMessage } from "@/lib/error-messages";

export function showErrorToast(error: unknown) {
  const message = getUserFriendlyErrorMessage(error);
  toast.error(message, { toastId: `application-error:${message}` });
  return message;
}

export function showSuccessToast(message: string, toastId = message) {
  toast.success(message, { toastId: `application-success:${toastId}` });
}

export function showInfoToast(message: string, toastId = message) {
  toast.info(message, { toastId: `application-info:${toastId}` });
}

export function showWarningToast(message: string, toastId = message) {
  toast.warning(message, { toastId: `application-warning:${toastId}` });
}
