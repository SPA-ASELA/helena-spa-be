const nodemailer = require('nodemailer');
const { Resend } = require('resend');
const config = require('../config/config');
const logger = require('../config/logger');

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

let resendClient = null;
if (config.email.resendApiKey) {
  resendClient = new Resend(config.email.resendApiKey);
}

const hasSmtpConfig = !!(
  config.email.smtp &&
  config.email.smtp.host &&
  config.email.smtp.auth &&
  config.email.smtp.auth.user
);
const transport = hasSmtpConfig ? nodemailer.createTransport(config.email.smtp) : null;

/* istanbul ignore next */
if (config.env !== 'test') {
  if (resendClient) {
    logger.info('Email service configured with Resend');
  } else if (transport) {
    transport
      .verify()
      .then(() => logger.info('Connected to SMTP email server'))
      .catch((err) =>
        logger.warn(
          `Unable to connect to SMTP email server (${err.code || 'ERROR'}: ${err.message}). Check SMTP options in .env`
        )
      );
  } else {
    logger.warn('No email provider configured (set RESEND_API_KEY or SMTP_* in .env)');
  }
}

const sendEmail = async (to, subject, text, html) => {
  if (!to) {
    logger.warn(`Skipping email "${subject}" — no recipient specified.`);
    return false;
  }

  if (resendClient) {
    const result = await resendClient.emails.send({
      from: config.email.from,
      to,
      subject,
      text,
      html: html || undefined,
    });
    if (result && result.error) {
      throw new Error(result.error.message || 'Resend email failed');
    }
    return true;
  }

  if (transport) {
    await transport.sendMail({
      from: config.email.from,
      to,
      subject,
      text,
      html: html || undefined,
    });
    return true;
  }

  logger.warn(`Email not sent (no provider configured): to=${to}, subject="${subject}"`);
  return false;
};

const wrapHtml = (title, bodyHtml) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #FFF8E7; border: 1px solid #FAE3C6; border-radius: 8px;">
    <h2 style="color: #703E00; margin-top: 0;">${escapeHtml(title)}</h2>
    <div style="color: #333; line-height: 1.6; font-size: 15px;">
      ${bodyHtml}
    </div>
    <hr style="border: none; border-top: 1px solid #FAE3C6; margin: 24px 0 12px;" />
    <p style="color: #703E00; font-size: 12px; margin: 0;">Helena Spa, Ella, Sri Lanka &mdash; <a href="${escapeHtml(
      config.frontendUrl
    )}" style="color: #D17B0D;">helenaspa.lk</a></p>
  </div>
`;

const sendResetPasswordEmail = async (to, token) => {
  const subject = 'Reset your Helena Spa password';
  const resetPasswordUrl = `${config.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const text = `Hello,\n\nTo reset your password, visit: ${resetPasswordUrl}\n\nThis link expires shortly. If you did not request this, you can safely ignore this email.`;
  const html = wrapHtml(
    'Reset your password',
    `<p>We received a request to reset your Helena Spa account password.</p>
     <p><a href="${escapeHtml(
       resetPasswordUrl
     )}" style="display:inline-block;padding:10px 20px;background:#EE8E15;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold;">Reset Password</a></p>
     <p style="font-size:13px;color:#666;">Or copy this link: ${escapeHtml(resetPasswordUrl)}</p>
     <p>If you did not request a password reset, you can ignore this email.</p>`
  );
  return sendEmail(to, subject, text, html);
};

const sendVerificationEmail = async (to, token) => {
  const subject = 'Verify your Helena Spa email address';
  const verificationEmailUrl = `${config.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const text = `Welcome to Helena Spa!\n\nPlease verify your email by visiting: ${verificationEmailUrl}\n\nIf you did not create an account, you can ignore this email.`;
  const html = wrapHtml(
    'Verify your email',
    `<p>Welcome to Helena Spa! Please confirm your email address so you can write and submit blog posts.</p>
     <p><a href="${escapeHtml(
       verificationEmailUrl
     )}" style="display:inline-block;padding:10px 20px;background:#EE8E15;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold;">Verify Email</a></p>
     <p style="font-size:13px;color:#666;">Or copy this link: ${escapeHtml(verificationEmailUrl)}</p>`
  );
  return sendEmail(to, subject, text, html);
};

const sendAdminNewSubmissionEmail = async ({ postTitle, authorName, authorEmail, isRevision = false }) => {
  const adminTo = config.adminNotificationEmail || config.email.from;
  if (!adminTo) return false;
  const kind = isRevision ? 'revised blog post' : 'new blog post';
  const subject = `[Helena Spa] ${isRevision ? 'Revision' : 'New Post'} Pending Approval: ${postTitle}`;
  const adminUrl = `${config.frontendUrl}/admin`;
  const text = `A ${kind} is waiting for your review.\n\nTitle: ${postTitle}\nAuthor: ${authorName} (${authorEmail})\n\nReview in admin panel: ${adminUrl}`;
  const html = wrapHtml(
    isRevision ? 'Blog revision pending review' : 'New blog post pending review',
    `<p>A ${escapeHtml(kind)} has been submitted and is waiting for approval.</p>
     <ul>
       <li><strong>Title:</strong> ${escapeHtml(postTitle)}</li>
       <li><strong>Author:</strong> ${escapeHtml(authorName)} (${escapeHtml(authorEmail)})</li>
     </ul>
     <p><a href="${escapeHtml(
       adminUrl
     )}" style="display:inline-block;padding:10px 20px;background:#703E00;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold;">Open Admin Panel</a></p>`
  );
  return sendEmail(adminTo, subject, text, html);
};

const sendAuthorDecisionEmail = async ({ to, authorName, postTitle, slug, decision, reason = '', isRevision = false }) => {
  const approved = decision === 'approved';
  const kind = isRevision ? 'revision to your post' : 'blog post';
  const subject = approved
    ? `Your Helena Spa ${isRevision ? 'revision' : 'post'} was approved: ${postTitle}`
    : `Update on your Helena Spa ${isRevision ? 'revision' : 'post'}: ${postTitle}`;
  const targetUrl = approved && slug ? `${config.frontendUrl}/blog/${slug}` : `${config.frontendUrl}/profile`;

  const text = approved
    ? `Hi ${
        authorName || 'there'
      },\n\nGreat news! Your ${kind} "${postTitle}" has been approved and is now live at:\n${targetUrl}`
    : `Hi ${authorName || 'there'},\n\nYour ${kind} "${postTitle}" was not approved this time.\n${
        reason ? `Reason: ${reason}\n` : ''
      }\nYou can edit and resubmit it from your profile dashboard: ${targetUrl}`;

  const html = wrapHtml(
    approved ? 'Your post is live!' : 'Post needs changes',
    approved
      ? `<p>Hi ${escapeHtml(authorName || 'there')},</p>
         <p>Great news! Your ${escapeHtml(kind)} <strong>${escapeHtml(
          postTitle
        )}</strong> has been approved and is now live on Helena Spa.</p>
         <p><a href="${escapeHtml(
           targetUrl
         )}" style="display:inline-block;padding:10px 20px;background:#EE8E15;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold;">View Post</a></p>`
      : `<p>Hi ${escapeHtml(authorName || 'there')},</p>
         <p>Thank you for submitting your ${escapeHtml(kind)} <strong>${escapeHtml(
          postTitle
        )}</strong>. It was not approved this time.</p>
         ${
           reason
             ? `<p style="padding:12px;background:#fff;border-left:4px solid #CB3F59;"><strong>Reason:</strong> ${escapeHtml(
                 reason
               )}</p>`
             : ''
         }
         <p>You can edit and resubmit it from your dashboard.</p>
         <p><a href="${escapeHtml(
           targetUrl
         )}" style="display:inline-block;padding:10px 20px;background:#703E00;color:#fff;text-decoration:none;border-radius:6px;font-weight:bold;">Go to Dashboard</a></p>`
  );
  return sendEmail(to, subject, text, html);
};

module.exports = {
  transport,
  sendEmail,
  sendResetPasswordEmail,
  sendVerificationEmail,
  sendAdminNewSubmissionEmail,
  sendAuthorDecisionEmail,
};
