'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

export type GalleryPhoto = { src: string; ka: string; en: string };

export default function PhotoLightbox({ photos, index, lang, onChange, onClose }: {
  photos: GalleryPhoto[]; index: number | null; lang: 'ka' | 'en';
  onChange: (index: number) => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<number | null>(null);
  const open = index !== null && photos.length > 0;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!open) { if (element.open) element.close(); return; }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!element.open) element.showModal();
    return () => { document.body.style.overflow = previousOverflow; if (element.open) element.close(); };
  }, [open]);
  const active = index === null ? 0 : Math.min(index, photos.length - 1);
  const photo = photos[active];
  const move = (step: number) => onChange((active + step + photos.length) % photos.length);
  return <dialog ref={dialog} data-testid="photo-lightbox"
    aria-label={lang === 'ka' ? 'ფოტოს დათვალიერება' : 'Photo viewer'}
    className="fixed inset-0 m-auto w-[96vw] max-w-7xl max-h-[96dvh] overflow-visible border-0 bg-transparent p-0 text-white backdrop:bg-black/95 backdrop:backdrop-blur-sm"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    onKeyDown={(event) => { if (event.key === 'ArrowLeft' && photos.length > 1) { event.preventDefault(); move(-1); } if (event.key === 'ArrowRight' && photos.length > 1) { event.preventDefault(); move(1); } }}>
    {photo && <div className="relative rounded-2xl bg-[#101113] shadow-2xl">
      <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3">
        <span className="text-sm font-bold text-zinc-300" aria-live="polite">{active + 1} / {photos.length}</span>
        <button type="button" autoFocus onClick={onClose} aria-label={lang === 'ka' ? 'ფოტოს დახურვა' : 'Close photo'} className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-orange-500 hover:text-black focus-visible:outline-2 focus-visible:outline-orange-400"><X /></button>
      </div>
      <figure onTouchStart={(event) => { touch.current = event.touches.length === 1 ? event.touches[0].clientX : null; }} onTouchEnd={(event) => {
        if (touch.current !== null && event.changedTouches.length && photos.length > 1) {
          const distance = touch.current - event.changedTouches[0].clientX;
          if (Math.abs(distance) > 60) move(distance > 0 ? 1 : -1);
        }
        touch.current = null;
      }}>
        <img key={photo.src} src={photo.src} alt={photo[lang]} draggable={false} className="h-[65dvh] min-h-48 w-full object-contain sm:h-[72dvh]" />
        <figcaption className="border-t border-white/10 px-5 py-4 text-center text-base leading-6" aria-live="polite">{photo[lang]}</figcaption>
      </figure>
      {photos.length > 1 && <>
        <button type="button" onClick={() => move(-1)} aria-label={lang === 'ka' ? 'წინა დიდი ფოტო' : 'Previous large photo'} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/75 hover:bg-orange-500 hover:text-black sm:left-4"><ChevronLeft /></button>
        <button type="button" onClick={() => move(1)} aria-label={lang === 'ka' ? 'შემდეგი დიდი ფოტო' : 'Next large photo'} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/75 hover:bg-orange-500 hover:text-black sm:right-4"><ChevronRight /></button>
      </>}
    </div>}
  </dialog>;
}