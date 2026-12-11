import { Mountain, ArrowRight, Compass, Leaf, TrendingDown, Sparkles } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useRef } from 'react';
import { PREFERENCE_VIDEOS } from "../lib/preferenceVideos" ;
import { Mail, MessageCircle } from 'lucide-react';
import { InstallAppModal } from "@/components/InstallAppModal" ;

interface LandingPageProps {
  onStart: () => void;
}

function TypewriterHeadline() {
  const line1 = "Discover the places";
  const line2 = "other apps miss.";
  const totalLength = line1.length + line2.length;

  const [count, setCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const speed = isDeleting ? 35 : 65;
    const delay =
      !isDeleting && count === totalLength
        ? 1800
        : isDeleting && count === 0
        ? 400
        : speed;

    const timer = setTimeout(() => {
      if (!isDeleting && count < totalLength) {
        setCount(count + 1);
      } else if (!isDeleting && count === totalLength) {
        setIsDeleting(true);
      } else if (isDeleting && count > 0) {
        setCount(count - 1);
      } else {
        setIsDeleting(false);
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [count, isDeleting, totalLength]);

  const typedLine1 = line1.slice(0, Math.min(count, line1.length));
  const typedLine2 = count > line1.length ? line2.slice(0, count - line1.length) : "";

  return (
    <span className="inline-block min-h-[2.3em]">
      {typedLine1}
      {count > line1.length && <br />}
      <span className="text-[#40916c]">{typedLine2}</span>
      <span className="animate-pulse font-normal text-[#40916c]">|</span>
    </span>
  );
}

function FlipCard({
  children,
  delay = 0,
  step = 0,
}: {
  children: React.ReactNode;
  delay?: number;
  step?: number;
}) {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFlipped(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, []);

  // Continuous 3.6s loop: Card 0 scans at 0s, Card 1 at 1.2s, Card 2 at 2.4s
  const scanDelay = 0.8 + step * 1.2;

  return (
    <div ref={cardRef} style={{ perspective: '1000px' }} className="h-full">
      <style>{`
        @keyframes verticalScanLoop {
          0% { transform: translateX(-120%); opacity: 0; }
          6% { opacity: 1; }
          28% { transform: translateX(120%); opacity: 1; }
          34%, 100% { transform: translateX(120%); opacity: 0; }
        }
      `}</style>

      <div
        style={{
          transformStyle: 'preserve-3d',
          transition: `transform 0.7s cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms`,
          transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
        }}
        className="relative w-full h-full"
      >
        {/* Front Side: Card Content + 90° Vertical Looping Light Beam */}
        <div
          style={{ backfaceVisibility: 'hidden' }}
          className="relative w-full h-full overflow-hidden rounded-2xl"
        >
          {children}

          {/* 90-degree vertical light ray in heading green (#1b4332) */}
          {flipped && (
            <div
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(27, 67, 50, 0.08) 38%, rgba(27, 67, 50, 0.28) 50%, rgba(27, 67, 50, 0.08) 62%, transparent 100%)',
                animation: `verticalScanLoop 3.6s ease-in-out ${scanDelay}s infinite`,
              }}
              className="pointer-events-none absolute inset-0 z-10"
            />
          )}
        </div>

        {/* Back Side: Blank Dark Green Cover Before Flip */}
        <div
          style={{
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
          }}
          className="absolute inset-0 rounded-2xl bg-[#1b4332] shadow-md"
        />
      </div>
    </div>
  );
}

function RankingStackSection() {
  // 0 = all expanded, 1 = Appreciation Gap stacked, 2 = Sustainability stacked, 3 = Crowd Pressure stacked
  const [step, setStep] = useState(0);
  const [isUnstacking, setIsUnstacking] = useState(false);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);

  // 30000 = 30 seconds per step (change to 3000 if you want a fast 3-second test)
  const INTERVAL_MS = 3000;

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;

    const timer = setTimeout(() => {
      if (!isUnstacking) {
        if (step < 3) {
          setStep(step + 1);
        } else {
          // Once all 3 have stacked, begin returning to original positions
          setIsUnstacking(true);
          setStep(2);
        }
      } else {
        if (step > 0) {
          setStep(step - 1);
        } else {
          // Once fully back to original state, stack again
          setIsUnstacking(false);
          setStep(1);
        }
      }
    }, INTERVAL_MS);

    return () => clearTimeout(timer);
  }, [inView, step, isUnstacking]);

  const cards = [
    {
      badge: '35%',
      badgeBg: 'bg-[#1b4332]',
      title: 'Preference Match',
      desc: 'How well the destination matches your chosen experiences, budget, and trip duration',
    },
    {
      badge: '30%',
      badgeBg: 'bg-[#2d6a4f]',
      title: 'Appreciation Gap',
      desc: 'Quality score minus popularity — surfaces places that are great but under-visited',
    },
    {
      badge: '20%',
      badgeBg: 'bg-[#52b788]',
      title: 'Sustainability',
      desc: 'Eco-infrastructure, local community involvement, and carrying capacity vs. footfall',
    },
    {
      badge: '-15%',
      badgeBg: 'bg-[#b07d4f]',
      title: 'Crowd Pressure',
      desc: 'Seasonal visitor load for your travel month — subtracted because fewer crowds means a better visit',
    },
  ];

  return (
    <div ref={sectionRef} className="relative flex flex-col items-center">
      <style>{`
        @keyframes blackBorderSweep {
          0% {
            border-color: rgba(27, 67, 50, 0.15);
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
          }
          25% {
            border-color: #000000;
            box-shadow: 0 0 0 3px #000000, 0 0 20px rgba(0, 0, 0, 0.35);
          }
          65% {
            border-color: #000000;
            box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.7);
          }
          100% {
            border-color: rgba(27, 67, 50, 0.25);
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12);
          }
        }
      `}</style>

      <div className="w-full max-w-2xl flex flex-col">
        {cards.map((card, idx) => {
          const isStacked = idx > 0 && step >= idx;
          const isActiveStep = idx > 0 && step === idx && !isUnstacking;

          return (
            <div
              key={card.title}
              style={{
                zIndex: idx + 1,
                // When stacked, pulls upward so only the top ~25% strip of the card below remains visible
                marginTop: idx === 0 ? '0px' : isStacked ? '-62px' : '16px',
                transition: 'margin-top 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1)',
                transform: isStacked ? 'scale(1.01)' : 'scale(1)',
                animation: isActiveStep ? 'blackBorderSweep 1.4s ease-out forwards' : 'none',
              }}
              className="flex items-center gap-4 p-4 sm:p-5 rounded-2xl bg-[#f8f9f7] border border-[#1b4332]/15 shadow-sm"
            >
              <div
                className={`${card.badgeBg} text-white font-semibold text-sm sm:text-base w-14 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm`}
              >
                {card.badge}
              </div>
              <div>
                <h3 className="font-semibold text-[#1b4332] text-base sm:text-lg">
                  {card.title}
                </h3>
                <p className="text-sm text-[#1b4332]/75 leading-snug mt-0.5">
                  {card.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


export function LandingPage({ onStart }: LandingPageProps) {
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const currentVideo = PREFERENCE_VIDEOS[activeVideoIndex];
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
   // Auto-cycles smoothly through your preference videos every 15 seconds
  useEffect(() => {
    if (PREFERENCE_VIDEOS.length <= 1) return;
    const timer = setInterval(() => {
      setActiveVideoIndex((prev) => (prev + 1) % PREFERENCE_VIDEOS.length);
    }, 15000);
    return () => clearInterval(timer);
  }, []);
  return (
      <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-b from-[#06271d] via-[#0a392a] to-[#06271d]">
      {/* FULL-SCREEN FIXED BACKGROUND VIDEO (Landing Page Only) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <video
          key={currentVideo.url}
          src={currentVideo.url}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className="h-full w-full object-cover brightness-105 contrast-105 transition-opacity duration-1000"
        />

        {/* Precision Radial Vignette: Keeps video vivid while protecting every letter */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at center, rgba(0, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0.22) 60%, rgba(0, 0, 0, 0.62) 100%)",
          }}
        />
      </div>

      {/* FOREGROUND CONTENT WRAPPER (Keeps all text, typewriter & flip cards sharp on top) */}
      <div className="relative z-10 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]">
      {/* Header */}
      <header className="px-6 py-5 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2.5">
          
          <img
  src="/logo.png"
  alt="TG Logo"
  className="w-10 h-10 rounded-xl object-cover border border-emerald-400/50 shadow-sm"
/>

          <span className="font-display text-xl font-semibold text-[#1b4332]">Tourist Guide</span>
        </div>
        <button
          onClick={onStart}
          className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#2d6a4f] hover:text-[#1b4332] transition-colors"
        >
          Start Planning <ArrowRight className="w-4 h-4" />
        </button>
      </header>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-6 pt-16 pb-12 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/70 backdrop-blur rounded-full border border-[#b7e4c7] mb-6 animate-fade-in opacity-0-init">
          <Leaf className="w-4 h-4 text-[#40916c]" />
          <span className="text-sm font-medium text-[#40916c]">Sustainable Tourism for INDIA, State by State</span>
        </div>

        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold text-[#1b4332] leading-[1.15] mb-5 animate-fade-in-up opacity-0-init delay-100">
           <TypewriterHeadline />
        </h1>

        <p className="text-lg text-[#4a5d52] max-w-2xl mx-auto leading-relaxed mb-8 animate-fade-in-up opacity-0-init delay-200">
          Most travel apps rank by popularity, sending everyone to the same crowded spots.
          We surface under-recognized destinations by balancing your preferences with
          appreciation gaps, sustainability, and crowd pressure — so every state's hidden gems
          finally get their moment.
        </p>

        <button
          onClick={onStart}
          className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#2d6a4f] text-white font-medium rounded-full hover:bg-[#1b4332] transition-all duration-200 shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] animate-fade-in-up opacity-0-init delay-300"
        >
          <Sparkles className="w-5 h-5" />
          Plan My Trip
        </button>
      </section>

      {/* Problem section */}
      <section className="max-w-5xl mx-auto px-6 py-12">
                <div className="grid md:grid-cols-3 gap-5">
          <FlipCard delay={50}>
            <ProblemCard
              icon={<TrendingDown className="w-6 h-6" />}
              title="The Overtourism Problem"
              description="Coorg, Hampi, and Mysore receive the lion's share of visitors. Popular apps amplify this — ranking by ratings pushes everyone to the same 5 spots."
              delay=""
            />
          </FlipCard>

          <FlipCard delay={500}>
            <ProblemCard
              icon={<Mountain className="w-6 h-6" />}
              title="Hidden Gems Buried"
              description="Yana Caves, Kudremukh, and the Sirsi region offer world-class experiences but rank low on popularity. Quality ≠ visibility in most algorithms."
              delay=""
            />
          </FlipCard>

          <FlipCard delay={1000}>
            <ProblemCard
              icon={<Leaf className="w-6 h-6" />}
              title="Our Approach"
              description="We score destinations on preference match, appreciation gap, sustainability, and crowd pressure — then show you the full breakdown transparently."
              delay=""
            />
          </FlipCard>
        </div>

      </section>

      {/* How it works */}
      <section className="max-w-4xl mx-auto px-6 py-12">
        <h2 className="font-display text-2xl font-semibold text-[#1b4332] text-center mb-8">
          How the ranking works
        </h2>
        <RankingStackSection />
      </section>

      {/* CTA footer */}
      <section className="max-w-3xl mx-auto px-6 py-16 text-center">
        <div className="bg-white/60 backdrop-blur rounded-3xl p-10 border border-[#b7e4c7]">
          <h3 className="font-display text-2xl font-semibold text-[#1b4332] mb-3">
            Ready to find your next destination?
          </h3>
          <p className="text-[#4a5d52] mb-6">
            Answer a few quick questions and we'll rank the best destinations in your chosen state for you.
          </p>
          <button
            onClick={onStart}
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#2d6a4f] text-white font-medium rounded-full hover:bg-[#1b4332] transition-all duration-200 shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
          >
            Plan My Trip <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </section>

            <footer className="relative z-10 border-t border-white/15 py-8 text-center text-sm text-gray-200">
        <div className="mb-4 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setShowEnquiry((prev) => !prev)}
            className="rounded-full border border-emerald-400/50 bg-emerald-600/80 px-5 py-2 text-sm font-semibold text-white shadow-md backdrop-blur-md transition hover:bg-emerald-500"
          >
            {showEnquiry ? "Close Enquiries" : "Any Query?"}
          </button>

          {showEnquiry && (
            <div className="mt-4 w-full max-w-sm rounded-2xl border border-white/20 bg-black/75 p-5 text-white shadow-xl backdrop-blur-lg">
              <p className="text-base font-semibold text-emerald-300">
                @Tourist-Guide
              </p>
              <p className="mt-0.5 text-xs text-gray-300">
                For any enquiry or feedback, reach out:
              </p>

              <div className="mt-4 flex flex-col gap-2.5">
                <a
  href="https://mail.google.com/mail/?view=cm&fs=1&to=edufun53@gmail.com&su=Tourist%20Guide%20Enquiry"
  target="_blank"
  rel="noopener noreferrer"
  className="flex items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/25"
>
  <Mail className="h-4 w-4 text-red-400" />
  <span>MAIL</span>
</a>
                <a
                  href="https://wa.me/919886557853"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600/90 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500"
                >
                  <MessageCircle className="h-4 w-4 text-white" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          )}
        </div>

        <p className="text-gray-300">
          Sustainable Tourism Recommendation &bull; India
        </p>
      </footer>
      
    
      {/* 👇 PASTE YOUR FLOATING BUTTON & MODAL RIGHT HERE */}
      {/* Floating Bottom-Left TG Logo Button (Landing Page Only) */}
      <button
        type="button"
        onClick={() => setShowInstallModal(true)}
        title="Install Tourist Guide App"
        className="fixed bottom-6 left-6 z-40 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-emerald-400/60 bg-[#06271d] shadow-2xl transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        <img
          src="/logo.png"
          alt="Install Tourist Guide App"
          className="h-full w-full object-cover"
        />
      </button>

      {/* Bottom-Sheet Install Modal */}
      <InstallAppModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />
     
        </div>
    </div>
  );
}

function ProblemCard({
  icon,
  title,
  description,
  delay,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  delay: string;
}) {
  return (
    <div
      className={`bg-white/70 backdrop-blur rounded-2xl p-6 border border-[#b7e4c7]/60 animate-fade-in-up opacity-0-init ${delay}`}
    >
      <div className="w-12 h-12 bg-[#d4e9d4] rounded-xl flex items-center justify-center text-[#2d6a4f] mb-4">
        {icon}
      </div>
      <h3 className="font-semibold text-[#1b4332] mb-2">{title}</h3>
      <p className="text-sm text-[#4a5d52] leading-relaxed">{description}</p>
    </div>
  );
}

function FormulaRow({
  weight,
  label,
  color,
  description,
}: {
  weight: string;
  label: string;
  color: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-4 bg-white/60 backdrop-blur rounded-xl p-4 border border-[#b7e4c7]/50">
      <div className={`flex-shrink-0 w-16 h-16 ${color} rounded-xl flex flex-col items-center justify-center text-white`}>
        <span className="text-lg font-bold">{weight}</span>
      </div>
      <div>
        <h4 className="font-semibold text-[#1b4332]">{label}</h4>
        <p className="text-sm text-[#4a5d52]">{description}</p>
      </div>
    </div>
  );
}
