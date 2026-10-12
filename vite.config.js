import { defineConfig, loadEnv } from "vite";
import nodemailer from "nodemailer";

function emailApiPlugin(env = {}) {
  let cachedTransporter = null;

  async function getTransporter() {
    if (cachedTransporter) return cachedTransporter;

    const gmailUser = env.GMAIL_USER || process.env.GMAIL_USER;
    const gmailPass = env.GMAIL_APP_PASS || process.env.GMAIL_APP_PASS;

    if (gmailUser && gmailPass) {
      console.log(`[EMAIL SERVICE] Using Gmail SMTP for real delivery: ${gmailUser}`);
      cachedTransporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
      });
    } else {
      try {
        const testAccount = await nodemailer.createTestAccount();
        cachedTransporter = nodemailer.createTransport({
          host: "smtp.ethereal.email",
          port: 587,
          secure: false,
          auth: {
            user: testAccount.user,
            pass: testAccount.pass,
          },
        });
        console.log(`[EMAIL SERVICE] Ethereal SMTP test account initialized: ${testAccount.user}`);
      } catch (e) {
        console.warn("[EMAIL SERVICE] Using fallback JSON transport:", e.message);
        cachedTransporter = nodemailer.createTransport({
          jsonTransport: true,
        });
      }
    }
    return cachedTransporter;
  }

  return {
    name: "email-api-plugin",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        // Welcome Email Endpoint
        if (req.url === "/api/send-email" && req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk.toString();
          });

          req.on("end", async () => {
            try {
              const data = JSON.parse(body || "{}");
              const { name, email } = data;

              if (!email) {
                res.statusCode = 400;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Email is required" }));
              }

              console.log(`\n[EMAIL SERVICE] Triggering welcome email to: ${email}`);

              const displayName = name || email.split("@")[0];
              const dateStr = new Date().toLocaleDateString("en-PH", {
                month: "long",
                day: "numeric",
                year: "numeric",
              });

              const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: sans-serif; background-color: #f4f6fb; padding: 20px; }
    .card { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #4255ff, #6b7cff); padding: 30px; text-align: center; color: #fff; }
    .content { padding: 30px; color: #334155; line-height: 1.6; }
    .badge { background: #e8f0fe; color: #1a73e8; padding: 6px 14px; border-radius: 20px; font-weight: bold; font-size: 12px; display: inline-block; margin-top: 10px; }
    .info-box { background: #f8fafc; border-left: 4px solid #4255ff; padding: 16px; border-radius: 8px; margin: 20px 0; }
    .btn { display: inline-block; background: #4255ff; color: #fff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: bold; margin-top: 15px; }
    .footer { text-align: center; padding: 20px; background: #f8fafc; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1 style="margin:0;">Quiz-Swela</h1>
      <p style="margin:4px 0 0 0; opacity:0.9;">Ang Iyong Makabagong Swela sa Pag-aaral</p>
      <div class="badge">✓ Verified Google Account Link</div>
    </div>
    <div class="content">
      <h2>Maligayang Pagdating, ${displayName}! 👋</h2>
      <p>Salamat sa paglikha ng iyong account sa <strong>Quiz-Swela</strong>! Ang iyong registration confirmation notification ay matagumpay na naipadala sa iyong Google Account (<strong>${email}</strong>).</p>
      
      <div class="info-box">
        <div><strong>Account Name:</strong> ${displayName}</div>
        <div><strong>Google Email:</strong> ${email}</div>
        <div><strong>Registration Date:</strong> ${dateStr}</div>
        <div><strong>Status:</strong> <span style="color:#16a34a;">● Active & Verified</span></div>
      </div>

      <p>Maaari ka nang magsimulang mag-create ng flashcards at mag-upload ng PDF reviewers!</p>
      <div style="text-align: center;">
        <a href="http://localhost:5173" class="btn">Mag-aral Na sa Quiz-Swela →</a>
      </div>
    </div>
    <div class="footer">
      © 2026 Quiz-Swela. Developed by Glenn Dev.
    </div>
  </div>
</body>
</html>`;

              let previewUrl = null;
              try {
                const transporter = await getTransporter();
                const info = await transporter.sendMail({
                  from: '"Quiz-Swela App" <no-reply@quizswela.edu.ph>',
                  to: email,
                  subject: `Welcome to Quiz-Swela! Google Account Confirmation (${email})`,
                  html: htmlContent,
                });
                console.log(`[EMAIL SERVICE] Email dispatched to ${email}! ID: ${info.messageId}`);
                previewUrl = nodemailer.getTestMessageUrl(info);
                if (previewUrl) console.log(`[EMAIL SERVICE] Ethereal Preview URL: ${previewUrl}`);
              } catch (sendErr) {
                console.warn(`[EMAIL SERVICE] Direct delivery notice: ${sendErr.message}`);
              }

              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  success: true,
                  message: `Email notification processed for ${email}`,
                  previewUrl: previewUrl,
                  timestamp: new Date().toISOString(),
                })
              );
            } catch (err) {
              console.error("[EMAIL SERVICE ERROR]:", err);
              if (!res.headersSent) {
                res.statusCode = 500;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify({ error: err.message || "Failed to process email" }));
              }
            }
          });
          return;
        }

        // Password Reset Email Endpoint
        if (req.url === "/api/send-reset-email" && req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk.toString();
          });

          req.on("end", async () => {
            try {
              const data = JSON.parse(body || "{}");
              const { email, resetCode } = data;

              if (!email) {
                res.statusCode = 400;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Email is required" }));
              }

              console.log(`\n[EMAIL SERVICE] Triggering password reset email to: ${email}`);

              const code = resetCode || Math.floor(100000 + Math.random() * 900000).toString();

              const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: sans-serif; background-color: #f4f6fb; padding: 20px; }
    .card { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #ef4444, #f97316); padding: 30px; text-align: center; color: #fff; }
    .content { padding: 30px; color: #334155; line-height: 1.6; }
    .code-box { background: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }
    .code { font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #ef4444; }
    .btn { display: inline-block; background: #ef4444; color: #fff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: bold; margin-top: 15px; }
    .footer { text-align: center; padding: 20px; background: #f8fafc; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1 style="margin:0;">Quiz-Swela</h1>
      <p style="margin:4px 0 0 0; opacity:0.9;">Password Reset Request</p>
    </div>
    <div class="content">
      <h2>Nakalimutan ang Password? 🔒</h2>
      <p>Nakatanggap kami ng kahilingan na i-reset ang password para sa iyong Quiz-Swela account (<strong>${email}</strong>).</p>
      
      <p>Gamitin ang Security Verification Code na ito upang baguhin ang iyong password:</p>
      
      <div class="code-box">
        <div style="font-size:12px; font-weight:bold; color:#64748b; text-transform:uppercase; margin-bottom:6px;">Verification Code</div>
        <div class="code">${code}</div>
      </div>

      <p style="font-size:13px; color:#64748b;">Kung hindi mo hiniling ang pag-reset ng password, maaari mong balewalain ang email na ito.</p>
    </div>
    <div class="footer">
      © 2026 Quiz-Swela. Developed by Glenn Dev.
    </div>
  </div>
</body>
</html>`;

              let previewUrl = null;
              try {
                const transporter = await getTransporter();
                const info = await transporter.sendMail({
                  from: '"Quiz-Swela Security" <security@quizswela.edu.ph>',
                  to: email,
                  subject: `Reset Your Quiz-Swela Password (Verification Code: ${code})`,
                  html: htmlContent,
                });
                console.log(`[EMAIL SERVICE] Password Reset Email dispatched to ${email}! ID: ${info.messageId}`);
                previewUrl = nodemailer.getTestMessageUrl(info);
              } catch (sendErr) {
                console.warn(`[EMAIL SERVICE] Reset send notice: ${sendErr.message}`);
              }

              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  success: true,
                  message: `Password reset instructions sent to ${email}`,
                  resetCode: code,
                  previewUrl: previewUrl,
                  timestamp: new Date().toISOString(),
                })
              );
            } catch (err) {
              console.error("[RESET EMAIL ERROR]:", err);
              if (!res.headersSent) {
                res.statusCode = 500;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify({ error: err.message || "Failed to process password reset" }));
              }
            }
          });
          return;
        }

        // Login Notification Email Endpoint
        if (req.url === "/api/send-login-email" && req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk.toString();
          });

          req.on("end", async () => {
            try {
              const data = JSON.parse(body || "{}");
              const { name, email } = data;

              if (!email) {
                res.statusCode = 400;
                res.setHeader("Content-Type", "application/json");
                return res.end(JSON.stringify({ error: "Email is required" }));
              }

              console.log(`\n[EMAIL SERVICE] Triggering Google Sign-In email alert to: ${email}`);

              const displayName = name || email.split("@")[0];
              const dateStr = new Date().toLocaleString("en-PH", {
                month: "long",
                day: "numeric",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              });

              const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: sans-serif; background-color: #f4f6fb; padding: 20px; }
    .card { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
    .header { background: linear-gradient(135deg, #10b981, #3b82f6); padding: 30px; text-align: center; color: #fff; }
    .content { padding: 30px; color: #334155; line-height: 1.6; }
    .badge { background: #ecfdf5; color: #059669; padding: 6px 14px; border-radius: 20px; font-weight: bold; font-size: 12px; display: inline-block; margin-top: 10px; }
    .info-box { background: #f8fafc; border-left: 4px solid #10b981; padding: 16px; border-radius: 8px; margin: 20px 0; }
    .btn { display: inline-block; background: #10b981; color: #fff !important; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: bold; margin-top: 15px; }
    .footer { text-align: center; padding: 20px; background: #f8fafc; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1 style="margin:0;">Quiz-Swela</h1>
      <p style="margin:4px 0 0 0; opacity:0.9;">Google Account Sign-In Alert</p>
      <div class="badge">✓ Verified Google Account Sign-In</div>
    </div>
    <div class="content">
      <h2>Magandang Araw, ${displayName}! 🔔</h2>
      <p>Matagumpay kang nakapag-sign in sa <strong>Quiz-Swela</strong> gamit ang iyong Google Account (<strong>${email}</strong>).</p>
      
      <div class="info-box">
        <div><strong>Account Name:</strong> ${displayName}</div>
        <div><strong>Google Email:</strong> ${email}</div>
        <div><strong>Sign-In Time:</strong> ${dateStr}</div>
        <div><strong>Status:</strong> <span style="color:#10b981;">● Successful & Authorized</span></div>
      </div>

      <div style="text-align: center;">
        <a href="http://localhost:5173" class="btn">Mag-patuloy sa Pag-aaral →</a>
      </div>
    </div>
    <div class="footer">
      © 2026 Quiz-Swela. Developed by Glenn Dev.
    </div>
  </div>
</body>
</html>`;

              let previewUrl = null;
              try {
                const transporter = await getTransporter();
                const info = await transporter.sendMail({
                  from: '"Quiz-Swela Security" <security@quizswela.edu.ph>',
                  to: email,
                  subject: `Security Alert: New Sign-in to Quiz-Swela (${email})`,
                  html: htmlContent,
                });
                console.log(`[EMAIL SERVICE] Google Sign-In email dispatched to ${email}! ID: ${info.messageId}`);
                previewUrl = nodemailer.getTestMessageUrl(info);
              } catch (sendErr) {
                console.warn(`[EMAIL SERVICE] Sign-In email notice: ${sendErr.message}`);
              }

              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(
                JSON.stringify({
                  success: true,
                  message: `Sign-in notification sent to ${email}`,
                  previewUrl: previewUrl,
                  timestamp: new Date().toISOString(),
                })
              );
            } catch (err) {
              console.error("[LOGIN EMAIL ERROR]:", err);
              if (!res.headersSent) {
                res.statusCode = 500;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify({ error: err.message || "Failed to process login email" }));
              }
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    root: ".",
    server: {
      port: 5173,
      strictPort: true,
      host: true,
    },
    plugins: [emailApiPlugin(env)],
  };
});

