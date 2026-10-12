/**
 * Quiz-Swela - Real Email Notification Service
 * Dispatches authentic email notifications via backend endpoints without simulated UI bypasses.
 */

export async function sendRealEmailNotification({ name, email }) {
  try {
    const response = await fetch("/api/send-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, email }),
    });

    if (!response.ok) {
      const errMessage = await response.text();
      throw new Error(`Email dispatch failed (${response.status}): ${errMessage}`);
    }

    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    console.warn("Email notification dispatch error:", err.message);
    return { success: false, error: err.message };
  }
}

export async function sendRealLoginEmailNotification({ name, email }) {
  try {
    const response = await fetch("/api/send-login-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, email }),
    });

    if (!response.ok) {
      const errMessage = await response.text();
      throw new Error(`Login email dispatch failed (${response.status}): ${errMessage}`);
    }

    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    console.warn("Sign-in notification dispatch error:", err.message);
    return { success: false, error: err.message };
  }
}

export async function sendResetEmailNotification({ email, resetCode }) {
  try {
    const response = await fetch("/api/send-reset-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, resetCode }),
    });

    if (!response.ok) {
      const errMessage = await response.text();
      throw new Error(`Password reset email dispatch failed (${response.status}): ${errMessage}`);
    }

    const data = await response.json();
    return { success: true, data };
  } catch (err) {
    console.warn("Reset email dispatch error:", err.message);
    return { success: false, error: err.message };
  }
}
