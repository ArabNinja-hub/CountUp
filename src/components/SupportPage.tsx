import React from 'react';
import { ArrowLeft, Mail, Phone, MessageCircle, Sparkles } from 'lucide-react';

const phone = '+260962838581';
const whatsappUrl = `https://wa.me/260962838581?text=${encodeURIComponent('i need help with my shop settings')}`;

export const SupportPage: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <main className="min-h-screen bg-slate-50 px-4 py-6 sm:px-6">
    <div className="mx-auto max-w-2xl">
      <button
        onClick={onClose}
        className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-slate-600 hover:bg-white"
        aria-label="Back"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <header className="bg-gradient-to-br from-emerald-950 to-emerald-800 px-6 py-8 text-white sm:px-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-100">
            <Sparkles className="h-3.5 w-3.5" /> CountUp Support
          </span>
          <h1 className="mt-4 text-3xl font-black tracking-tight">Something not working?</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-emerald-100">
            Get in touch and we’ll help you get your shop back on track.
          </p>
        </header>
        <div className="grid gap-3 p-5 sm:p-8">
          <a
            href="mailto:countupworks@gmail.com"
            className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/50"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Mail className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Email
              </span>
              <span className="mt-1 block font-bold text-slate-900">countupworks@gmail.com</span>
            </span>
          </a>
          <a
            href="tel:+260962838581"
            className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-slate-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/50"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Phone className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Phone
              </span>
              <span className="mt-1 block font-bold text-slate-900">{phone}</span>
            </span>
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[76px] items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 hover:bg-emerald-100"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-xs font-bold uppercase tracking-wider text-emerald-800">
                WhatsApp
              </span>
              <span className="mt-1 block font-bold text-slate-900">{phone}</span>
              <span className="mt-1 block text-xs text-slate-600">
                Message us about your shop settings
              </span>
            </span>
            <span className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-extrabold text-white">
              Chat now
            </span>
          </a>
        </div>
      </section>
    </div>
  </main>
);
