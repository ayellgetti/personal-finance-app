/** @vitest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toLocalDateKey } from "@/lib/crm/display";
import TravelEnquiry from "./TravelEnquiry";

// The form rejects past dates, so pick trip dates relative to today instead of hard-coding them.
function localDateInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

const submitPublicEnquiry = vi.fn();

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() } }));

vi.mock("@/lib/crm/remote", () => ({
  submitPublicEnquiry: (...args: unknown[]) => submitPublicEnquiry(...args),
}));

describe("Travel public enquiry form", () => {
  beforeEach(() => {
    submitPublicEnquiry.mockReset();
  });
  it("renders the standalone form without asking for a login", () => {
    render(<TravelEnquiry />);
    expect(screen.getByRole("heading", { name: /Quick Travel Enquiry/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit enquiry" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it("submits a public travel enquiry payload", async () => {
    const departureDate = localDateInDays(30);
    const returnDate = localDateInDays(37);
    submitPublicEnquiry.mockResolvedValue(undefined);
    render(<TravelEnquiry />);

    fireEvent.change(screen.getByLabelText(/Customer name/), { target: { value: "Amit Patel" } });
    fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: "9123456780" } });
    fireEvent.change(screen.getByLabelText(/Trip type/), { target: { value: "Honeymoon" } });
    fireEvent.change(screen.getByLabelText(/^Destination/), { target: { value: "Kerala" } });
    fireEvent.change(screen.getByLabelText(/Departure date/), { target: { value: departureDate } });
    fireEvent.change(screen.getByLabelText(/Return date/), { target: { value: returnDate } });
    fireEvent.change(screen.getByLabelText(/Number of travelers/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/How did they find us/), { target: { value: "Instagram" } });
    fireEvent.change(screen.getByLabelText(/^Notes$/), { target: { value: "Prefer houseboat one night" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit enquiry" }));

    await waitFor(() => {
      expect(submitPublicEnquiry).toHaveBeenCalledWith({
        kind: "travel",
        name: "Amit Patel",
        mobile: "9123456780",
        tripType: "Honeymoon",
        destination: "Kerala",
        departureDate,
        returnDate,
        travelerCount: 2,
        source: "Instagram",
        notes: "Prefer houseboat one night",
      });
    });
  });

  it("rejects a departure date before today", async () => {
    render(<TravelEnquiry />);
    fireEvent.change(screen.getByLabelText(/Customer name/), { target: { value: "Amit Patel" } });
    fireEvent.change(screen.getByLabelText(/Phone number/), { target: { value: "9123456780" } });
    fireEvent.change(screen.getByLabelText(/Trip type/), { target: { value: "Honeymoon" } });
    fireEvent.change(screen.getByLabelText(/^Destination/), { target: { value: "Kerala" } });
    fireEvent.change(screen.getByLabelText(/Departure date/), { target: { value: "2020-01-01" } });
    fireEvent.change(screen.getByLabelText(/Number of travelers/), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText(/How did they find us/), { target: { value: "Instagram" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit enquiry" }));

    expect(await screen.findByText("Departure date must be today or in the future")).toBeInTheDocument();
    expect(submitPublicEnquiry).not.toHaveBeenCalled();
  });
});
