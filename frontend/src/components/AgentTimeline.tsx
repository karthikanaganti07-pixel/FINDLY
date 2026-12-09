import React from 'react';
import {
  Bot,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  GitCompareArrows,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { AgentTimelineStep } from '../types';

export const AGENT_IDENTITIES: Record<
  string,
  { code: string; role: string; icon: React.ReactNode; blockClass: string }
> = {
  'Intake Agent': {
    code: 'AG-01',
    role: 'INTAKE',
    icon: <ClipboardCheck className="w-4 h-4 text-[#171717]" />,
    blockClass: 'bg-[#F5F0E6] text-[#171717]',
  },
  'Image Intelligence Agent': {
    code: 'AG-02',
    role: 'VISION',
    icon: <Camera className="w-4 h-4 text-white" />,
    blockClass: 'bg-[#244BFF] text-white',
  },
  'Matchmaking Agent': {
    code: 'AG-03',
    role: 'MATCH',
    icon: <GitCompareArrows className="w-4 h-4 text-[#171717]" />,
    blockClass: 'bg-[#D5FF3F] text-[#171717]',
  },
  'Ownership Verification Agent': {
    code: 'AG-04',
    role: 'VERIFY',
    icon: <ShieldCheck className="w-4 h-4 text-[#D5FF3F]" />,
    blockClass: 'bg-[#171717] text-[#D5FF3F]',
  },
  'Recovery Coordinator Agent': {
    code: 'AG-05',
    role: 'RECOVER',
    icon: <Truck className="w-4 h-4 text-white" />,
    blockClass: 'bg-[#244BFF] text-white',
  },
};

export const AgentTimeline: React.FC<{ steps: AgentTimelineStep[]; title?: string }> = ({
  steps,
  title = '5-Agent Autonomous Execution Log',
}) => {
  if (!steps || steps.length === 0) {
    return null;
  }

  return (
    <div className="nb-box p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b-2 border-[#171717]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-display font-bold uppercase tracking-tight text-[#171717]">
              {title}
            </h3>
            <p className="font-mono-tech text-[11px] text-[#171717]/65 uppercase">
              Verified backend multi-agent orchestration trace
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase">
          <CheckCircle2 className="w-3.5 h-3.5" /> {steps.length} STEPS LOGGED
        </span>
      </div>

      <ol className="relative border-l-[2.5px] border-[#171717] ml-4 space-y-4">
        {steps.map((step, idx) => {
          const identity = AGENT_IDENTITIES[step.agent_name] || {
            code: `AG-0${step.step_order}`,
            role: 'AGENT',
            icon: <Bot className="w-4 h-4 text-[#171717]" />,
            blockClass: 'bg-white text-[#171717]',
          };
          return (
            <li key={`${step.id}-${idx}`} className="ml-6">
              <span
                className={`absolute -left-[17px] flex items-center justify-center w-8 h-8 border-2 border-[#171717] shadow-[2px_2px_0px_#171717] ${identity.blockClass}`}
              >
                {identity.icon}
              </span>
              <div className="border-2 border-[#171717] bg-[#F5F0E6]/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase ${identity.blockClass}`}
                    >
                      {identity.code} · {identity.role}
                    </span>
                    <span className="font-mono-tech text-[11px] font-bold text-[#171717]">
                      {step.agent_name}
                    </span>
                  </div>
                  <span className="font-mono-tech text-[10px] text-[#171717]/60">
                    {new Date(step.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="text-sm font-display font-bold text-[#171717]">{step.action}</div>
                <p className="text-xs text-[#171717]/80 mt-1 leading-relaxed">{step.summary}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
