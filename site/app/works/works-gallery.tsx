'use client';

import Image from 'next/image';
import { Camera, Languages, Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import AccountLink from '@/components/account-link';
import PhotoLightbox, { type GalleryPhoto } from '@/components/photo-lightbox';
import { categoriesForWork, uniqueWorkPhotos, workCategories, type WorkCategory } from '@/lib/work-categories';
import { builtInServicePhotos, parseHiddenBuiltInPhotos, serviceOptions, serviceVisibilityKey, type ServiceSlug } from '@/lib/services';

type Upload = { id: string; url: string; filename: string; alt_ka: string; alt_en: string };
type Cms = { settings: Record<string, string>; galleries: Partial<Record<ServiceSlug, Upload[]>> };
type WorkPhoto = GalleryPhoto & { service: ServiceSlug; categories: WorkCategory[] };

export default function WorksGallery() {
  const [lang, setLang] = useState<'ka' | 'en'>('ka');
  const [cms, setCms] = useState<Cms | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<ServiceSlug | 'all'>('all');
  const [selected, setSelected] = useState<number | null>(null);
  const [topic, setTopic] = useState<WorkCategory | 'all'>('all');
  useEffect(() => {
    let live = true;
    fetch('/api/site').then((response) => { if (!response.ok) throw new Error('Gallery unavailable'); return response.json(); })
      .then((value: unknown) => { if (!value || typeof value !== 'object' || !('settings' in value) || !('galleries' in value)) throw new Error('Invalid gallery response'); if (live) setCms(value as Cms); })
      .catch(() => { if (live) setFailed(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);
  const hidden = new Set(parseHiddenBuiltInPhotos(cms?.settings?.hidden_builtin_photos));
  const enabled = serviceOptions.filter((service) => service.slug !== 'towing' && cms?.settings?.[serviceVisibilityKey(service.slug)] !== 'false');
  const photos: WorkPhoto[] = cms ? uniqueWorkPhotos(enabled.flatMap((service) => [
    ...builtInServicePhotos[service.slug].filter((photo) => !hidden.has(photo.src)).map((photo) => ({ ...photo, service: service.slug })),
    ...(cms.galleries?.[service.slug] ?? []).map((photo) => ({ src: photo.url, filename: photo.filename, ka: photo.alt_ka || photo.filename, en: photo.alt_en || photo.filename, service: service.slug })),
  ]).map((photo) => ({ ...photo, categories: categoriesForWork(photo, photo.service) }))) : [];
  const servicePhotos = filter === 'all' ? photos : photos.filter((photo) => photo.service === filter);
  const visible = topic === 'all' ? servicePhotos : servicePhotos.filter((photo) => photo.categories.includes(topic));
  const topics = workCategories.filter((category) => category.always || photos.some((photo) => photo.categories.includes(category.id)));
  const categories = enabled.filter((service) => photos.some((photo) => photo.service === service.slug));
  const title = lang === 'ka' ? 'შესრულებული ნამუშევრები' : 'Completed work';
  const logo = cms?.settings?.logo_media_id ? `/api/media/${cms.settings.logo_media_id}` : '/logo.jpg';
  return <main className="min-h-screen bg-[#090a0b] text-white">
    <header className="border-b border-white/10 bg-[#0d0e10]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 lg:px-8">
        <a href="/" aria-label="Napertskala home" className="flex items-center gap-3"><Image src={logo} alt="Napertskala" width={44} height={44} unoptimized={logo.startsWith('/api/')} className="h-11 w-11 rounded-full border border-orange-400/30 object-cover" /><strong className="text-lg">ნაპერწკალა</strong></a>
        <div className="flex items-center gap-2"><button type="button" aria-label="Change language" onClick={() => setLang(lang === 'ka' ? 'en' : 'ka')} className="flex h-11 items-center gap-2 rounded-full border border-white/15 px-4 text-sm font-bold hover:border-orange-400"><Languages className="h-4 w-4" />{lang === 'ka' ? 'EN' : 'ქარ'}</button><AccountLink lang={lang} className="rounded-full bg-orange-500 px-4 py-3 text-sm font-bold text-black" /></div>
      </div>
    </header>
    <section className="relative overflow-hidden border-b border-white/10 bg-[radial-gradient(ellipse_at_top_right,rgba(249,115,22,.15),transparent_65%)] px-5 py-14 sm:py-20 lg:px-8">
      <div className="mx-auto max-w-7xl"><a href="/" className="text-sm font-bold text-orange-300 hover:text-white">{lang === 'ka' ? 'მთავარ გვერდზე დაბრუნება' : 'Back to homepage'}</a><div className="mt-8 flex items-center gap-3 text-orange-400"><Camera className="h-6 w-6" /><span className="text-sm font-bold">Napertskala</span></div><h1 className="mt-5 max-w-4xl text-4xl font-black leading-tight tracking-tight sm:text-6xl">{title}</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-400">{lang === 'ka' ? 'ჩვენი სამუშაოების ფოტოები ერთ სივრცეში. აირჩიეთ სამუშაოს ტიპი და დააჭირეთ ფოტოს სრულად სანახავად.' : 'Explore our projects in one place. Choose a type of work and select a photo to view it in full.'}</p></div>
    </section>
    <section className="mx-auto max-w-7xl px-5 py-10 sm:py-14 lg:px-8">
      <p className="mb-3 text-sm font-bold text-zinc-400">{lang === 'ka' ? 'მიმართულება' : 'Service'}</p><div className="mb-6 flex flex-wrap gap-2" role="group" aria-label={lang === 'ka' ? 'ნამუშევრების ფილტრი' : 'Filter work'}>
        {[{ slug: 'all' as const, labelKa: 'ყველა', label: 'All work' }, ...categories].map((category) => <button type="button" key={category.slug} data-work-filter={category.slug} aria-pressed={filter === category.slug} onClick={() => { setSelected(null); setFilter(category.slug); }} className={`min-h-11 rounded-full border px-4 py-2 text-sm font-bold transition ${filter === category.slug ? 'border-orange-500 bg-orange-500 text-black' : 'border-white/15 bg-white/5 text-zinc-300 hover:border-orange-400'}`}>{lang === 'ka' ? category.labelKa : category.label}</button>)}
      </div>
      <p className="mb-3 text-sm font-bold text-zinc-400">{lang === 'ka' ? 'ნამუშევრის ტიპი' : 'Type of work'}</p>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label={lang === 'ka' ? 'ნამუშევრების თემები' : 'Work topics'}>
        <button type="button" data-work-topic="all" aria-pressed={topic === 'all'} onClick={() => { setSelected(null); setTopic('all'); }} className={`min-h-11 rounded-xl border px-3.5 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-orange-400 ${topic === 'all' ? 'border-orange-500 bg-orange-500 text-black' : 'border-white/15 bg-white/5 text-zinc-300 hover:border-orange-400'}`}>{lang === 'ka' ? 'ყველა ტიპი' : 'All types'} <span className="ml-1.5 text-xs opacity-70">{servicePhotos.length}</span></button>
        {topics.map((category) => {
          const count = servicePhotos.filter((photo) => photo.categories.includes(category.id)).length;
          return <button type="button" key={category.id} data-work-topic={category.id} aria-pressed={topic === category.id} onClick={() => { setSelected(null); setTopic(category.id); }} className={`min-h-11 rounded-xl border px-3.5 py-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-orange-400 ${topic === category.id ? 'border-orange-500 bg-orange-500 text-black' : 'border-white/15 bg-white/5 text-zinc-300 hover:border-orange-400'}`}>{category[lang]} <span className="ml-1.5 text-xs opacity-70">{count}</span></button>;
        })}
      </div>
      {loading ? <p role="status" className="py-16 text-center text-zinc-400">{lang === 'ka' ? 'ფოტოები იტვირთება…' : 'Loading photos…'}</p> : failed ? <div role="alert" className="rounded-3xl border border-white/10 p-10 text-center"><p>{lang === 'ka' ? 'ფოტოების ჩატვირთვა ვერ მოხერხდა. სცადეთ ხელახლა.' : 'Photos could not be loaded. Please try again.'}</p><button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-full bg-orange-500 px-6 py-3 font-bold text-black">{lang === 'ka' ? 'ხელახლა ცდა' : 'Try again'}</button></div> : visible.length === 0 ? <div className="rounded-3xl border border-white/10 p-10 text-center text-zinc-400"><p>{lang === 'ka' ? 'ამ კატეგორიაში ფოტოები ჯერ არ არის დამატებული.' : 'No photos have been added in this category yet.'}</p><button type="button" onClick={() => { setFilter('all'); setTopic('all'); }} className="mt-5 min-h-11 rounded-full border border-orange-500/40 px-5 py-2 text-sm font-bold text-orange-300 hover:bg-orange-500 hover:text-black">{lang === 'ka' ? 'ყველა ნამუშევრის ნახვა' : 'View all work'}</button></div> : <>
        <p className="mb-5 text-sm text-zinc-400" aria-live="polite">{visible.length} {lang === 'ka' ? 'ფოტო' : 'photos'}</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visible.map((photo, index) => {
          const service = serviceOptions.find((item) => item.slug === photo.service)!;
          return <article key={`${photo.service}-${photo.src}-${index}`} data-work-service={photo.service} data-work-topics={photo.categories.join(' ')} className="overflow-hidden rounded-3xl border border-white/10 bg-[#111214]">
            <button type="button" data-work-photo onClick={() => setSelected(index)} aria-label={`${lang === 'ka' ? 'ფოტოს გახსნა' : 'Open photo'}: ${photo[lang]}`} className="group relative block aspect-[4/3] w-full overflow-hidden bg-black text-left focus-visible:outline-2 focus-visible:outline-orange-400"><Image src={photo.src} alt={photo[lang]} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition duration-500 group-hover:scale-105" unoptimized={photo.src.startsWith('/api/')} /><span className="absolute right-3 bottom-3 grid h-10 w-10 place-items-center rounded-full bg-black/75 text-white"><Maximize2 className="h-5 w-5" /></span></button>
            <div className="p-5"><a href={`/services/${photo.service}`} className="text-sm font-bold text-orange-300 hover:text-white">{lang === 'ka' ? service.labelKa : service.label}</a><h2 className="mt-2 text-base font-bold leading-7">{photo[lang]}</h2></div>
          </article>;
        })}</div>
      </>}
    </section>
    <footer className="border-t border-white/10 px-5 py-8 text-center text-sm text-zinc-400"><a href="/" className="hover:text-orange-400">{lang === 'ka' ? 'მთავარი გვერდი' : 'Homepage'}</a><span className="mx-4">·</span><a href="/privacy" className="hover:text-orange-400">{lang === 'ka' ? 'კონფიდენციალურობა' : 'Privacy'}</a></footer>
    <PhotoLightbox photos={visible} index={selected} lang={lang} onChange={setSelected} onClose={() => setSelected(null)} />
  </main>;
}