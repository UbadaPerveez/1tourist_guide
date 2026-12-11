import React, { useEffect, useState } from "react";
import { Download, X, Compass, MapPin } from "lucide-react";

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function InstallAppModal({ isOpen, onClose }: InstallAppModalProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showManualHint, setShowManualHint] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
        onClose();
      }
    } else {
      setShowManualHint(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm transition-opacity">
      <div className="relative w-full max-w-md rounded-t-3xl bg-[#f7f4ef] px-6 pb-8 pt-4 text-center text-[#1a241f] shadow-2xl">
        {/* Top Drag Pill */}
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-gray-300" />

        {/* Close (X) Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-600 transition hover:bg-gray-100"
        >
          <X className="h-4 w-4" />
        </button>

        {/* 3-Tile Visual Showcase with TG Logo */}
        <div className="my-5 flex items-center justify-center gap-3">
          <div className="flex h-16 w-14 -rotate-6 items-center justify-center rounded-2xl border border-gray-200 bg-white shadow-sm">
            <Compass className="h-6 w-6 text-emerald-700" />
          </div>

          <div className="z-10 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-emerald-600/30 bg-[#06271d] shadow-md">
            <img
              src="/logo.png"
              alt="Tourist Guide Logo"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="flex h-16 w-14 rotate-6 items-center justify-center rounded-2xl border border-gray-200 bg-white shadow-sm">
            <MapPin className="h-6 w-6 text-emerald-700" />
          </div>
        </div>

        {/* Title & Subtitle */}
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
          TOURIST GUIDE INDIA APP
        </p>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#14211b]">
          Install and plan infinite trips
        </h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-gray-600">
          Keep hidden gems, audio guides, and smart itineraries one tap away on your phone.
        </p>

        {/* Fallback Instructions for Safari / Already Installed */}
        {showManualHint && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            Tap your browser&apos;s <strong>Share</strong> or <strong>Menu (⋮)</strong> button and select <strong>&ldquo;Add to Home Screen&rdquo;</strong> to install.
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#14211b] py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-[#1f332a]"
          >
            <Download className="h-5 w-5" />
            <span>Install app</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-[#ece7df] py-3 text-sm font-semibold text-gray-700 transition hover:bg-[#e2dbd0]"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
