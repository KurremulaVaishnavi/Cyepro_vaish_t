import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Bot, Car, GitCompare, Layers, Sparkles } from "lucide-react";

const AI_CAPABILITIES = [
  {
    code: "A",
    title: "Hyundai Alcazar Feature Assistant",
    description:
      "Provides structured details for Engine, Transmission, Exterior, Interior, Safety, Comfort, Infotainment, Technology, Dimensions, and Performance from uploaded brochures.",
    sampleQuery: "What are the features and specifications of Hyundai Alcazar?",
    icon: Car,
  },
  {
    code: "B",
    title: "Alcazar vs Creta Comparison",
    description:
      "Builds a side-by-side comparison table across Engine, Transmission, Safety, Comfort, Technology, and Dimensions with key differences explained.",
    sampleQuery: "Compare Hyundai Alcazar and Hyundai Creta.",
    icon: GitCompare,
  },
  {
    code: "C",
    title: "Alcazar Variant Comparison",
    description:
      "Compares variants (Executive, Prestige, Platinum, Signature) across seating, safety, infotainment, and highlights variant-exclusive features.",
    sampleQuery: "What is the difference between Alcazar Signature and Prestige variants?",
    icon: Layers,
  },
  {
    code: "D",
    title: "Hyundai i20 vs Aura Recommendation",
    description:
      "Evaluates budget, daily usage, family size, comfort, performance, technology, and safety to provide a clear comparison and recommendation.",
    sampleQuery: "Compare Hyundai i20 and Hyundai Aura for daily office commute and a small family.",
    icon: Sparkles,
  },
  {
    code: "E",
    title: "General Vehicle Recommendation Agent",
    description:
      "Recommends suitable Hyundai models grounded in uploaded brochures based on customer needs, or asks clarifying follow-up questions when details are missing.",
    sampleQuery: "Which Hyundai vehicle is suitable for a family of six with high safety?",
    icon: Bot,
  },
];

export const CapabilitiesPage: React.FC = () => {
  const navigate = useNavigate();

  const handleTryInChat = (query: string) => {
    navigate(`/assistant?q=${encodeURIComponent(query)}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-hyundai-navy">4. AI Agent Capabilities</h1>
        <p className="text-sm text-slate-600 mt-1">
          Select any Hyundai consultant capability below to test it directly in AI Chat using your uploaded PDF brochures.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {AI_CAPABILITIES.map((cap) => {
          const Icon = cap.icon;
          return (
            <div
              key={cap.code}
              className="bg-white rounded-2xl p-6 shadow-card border border-slate-200/80 flex flex-col justify-between gap-4 hover:border-hyundai-blue transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-hyundai-sky text-hyundai-navy">
                    Capability {cap.code}
                  </span>
                  <Icon className="w-5 h-5 text-hyundai-blue" />
                </div>
                <h2 className="font-bold text-hyundai-navy text-base">{cap.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{cap.description}</p>
              </div>

              <button
                type="button"
                onClick={() => handleTryInChat(cap.sampleQuery)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-xs font-semibold transition-colors"
              >
                <span>Try in AI Chat</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
