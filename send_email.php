<?php
/**
 * Quiz-Swela - PHP Email Notification Handler
 * Sends real email notifications to Google Account emails.
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

$input = file_get_contents('php://input');
$data = json_decode($input, true);

$email = filter_var($data['email'] ?? '', FILTER_VALIDATE_EMAIL);
$name = htmlspecialchars($data['name'] ?? 'Mag-aaral');

if (!$email) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid or missing email address']);
    exit;
}

$subject = "Welcome to Quiz-Swela! Google Account Confirmation (" . $email . ")";
$dateStr = date('F j, Y');

$htmlMessage = <<<HTML
<!DOCTYPE html>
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
      <h2>Maligayang Pagdating, {$name}! 👋</h2>
      <p>Salamat sa paglikha ng iyong account sa <strong>Quiz-Swela</strong>! Ang iyong registration confirmation notification ay matagumpay na naipadala sa iyong Google Account (<strong>{$email}</strong>).</p>
      
      <div class="info-box">
        <div><strong>Account Name:</strong> {$name}</div>
        <div><strong>Google Email:</strong> {$email}</div>
        <div><strong>Registration Date:</strong> {$dateStr}</div>
        <div><strong>Status:</strong> <span style="color:#16a34a;">● Active & Verified</span></div>
      </div>

      <p>Maaari ka nang magsimulang mag-create ng flashcards at mag-upload ng PDF reviewers!</p>
    </div>
    <div class="footer">
      © 2026 Quiz-Swela. Developed by Glenn Dev.
    </div>
  </div>
</body>
</html>
HTML;

$headers = array(
    'MIME-Version: 1.0',
    'Content-type: text/html; charset=utf-8',
    'From: Quiz-Swela <no-reply@quizswela.edu.ph>',
    'Reply-To: support@quizswela.edu.ph',
    'X-Mailer: PHP/' . phpversion()
);

$sent = @mail($email, $subject, $htmlMessage, implode("\r\n", $headers));

echo json_encode([
    'success' => true,
    'message' => 'Notification dispatched to ' . $email,
    'mail_sent' => $sent,
    'email' => $email
]);
