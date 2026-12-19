import { useState } from "react";
import { ArrowUpRight, Mail } from "lucide-react";
import { STORE_CONFIG, buildWhatsAppUrl } from "../config/store";
import { submitInquiry } from "../lib/storefrontApi";
import { FadeIn } from "./FadeIn";

export function ContactSection() {
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [message, setMessage] = useState("");
  const [showValidation, setShowValidation] = useState(false);

  const composedText = [
    `Hello Flexal,`,
    name.trim() ? `Name: ${name.trim()}` : "",
    age.trim() ? `Age: ${age.trim()}` : "",
    message.trim() ? `Message: ${message.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappInquiryUrl = buildWhatsAppUrl(composedText);

  const isFormReady = name.trim().length > 0 && message.trim().length > 0;

  return (
    <section id="contact" className="py-20 md:py-28 bg-[#FEFEFE]">
      <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left Studio Info */}
        <FadeIn className="lg:col-span-5 space-y-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider text-[#4A2D1D]/65">
              Contact
            </p>
            <h2 className="font-['Inter',sans-serif] font-bold tracking-tight text-3xl md:text-4xl text-[#4A2D1D] text-balance">
              Direct ordering and Class Booking
            </h2>
            <p className="text-sm leading-relaxed text-[#4A2D1D]/75">
              For class bookings and enquiries, contact us using the email below.
            </p>
          </div>

          <div className="space-y-4 pt-2 border-t border-[#4A2D1D]/12 text-sm text-[#4A2D1D]/85">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#4A2D1D] mt-0.5 shrink-0" aria-hidden="true" />
              <a
                href={`mailto:${STORE_CONFIG.studioEmail}`}
                className="hover:underline underline-offset-4"
              >
                {STORE_CONFIG.studioEmail}
              </a>
            </div>
          </div>
        </FadeIn>

        {/* Right Inquiry Composer */}
        <FadeIn delay={0.1} className="lg:col-span-7 bg-[#FED5E6]/55 border border-[#F7BACA] rounded-2xl p-6 md:p-8 space-y-6">
          <div className="space-y-1">
            <h3 className="font-display text-2xl text-[#4A2D1D]">Send a WhatsApp Inquiry</h3>
            <p className="text-xs text-[#4A2D1D]/75">
              Complete the details below to open a pre-filled conversation with our team.
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-semibold text-[#4A2D1D] mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (showValidation) setShowValidation(false);
                  }}
                  placeholder="Lisa Gabriel"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D]"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-age"
                  className="block text-xs font-semibold text-[#4A2D1D] mb-1.5"
                >
                  Age
                </label>
                <input
                  id="contact-age"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={60}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="5-60"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-semibold text-[#4A2D1D] mb-1.5"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (showValidation) setShowValidation(false);
                }}
                placeholder="Leave a message"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] placeholder:text-[#4A2D1D]/40 focus:outline-none focus:border-[#4A2D1D] resize-none"
              />
            </div>

            {showValidation && !isFormReady && (
              <p className="text-xs font-medium text-[#4A2D1D]">
                Please enter your name and message before opening WhatsApp.
              </p>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-4">
              {isFormReady ? (
                <a
                  href={whatsappInquiryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void submitInquiry({ name, age, message });
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg transition-colors"
                >
                  <span>Continue to WhatsApp</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowValidation(true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg transition-colors cursor-pointer"
                >
                  <span>Continue to WhatsApp</span>
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <span className="text-xs text-[#4A2D1D]/60">
                Redirects directly to Flexal WhatsApp ordering
              </span>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
