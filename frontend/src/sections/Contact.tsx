import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MapPin,
  Send,
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../components/icons/SocialIcons';
import { usePortfolioData } from '../context/PortfolioDataContext';
import { buildApiUrl } from '../api/apiClient';

const DEFAULT_RECIPIENT_EMAIL = 'chaitanyaanmulwar1702@gmail.com';

interface ContactProps {
  onShowToast?: (message: string, type?: 'success' | 'info') => void;
}

export const Contact: React.FC<ContactProps> = ({ onShowToast }) => {
  const { profile, socialLinks } = usePortfolioData();
  const recipientEmail = profile?.email?.trim() || DEFAULT_RECIPIENT_EMAIL;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [copied, setCopied] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const github =
    socialLinks.find((item) => item.platform.toLowerCase() === 'github')?.url || '#';

  const linkedin =
    socialLinks.find((item) => item.platform.toLowerCase() === 'linkedin')?.url || '#';

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(recipientEmail);

      setCopied(true);

      if (onShowToast) {
        onShowToast(
          `Copied ${recipientEmail} to clipboard!`,
          'success'
        );
      }

      setTimeout(() => setCopied(false), 2500);
    } catch (error) {
      console.error('Unable to copy email:', error);
    }
  };

  const buildMailtoHref = () => {
    const subject = encodeURIComponent(
      formData.subject.trim() || `Portfolio Inquiry from ${formData.name.trim() || 'Visitor'}`
    );
    const body = encodeURIComponent(
      `Hi Chaitanya,\n\n${formData.message.trim()}\n\nFrom: ${formData.name.trim()} (${formData.email.trim()})`
    );
    return `mailto:${recipientEmail}?subject=${subject}&body=${body}`;
  };

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Please enter your name';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Please enter your email address';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.message.trim()) {
      newErrors.message = 'Please enter a message';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (isSending || !validate()) {
      return;
    }

    setIsSending(true);
    setSubmitStatus(null);

    const payload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      subject:
        formData.subject.trim() ||
        `Portfolio Inquiry from ${formData.name.trim()}`,
      message: formData.message.trim(),
    };

    const emailJsServiceId = (import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined)?.trim();
    const emailJsTemplateId = (import.meta.env.VITE_EMAILJS_TEMPLATE_ID as string | undefined)?.trim();
    const emailJsPublicKey = (import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined)?.trim();

    const hasValidEmailJs =
      Boolean(emailJsServiceId && emailJsTemplateId && emailJsPublicKey) &&
      emailJsTemplateId !== 'your_template_id' &&
      emailJsPublicKey !== 'your_public_key';

    try {
      let delivered = false;
      let savedToDb = false;
      let failureMessage: string | null = null;

      // 1. Send via EmailJS first when configured (fast, works even if backend is offline/sleeping)
      if (hasValidEmailJs) {
        try {
          const ejRes = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              service_id: emailJsServiceId,
              template_id: emailJsTemplateId,
              user_id: emailJsPublicKey,
              template_params: {
                name: payload.name,
                from_name: payload.name,
                email: payload.email,
                from_email: payload.email,
                reply_to: payload.email,
                to_email: recipientEmail,
                title: payload.subject,
                subject: payload.subject,
                message: payload.message,
                time: new Date().toLocaleString(),
              },
            }),
          });

          if (ejRes.ok) {
            delivered = true;
          } else {
            const ejErr = await ejRes.text().catch(() => '');
            if (ejErr) failureMessage = ejErr;
          }
        } catch {
          // Fall back to backend /api/contact if EmailJS request failed
        }
      }

      // 2. Fallback to backend /api/contact (persists in DB & sends via SMTP/Resend if configured)
      if (!delivered) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 20000);
          const backendRes = await fetch(buildApiUrl('/api/contact'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const backendJson = await backendRes.json().catch(() => null);
          if (backendRes.ok && backendJson?.success) {
            delivered = true;
          } else if (backendJson) {
            savedToDb = Boolean(backendJson.savedToDb);
            if (!failureMessage && typeof backendJson.message === 'string') {
              failureMessage = backendJson.message;
            }
          }
        } catch {
          // Backend offline/unreachable
        }
      }

      if (delivered) {
        setFormData({
          name: '',
          email: '',
          subject: '',
          message: '',
        });

        setSubmitStatus({
          type: 'success',
          text: `Your message has been sent to ${recipientEmail}. Thank you for reaching out!`,
        });

        if (onShowToast) {
          onShowToast(`Message sent to ${recipientEmail}!`, 'success');
        }
      } else if (savedToDb) {
        setFormData({
          name: '',
          email: '',
          subject: '',
          message: '',
        });
        setSubmitStatus({
          type: 'error',
          text: 'Your message was saved to the portfolio database, but server SMTP/Resend email delivery is not configured yet. Please use your email app below.',
        });
      } else {
        setSubmitStatus({
          type: 'error',
          text:
            failureMessage ||
            'Unable to send automated email right now. Please use your email app below.',
        });
      }
    } catch {
      setSubmitStatus({
        type: 'error',
        text: 'Network error while sending message. Please check your connection or use your email app below.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (errors[field]) {
      setErrors((previous) => ({
        ...previous,
        [field]: '',
      }));
    }

    if (submitStatus) {
      setSubmitStatus(null);
    }
  };

  return (
    <section
      id="contact"
      className="relative overflow-hidden bg-slate-50 dark:bg-[#12161b] py-24 transition-colors duration-200"
    >
      {/* Background grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.02]"
        style={{
          backgroundImage:
            'linear-gradient(#8b949e 1px, transparent 1px), linear-gradient(90deg, #8b949e 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section heading */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-16"
        >
          <div className="mb-4 flex items-center gap-3">
            <span className="h-px w-10 bg-[#d6a83a]" />

            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b48316] dark:text-[#d6a83a]">
              Contact
            </span>
          </div>

          <h2 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-[#f4f5f6] sm:text-5xl">
            Let's talk.
          </h2>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-600 dark:text-[#8f99a5] sm:text-base">
            Have a project, opportunity, or idea worth discussing?
            Drop me a message and let's start a conversation.
          </p>
        </motion.div>

        {/* Main contact layout */}
        <div className="grid grid-cols-1 border-y border-slate-200 dark:border-[#303841] lg:grid-cols-12">
          {/* Left information */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="border-b border-slate-200 dark:border-[#303841] py-10 lg:col-span-5 lg:border-b-0 lg:border-r lg:pr-12"
          >
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#b48316] dark:text-[#d6a83a]" />

              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-600 dark:text-[#aeb6c0]">
                Get in touch
              </span>
            </div>

            <h3 className="mt-7 max-w-md text-2xl font-semibold leading-tight text-slate-900 dark:text-[#f4f5f6] sm:text-3xl">
              Have something in mind?
            </h3>

            <p className="mt-5 max-w-md text-sm leading-7 text-slate-600 dark:text-[#7f8995]">
              Whether it's a development project, collaboration,
              internship opportunity, or simply a conversation about
              technology, feel free to reach out.
            </p>

            {/* Email */}
            <div className="mt-10">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-[#69737e]">
                Email
              </p>

              <div className="mt-3 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-[#303841] pb-4">
                <a
                  href={`mailto:${recipientEmail}`}
                  className="min-w-0 truncate text-sm font-medium text-slate-900 transition-colors hover:text-[#b48316] dark:text-[#f4f5f6] dark:hover:text-[#d6a83a]"
                >
                  {recipientEmail}
                </a>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-slate-600 dark:text-[#8f99a5] transition-colors hover:text-[#b48316] dark:hover:text-[#d6a83a]"
                  aria-label="Copy email address"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#d6a83a]" />
                      <span className="text-[#b48316] dark:text-[#d6a83a]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Location */}
            <div className="mt-7 flex items-start gap-4">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#b48316] dark:text-[#d6a83a]" />

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-[#69737e]">
                  Location
                </p>

                <p className="mt-2 text-sm text-slate-700 dark:text-[#aeb6c0]">
                  {profile?.location}
                </p>
              </div>
            </div>

            {/* Status */}
            <div className="mt-6 flex items-start gap-4">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#d6a83a]" />

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-[#69737e]">
                  Current status
                </p>

                <p className="mt-2 text-sm text-slate-700 dark:text-[#aeb6c0]">
                  {profile?.status || profile?.shortBio}
                </p>
              </div>
            </div>

            {/* Social links */}
            <div className="mt-10 border-t border-slate-200 dark:border-[#303841] pt-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-[#69737e]">
                Elsewhere
              </p>

              <div className="mt-5 flex flex-wrap gap-6">
                <a
                  href={github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 text-sm text-slate-600 dark:text-[#aeb6c0] transition-colors hover:text-slate-950 dark:hover:text-[#f4f5f6]"
                >
                  <GithubIcon className="h-4 w-4" />

                  <span>GitHub</span>

                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#69737e] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#b48316] dark:group-hover:text-[#d6a83a]" />
                </a>

                <a
                  href={linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 text-sm text-slate-600 dark:text-[#aeb6c0] transition-colors hover:text-slate-950 dark:hover:text-[#f4f5f6]"
                >
                  <LinkedinIcon className="h-4 w-4" />

                  <span>LinkedIn</span>

                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#69737e] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#b48316] dark:group-hover:text-[#d6a83a]" />
                </a>
              </div>
            </div>
          </motion.div>

          {/* Form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="py-10 lg:col-span-7 lg:pl-12"
          >
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#b48316] dark:text-[#d6a83a]">
                Send a message
              </p>

              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-[#7f8995]">
                Fill in the details below to send an email directly to{' '}
                <span className="font-medium text-slate-800 dark:text-[#d2d7dc]">
                  {recipientEmail}
                </span>
                .
              </p>
            </div>

            {submitStatus && (
              <div
                role="alert"
                className={`mb-6 flex items-start gap-3 border px-4 py-3.5 text-xs leading-relaxed ${
                  submitStatus.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'border-red-500/30 bg-red-50 text-red-800 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300'
                }`}
              >
                {submitStatus.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
                )}
                <div className="space-y-2">
                  <p>{submitStatus.text}</p>
                  {submitStatus.type === 'error' && (
                    <a
                      href={buildMailtoHref()}
                      className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      Open in email app instead
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name + Email */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-2 block text-xs font-medium text-slate-700 dark:text-[#aeb6c0]"
                  >
                    Your Name <span className="text-[#d6a83a]">*</span>
                  </label>

                  <input
                    id="contact-name"
                    type="text"
                    value={formData.name}
                    onChange={(event) =>
                      handleChange('name', event.target.value)
                    }
                    placeholder="Your name"
                    className="w-full border-b border-slate-300 dark:border-[#3a424b] bg-transparent px-0 py-3 text-sm text-slate-900 dark:text-[#f4f5f6] placeholder-slate-400 dark:placeholder-[#59636e] outline-none transition-colors focus:border-[#d6a83a]"
                  />

                  {errors.name && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
                      <AlertCircle className="h-3 w-3" />
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-2 block text-xs font-medium text-slate-700 dark:text-[#aeb6c0]"
                  >
                    Your Email <span className="text-[#d6a83a]">*</span>
                  </label>

                  <input
                    id="contact-email"
                    type="email"
                    value={formData.email}
                    onChange={(event) =>
                      handleChange('email', event.target.value)
                    }
                    placeholder="you@example.com"
                    className="w-full border-b border-slate-300 dark:border-[#3a424b] bg-transparent px-0 py-3 text-sm text-slate-900 dark:text-[#f4f5f6] placeholder-slate-400 dark:placeholder-[#59636e] outline-none transition-colors focus:border-[#d6a83a]"
                  />

                  {errors.email && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
                      <AlertCircle className="h-3 w-3" />
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Subject */}
              <div>
                <label
                  htmlFor="contact-subject"
                  className="mb-2 block text-xs font-medium text-slate-700 dark:text-[#aeb6c0]"
                >
                  Subject
                </label>

                <input
                  id="contact-subject"
                  type="text"
                  value={formData.subject}
                  onChange={(event) =>
                    handleChange('subject', event.target.value)
                  }
                  placeholder="What would you like to discuss?"
                  className="w-full border-b border-slate-300 dark:border-[#3a424b] bg-transparent px-0 py-3 text-sm text-slate-900 dark:text-[#f4f5f6] placeholder-slate-400 dark:placeholder-[#59636e] outline-none transition-colors focus:border-[#d6a83a]"
                />
              </div>

              {/* Message */}
              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-2 block text-xs font-medium text-slate-700 dark:text-[#aeb6c0]"
                >
                  Message <span className="text-[#d6a83a]">*</span>
                </label>

                <textarea
                  id="contact-message"
                  rows={6}
                  value={formData.message}
                  onChange={(event) =>
                    handleChange('message', event.target.value)
                  }
                  placeholder="Write your message here..."
                  className="w-full resize-none border-b border-slate-300 dark:border-[#3a424b] bg-transparent px-0 py-3 text-sm leading-7 text-slate-900 dark:text-[#f4f5f6] placeholder-slate-400 dark:placeholder-[#59636e] outline-none transition-colors focus:border-[#d6a83a]"
                />

                {errors.message && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
                    <AlertCircle className="h-3 w-3" />
                    {errors.message}
                  </p>
                )}
              </div>

              {/* Submit */}
              <div className="flex flex-col gap-5 border-t border-slate-200 dark:border-[#303841] pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-sm text-[11px] leading-5 text-slate-500 dark:text-[#69737e]">
                  Your message will be sent directly to {recipientEmail}.
                </p>

                <button
                  type="submit"
                  disabled={isSending}
                  className="group inline-flex items-center justify-center gap-2 bg-[#d6a83a] px-6 py-3 text-sm font-semibold text-[#12161b] shadow-sm transition-colors hover:bg-[#e2b94f] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSending ? (
                    <>
                      Sending...
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    <>
                      Send Message
                      <Send className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
};