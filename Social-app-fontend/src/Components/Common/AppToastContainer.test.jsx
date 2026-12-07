import React from "react";
import "@testing-library/jest-dom";
import { act, render, screen, waitFor } from "@testing-library/react";
import { toast } from "react-toastify";
import AppToastContainer from "./AppToastContainer";

describe("AppToastContainer", () => {
  afterEach(() => {
    act(() => {
      toast.dismiss();
    });
  });

  it("renders error toast with true-black styling, outline icon, hidden progress bar, and close button", async () => {
    render(<AppToastContainer />);

    act(() => {
      toast.error("Email hoặc mật khẩu không đúng");
    });

    const alert = await screen.findByText("Email hoặc mật khẩu không đúng");
    expect(alert).toBeInTheDocument();

    const toastEl = alert.closest(".ig-toast-item");
    expect(toastEl).not.toBeNull();

    const progressWrp = toastEl.querySelector(".Toastify__progress-bar--wrp");
    expect(progressWrp).toHaveAttribute("data-hidden", "true");

    const closeBtn = screen.getByRole("button", { name: "Đóng thông báo" });
    expect(closeBtn).toBeInTheDocument();

    const errorIcon = toastEl.querySelector("svg.text-ig-like");
    expect(errorIcon).not.toBeNull();
  });

  it("renders success and info icons using palette tokens", async () => {
    render(<AppToastContainer />);

    act(() => {
      toast.success("Đã lưu thay đổi");
      toast.info("Thông tin mới");
    });

    await waitFor(() => {
      expect(screen.getByText("Đã lưu thay đổi")).toBeInTheDocument();
      expect(screen.getByText("Thông tin mới")).toBeInTheDocument();
    });

    const successToast = screen
      .getByText("Đã lưu thay đổi")
      .closest(".ig-toast-item");
    const infoToast = screen
      .getByText("Thông tin mới")
      .closest(".ig-toast-item");

    expect(successToast.querySelector("svg.text-ig-text")).not.toBeNull();
    expect(infoToast.querySelector("svg.text-ig-accent")).not.toBeNull();
  });
});
