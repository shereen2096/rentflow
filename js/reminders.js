// RentFlow Notification & Reminder Engine
// Integrates EmailJS and WhatsApp Business API endpoints (with click-to-chat fallbacks).

import { logActivity } from './db.js';

// Load notification configurations from local settings
function getReminderConfig() {
  const defaults = {
    emailJsPublicKey: "",
    emailJsServiceId: "",
    emailJsTemplateId: "",
    whatsappWebhookUrl: "", // Custom WhatsApp API webhook for automated triggers
    enabledReminders: {
      days5Before: true,
      days2Before: true,
      onDueDate: true,
      overdue: true
    }
  };
  
  const saved = localStorage.getItem('rentflow_reminder_settings');
  return saved ? JSON.parse(saved) : defaults;
}

// Global function to save reminder settings
window.saveReminderSettings = (settings) => {
  localStorage.setItem('rentflow_reminder_settings', JSON.stringify(settings));
  return true;
};

// Compile standard message template
function composeReminderMessage(tenantName, amount, dueDate, currency = "₹") {
  return `Dear ${tenantName},\n\nYour monthly rent of ${currency}${amount} is due on ${dueDate}.\n\nPlease make the payment on time.\n\nThank you.\n- RentFlow Management`;
}

// Send Email reminder using EmailJS
export async function sendEmailReminder(tenant, amount, billingMonth) {
  const config = getReminderConfig();
  const dueDateStr = `${tenant.rentDueDate}th of ${billingMonth}`;
  const messageText = composeReminderMessage(tenant.fullName, amount, dueDateStr);
  
  console.log(`[Email Engine] Compiling email for ${tenant.fullName} (${tenant.email})`);
  
  // Verify EmailJS is initialized
  if (config.emailJsPublicKey && config.emailJsServiceId && config.emailJsTemplateId) {
    try {
      // Lazy load EmailJS SDK
      if (!window.emailjs) {
        await import("https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js");
        window.emailjs.init(config.emailJsPublicKey);
      }
      
      const response = await window.emailjs.send(
        config.emailJsServiceId,
        config.emailJsTemplateId,
        {
          to_name: tenant.fullName,
          to_email: tenant.email,
          rent_amount: amount,
          due_date: dueDateStr,
          message: messageText
        }
      );
      
      await logActivity("Email Sent", `Successfully sent due reminder to ${tenant.fullName} (${tenant.email}). Status: ${response.status}`);
      return { success: true, method: 'emailjs' };
    } catch (err) {
      console.error("EmailJS sending failed:", err);
      await logActivity("Email Failed", `Failed to send EmailJS to ${tenant.fullName}. Error: ${err.message}`);
      return { success: false, error: err.message };
    }
  } else {
    // Simulated Email logger in local mode
    console.log(`%c[Mock Email Log]%c To: ${tenant.fullName} <${tenant.email}>\nBody:\n${messageText}`, "color: #00bcd4; font-weight: bold", "color: inherit");
    await logActivity("Email Triggered (Mock)", `Simulated due reminder email to ${tenant.fullName} (Rent: ₹${amount})`);
    return { success: true, method: 'mock' };
  }
}

// Trigger WhatsApp reminder
export async function sendWhatsAppReminder(tenant, amount, billingMonth) {
  const config = getReminderConfig();
  const dueDateStr = `${tenant.rentDueDate}th of ${billingMonth}`;
  const messageText = composeReminderMessage(tenant.fullName, amount, dueDateStr);
  
  console.log(`[WhatsApp Engine] Preparing message for ${tenant.fullName} (${tenant.whatsapp})`);
  
  // Format mobile numbers (remove spaces, dashes, ensure country code)
  let cleanPhone = tenant.whatsapp.replace(/[^0-9]/g, "");
  if (cleanPhone.length === 10) {
    cleanPhone = "91" + cleanPhone; // Fallback default to Indian country code if 10 digit
  }
  
  // Option 1: Automated Webhook API
  if (config.whatsappWebhookUrl) {
    try {
      const response = await fetch(config.whatsappWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          message: messageText,
          tenantName: tenant.fullName,
          amount: amount,
          dueDate: dueDateStr
        })
      });
      
      if (response.ok) {
        await logActivity("WhatsApp Sent", `Automated message dispatched to ${tenant.fullName}`);
        return { success: true, method: 'webhook' };
      } else {
        throw new Error(`HTTP Code ${response.status}`);
      }
    } catch (err) {
      console.warn("WhatsApp Webhook Dispatch failed, falling back to Link opening:", err);
    }
  }
  
  // Option 2: Admin Direct Click-to-Chat Link (Fallback)
  const encodedText = encodeURIComponent(messageText);
  const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
  
  // Open in new tab for manual confirmation
  window.open(waUrl, '_blank');
  
  await logActivity("WhatsApp URL Opened", `WhatsApp click-to-chat window popped open for ${tenant.fullName}`);
  return { success: true, method: 'click_to_chat' };
}
