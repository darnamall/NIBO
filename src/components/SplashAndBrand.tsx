import { useState } from 'react';
import { motion } from 'motion/react';
import { NIBO_IMAGES } from '../types/nibo';

export function NiboLogo({ size = 36 }: { size?: number }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-label="NIBO emblem"
        className="shrink-0 rounded-xl"
      >
        <rect width="64" height="64" rx="16" fill="#0B1220" />
        <rect x="11" y="16" width="42" height="32" rx="14" fill="#F4F6FA" />
        <rect x="17" y="23" width="30" height="18" rx="8" fill="#09182C" />
        <circle cx="26" cy="32" r="4.5" fill="#22D3EE" />
        <circle cx="38" cy="32" r="4.5" fill="#22D3EE" />
      </svg>
    );
  }

  return (
    <img
      src={NIBO_IMAGES.appIcon}
      alt="NIBO icon"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className="rounded-xl object-cover shrink-0 shadow-sm"
    />
  );
}

export function SplashScreen({ label, slogan }: { label: string; slogan: string }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090E1A] text-white px-6 text-center"
    >
      <motion.div
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center"
      >
        <div className="p-2 rounded-3xl bg-white/10 border border-white/10">
          <NiboLogo size={88} />
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight mt-6">NIBO</h1>
        <p className="text-sm text-slate-300 mt-2 max-w-xs">{slogan}</p>
        <p className="text-xs text-[#22D3EE] mt-8 font-medium">{label}</p>
      </motion.div>
    </motion.div>
  );
}
