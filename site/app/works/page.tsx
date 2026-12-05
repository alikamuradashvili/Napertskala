import type { Metadata } from 'next';
import WorksGallery from './works-gallery';

export const metadata: Metadata = {
  title: 'შესრულებული ნამუშევრები | Napertskala',
  description: 'ნაპერწკალას შესრულებული სამუშაოების ფოტოები: შედუღება, ლაზერული ჭრა და სხვა მომსახურება.',
  alternates: { canonical: '/works' },
  openGraph: { title: 'შესრულებული ნამუშევრები | Napertskala', url: '/works', type: 'website' },
};

export default function WorksPage() { return <WorksGallery />; }