import { beforeEach, describe, expect, it, vi } from "vitest";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: { error: toastError } }));

import { showErrorToast } from "@/lib/toasts";
import { toastContainerProps } from "@/lib/toast-config";

describe("application toasts", () => {
  beforeEach(() => toastError.mockClear());

  it("uses the same stable toast id for repeated normalized errors", () => {
    showErrorToast("INTERNAL_SERVER_ERROR");
    showErrorToast("INTERNAL_SERVER_ERROR");

    expect(toastError).toHaveBeenCalledTimes(2);
    expect(toastError.mock.calls[0][1]).toEqual(toastError.mock.calls[1][1]);
    expect(toastError.mock.calls[0][1]).toMatchObject({ toastId: expect.stringContaining("application-error:") });
    expect(toastError.mock.calls[0][0]).toContain("دوباره تلاش کنید");
  });

  it("configures a capped RTL toast container", () => {
    expect(toastContainerProps).toMatchObject({ rtl: true, position: "top-left", limit: 4 });
  });
});
