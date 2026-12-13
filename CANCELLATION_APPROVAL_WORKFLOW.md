# Veterinarian Cancellation Approval Workflow

## Veterinarian
- Open **Appointments** (`/vet-appointments`).
- For a confirmed appointment, choose **Request Cancellation** and provide a reason.
- The appointment remains **CONFIRMED** while the request is pending.
- Use the **CANCELLATION REQUESTS** filter to find pending requests.
- If the administrator rejects the request, the appointment remains active and the veterinarian sees the rejection status and any administrator note.
- If the administrator approves the request, the appointment status becomes **CANCELLED**.

## Administrator
- Open **Depts & Approvals** (`/admin-approvals`).
- Review the **Veterinarian Cancellation Requests** section at the top of the page.
- Approve or reject each request. Approval cancels the appointment and releases its reserved slot. Rejection leaves the appointment active.
- The same decision controls are also available under **All Bookings** (`/admin-bookings`).

## Server-side protection
The provider booking-status endpoint rejects direct `CANCELLED` transitions. A provider must use the cancellation-request endpoint, and only the admin review endpoint can approve the cancellation.

## Notes
- Only **CONFIRMED** appointments can be submitted for cancellation approval. Pending appointments can still be accepted or declined; declining a pending booking is not the cancellation workflow.
- The existing payment implementation and payment page were retained unchanged in this update.
