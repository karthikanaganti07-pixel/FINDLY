import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  GitCompareArrows,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import { Logo } from '../components/Logo';

interface PublicStats {
  total_lost: number;
  total_found: number;
  total_matches: number;
  recovered_count: number;
  recovery_rate: number;
  avg_confidence: number;
  ai_provider: string;
  stories: Array<{
    id: number;
    item_title: string;
    category: string;
    location: string;
    confidence: number;
    image_url?: string | null;
    summary: string;
  }>;
}

export const LandingPage: React.FC = () => {
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    api
      .get<PublicStats>('/api/public/stats')
      .then(setStats)
      .catch(() => {});
  }, []);

  const agentCards = [
    {
      code: 'AG-01',
      name: 'Intake Agent',
      icon: <ClipboardCheck className="w-5 h-5" />,
      block: 'bg-white text-[#171717]',
      accent: 'bg-[#F5F0E6]',
      desc: 'Normalizes descriptions, extracts brands/colors, and flags missing clues.',
    },
    {
      code: 'AG-02',
      name: 'Image Intelligence',
      icon: <Camera className="w-5 h-5" />,
      block: 'bg-[#244BFF] text-white',
      accent: 'bg-[#171717] text-[#D5FF3F]',
      desc: 'Runs Gemini Vision or perceptual dHash + RGB profiling on uploaded photos.',
    },
    {
      code: 'AG-03',
      name: 'Matchmaking Agent',
      icon: <GitCompareArrows className="w-5 h-5" />,
      block: 'bg-[#D5FF3F] text-[#171717]',
      accent: 'bg-[#171717] text-white',
      desc: 'Computes 5-factor weighted scores across image, text, attributes, map & time.',
    },
    {
      code: 'AG-04',
      name: 'Verification Agent',
      icon: <ShieldCheck className="w-5 h-5" />,
      block: 'bg-[#171717] text-white',
      accent: 'bg-[#D5FF3F] text-[#171717]',
      desc: 'Generates sealed ownership challenges and flags suspicious claims.',
    },
    {
      code: 'AG-05',
      name: 'Recovery Coordinator',
      icon: <Truck className="w-5 h-5" />,
      block: 'bg-white text-[#171717]',
      accent: 'bg-[#244BFF] text-white',
      desc: 'Orchestrates alerts, handover pickup codes, and verified physical returns.',
    },
  ];

  const capabilities = [
    {
      num: '01',
      title: 'Weighted Multi-Signal Matching',
      desc: 'Combines visual similarity (30%), semantic text (25%), attributes (20%), campus map distance (15%), and time (10%).',
    },
    {
      num: '02',
      title: 'Zero-Leak Private Verification',
      desc: 'Finder secrets remain locked. Claimants must answer protected questions before an admin approves release.',
    },
    {
      num: '03',
      title: 'Campus Sector Intelligence',
      desc: 'Interactive SVG campus map computes real building-to-building proximity across campus zones.',
    },
    {
      num: '04',
      title: 'Human-in-the-Loop Governance',
      desc: 'AI confidence is never proof of ownership. Every release requires administrator review and a handover code.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F0E6] text-[#171717]">
      {/* HERO SECTION */}
      <section className="nb-grid-bg border-b-[2.5px] border-[#171717] py-12 sm:py-18 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Editorial Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#D5FF3F] border-2 border-[#171717] shadow-[3px_3px_0px_#171717] font-mono-tech text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI LOST &amp; FOUND INTELLIGENCE PLATFORM</span>
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-[4.25rem] font-bold uppercase leading-[0.98] tracking-tight text-[#171717]">
              Lost something?{' '}
              <span className="inline-block bg-[#244BFF] text-white px-3 py-1 border-[2.5px] border-[#171717] shadow-[5px_5px_0px_#171717] mt-1">
                We&apos;ll find it.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#171717]/85 max-w-xl leading-relaxed font-medium">
              FINDLY replaces manual lost-and-found registers with five autonomous AI agents—connecting
              item photography, campus location proximity, and private ownership verification to get
              belongings back home fast.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/report-lost"
                className="nb-btn nb-btn-cobalt px-6 py-3.5 text-sm uppercase"
              >
                <span>Report Lost Item</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/report-found"
                className="nb-btn nb-btn-lime px-6 py-3.5 text-sm uppercase"
              >
                <span>Report Found Item</span>
              </Link>
              <Link
                to="/auth"
                className="nb-btn nb-btn-white px-5 py-3.5 text-sm uppercase"
              >
                <span>Try Live Demo</span>
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-5 font-mono-tech text-[11px] font-bold uppercase text-[#171717]/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#244BFF]" /> 5-Agent Pipeline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#244BFF]" /> Sealed Verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#244BFF]" /> Campus Map Proximity
              </span>
            </div>
          </motion.div>

          {/* Right Asymmetric Neo-Brutalist Live Match Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="nb-box-lg overflow-hidden bg-white">
              {/* Header Bar */}
              <div className="px-5 py-3.5 bg-[#171717] text-white border-b-2 border-[#171717] flex items-center justify-between">
                <span className="font-mono-tech text-xs font-bold uppercase tracking-wider">
                  LIVE MATCH TELEMETRY // AG-03
                </span>
                <span className="px-2.5 py-0.5 bg-[#D5FF3F] text-[#171717] font-mono-tech text-xs font-bold">
                  94% MATCH
                </span>
              </div>

              <div className="p-5 space-y-4">
                {/* Split Lost vs Found Block */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-[#F5F0E6] border-2 border-[#171717]">
                    <div className="inline-block px-2 py-0.5 bg-[#171717] text-white font-mono-tech text-[10px] font-bold uppercase mb-2">
                      LOST REPORT
                    </div>
                    <div className="font-display font-bold text-sm text-[#171717]">
                      Black Samsung Smartphone
                    </div>
                    <div className="font-mono-tech text-[11px] text-[#171717]/70 mt-1">
                      Central Library · 2F
                    </div>
                  </div>
                  <div className="p-3.5 bg-[#244BFF] text-white border-2 border-[#171717]">
                    <div className="inline-block px-2 py-0.5 bg-[#D5FF3F] text-[#171717] font-mono-tech text-[10px] font-bold uppercase mb-2">
                      FOUND REPORT
                    </div>
                    <div className="font-display font-bold text-sm">
                      Black Samsung Phone
                    </div>
                    <div className="font-mono-tech text-[11px] text-white/80 mt-1">
                      Library Desk · Same Day
                    </div>
                  </div>
                </div>

                {/* Signal Bars */}
                <div className="space-y-2.5 pt-1">
                  {[
                    { label: 'VISUAL & COLOR (30%)', val: 92, bar: 'bg-[#D5FF3F]' },
                    { label: 'SEMANTIC TEXT (25%)', val: 95, bar: 'bg-[#244BFF]' },
                    { label: 'CAMPUS MAP & TIME (25%)', val: 98, bar: 'bg-[#171717]' },
                  ].map((s) => (
                    <div key={s.label}>
                      <div className="flex justify-between font-mono-tech text-[11px] font-bold mb-1">
                        <span>{s.label}</span>
                        <span>{s.val}%</span>
                      </div>
                      <div className="h-3 w-full bg-[#F5F0E6] border-2 border-[#171717]">
                        <div
                          className={`h-full border-r-2 border-[#171717] ${s.bar}`}
                          style={{ width: `${s.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t-2 border-[#171717] flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] font-bold uppercase text-[#171717]/70">
                    AI SCORE ≠ OWNERSHIP PROOF
                  </span>
                  <Link
                    to="/matches"
                    className="font-display text-xs font-bold uppercase text-[#244BFF] hover:underline inline-flex items-center gap-1"
                  >
                    INSPECT MATCHES <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* HIGH-CONTRAST TELEMETRY STATS STRIP */}
      <section className="bg-[#171717] text-white border-b-[2.5px] border-[#171717]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { label: 'LOST ITEMS TRACKED', value: stats ? `${stats.total_lost}` : '10' },
            { label: 'FOUND ITEMS INDEXED', value: stats ? `${stats.total_found}` : '9' },
            { label: 'AI MATCHES GENERATED', value: stats ? `${stats.total_matches}` : '15' },
            { label: 'VERIFIED RECOVERIES', value: stats ? `${stats.recovered_count}` : '3' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="border-2 border-white/25 p-4 bg-[#171717] flex flex-col justify-between"
            >
              <div className="font-mono-tech text-[11px] font-bold text-[#F5F0E6]/70 uppercase tracking-wider">
                {stat.label}
              </div>
              <div className="font-display text-4xl font-bold text-[#D5FF3F] mt-2">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FIVE AI AGENTS VISUAL IDENTITY SECTION */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-block px-2.5 py-1 bg-[#244BFF] text-white border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase mb-3">
              MULTI-AGENT ARCHITECTURE
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
              Five Specialized Agents. One Pipeline.
            </h2>
          </div>
          <p className="text-sm text-[#171717]/75 max-w-md font-medium">
            Every lost or found submission triggers a deterministic, auditable 5-agent workflow—no black boxes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {agentCards.map((ag) => (
            <div
              key={ag.code}
              className={`border-2 border-[#171717] shadow-[4px_4px_0px_#171717] p-5 flex flex-col justify-between ${ag.block}`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span
                    className={`px-2 py-0.5 border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase ${ag.accent}`}
                  >
                    {ag.code}
                  </span>
                  {ag.icon}
                </div>
                <h3 className="font-display text-base font-bold uppercase leading-tight">
                  {ag.name}
                </h3>
                <p className="text-xs mt-2 leading-relaxed opacity-85">{ag.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* EDITORIAL CAPABILITIES GRID */}
      <section className="border-y-[2.5px] border-[#171717] bg-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="inline-block px-2.5 py-1 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase">
                BUILT FOR TRUST
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase leading-tight">
                Bold Intelligence. Strict Verification.
              </h2>
              <p className="text-sm text-[#171717]/75 leading-relaxed">
                Designed for universities, conferences, and public venues—works completely locally
                with built-in computer vision and semantic matching or upgrades automatically with Gemini.
              </p>
              <Link
                to="/matches"
                className="nb-btn nb-btn-black px-5 py-3 text-xs uppercase"
              >
                Explore Discovery Board <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {capabilities.map((c) => (
                <div key={c.num} className="nb-box-cream nb-box-hover p-5">
                  <div className="font-mono-tech text-xs font-bold text-[#244BFF] mb-2">
                    /{c.num}
                  </div>
                  <h3 className="font-display text-base font-bold uppercase">{c.title}</h3>
                  <p className="text-xs text-[#171717]/80 mt-2 leading-relaxed">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* RECOVERY STORIES */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase">Verified Recoveries</h2>
            <p className="font-mono-tech text-xs text-[#171717]/70 uppercase mt-1">
              LIVE RECOVERED RECORDS FROM FINDLY DATABASE
            </p>
          </div>
          <Link to="/matches" className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase">
            View All Matches <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(stats?.stories || []).map((story) => (
            <div key={story.id} className="nb-box nb-box-hover overflow-hidden flex flex-col">
              {story.image_url && (
                <div className="h-44 bg-[#F5F0E6] border-b-2 border-[#171717] overflow-hidden">
                  <img
                    src={resolveMediaUrl(story.image_url)}
                    alt={story.item_title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="px-2.5 py-0.5 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase">
                      RECOVERED · {Math.round(story.confidence)}% AI
                    </span>
                    <span className="font-mono-tech text-[11px] font-bold uppercase text-[#171717]/60">
                      {story.category}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold uppercase">{story.item_title}</h3>
                  <p className="text-xs text-[#171717]/80 mt-2 leading-relaxed">{story.summary}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#171717] text-white border-t-[2.5px] border-[#171717] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <Logo size="sm" showTagline darkBg />
          <div className="font-mono-tech text-xs text-[#F5F0E6]/80 sm:text-right space-y-1">
            <div className="text-[#D5FF3F] font-bold uppercase">
              LOST SOMETHING? WE&apos;LL FIND IT.
            </div>
            <div>FINDLY // MULTI-AGENT LOST &amp; FOUND INTELLIGENCE</div>
          </div>
        </div>
      </footer>
    </div>
  );
};
