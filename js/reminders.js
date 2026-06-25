// RentFlow Notification & Reminder Engine (Non-Module Global Version)
// Integrates EmailJS and WhatsApp Business API endpoints.

(function() {
  function getReminderConfig() {
    const defaults = {
      emailJsPublicKey: "",
      emailJsServiceId: "",
      emailJsTemplateId: "",
      whatsappWebhookUrl: "",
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

  window.saveReminderSettings = (settings) => {
    localStorage.setItem('rentflow_reminder_settings', JSON.stringify(settings));
    return true;
  };

  function composeReminderMessage(tenantName, amount, dueDate, currency = "₹") {
    return `Dear ${tenantName},\n\nYour monthly rent of ${currency}${amount} is due on ${dueDate}.\n\nPlease make the payment on time.\n\nThank you.\n- RentFlow Management`;
  }

  async function sendEmailReminder(tenant, amount, billingMonth) {
    const config = getReminderConfig();
    const dueDateStr = `${tenant.rentDueDate}th of ${billingMonth}`;
    const messageText = composeReminderMessage(tenant.fullName, amount, dueDateStr);
    
    if (config.emailJsPublicKey && config.emailJsServiceId && config.emailJsTemplateId) {
      try {
        if (!window.emailjs) {
          // Dynamically load Script tag to prevent imports
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
            script.onload = () => {
              window.emailjs.init(config.emailJsPublicKey);
              resolve();
            };
            script.onerror = reject;
            document.head.appendChild(script);
          });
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
        
        await window.RentFlowDb.logActivity("Email Sent", `Successfully sent due reminder to ${tenant.fullName} (${tenant.email}). Status: ${response.status}`);
        return { success: true };
      } catch (err) {
        console.error("EmailJS sending failed:", err);
        await window.RentFlowDb.logActivity("Email Failed", `Failed to send EmailJS to ${tenant.fullName}. Error: ${err.message}`);
        return { success: false, error: err.message };
      }
    } else {
      console.log(`%c[Mock Email Log]%c To: ${tenant.fullName} <${tenant.email}>\nBody:\n${messageText}`, "color: #00bcd4; font-weight: bold", "color: inherit");
      await window.RentFlowDb.logActivity("Email Triggered (Mock)", `Simulated due reminder email to ${tenant.fullName} (Rent: ₹${amount})`);
      return { success: true };
    }
  }

  async function sendWhatsAppReminder(tenant, amount, billingMonth) {
    const config = getReminderConfig();
    const dueDateStr = `${tenant.rentDueDate}th of ${billingMonth}`;
    const messageText = composeReminderMessage(tenant.fullName, amount, dueDateStr);
    
    let cleanPhone = tenant.whatsapp.replace(/[^0-9]/g, "");
    if (cleanPhone.length === 10) {
      cleanPhone = "91" + cleanPhone;
    }
    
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
          await window.RentFlowDb.logActivity("WhatsApp Sent", `Automated message dispatched to ${tenant.fullName}`);
          return { success: true };
        }
      } catch (err) {
        console.warn("WhatsApp Webhook Dispatch failed, falling back to Link opening:", err);
      }
    }
    
    const encodedText = encodeURIComponent(messageText);
    const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
    window.open(waUrl, '_blank');
    
    await window.RentFlowDb.logActivity("WhatsApp URL Opened", `WhatsApp click-to-chat window popped open for ${tenant.fullName}`);
    return { success: true };
  }

  // Export to global namespace
  window.RentFlowReminders = {
    sendEmailReminder,
    sendWhatsAppReminder
  };
})();
