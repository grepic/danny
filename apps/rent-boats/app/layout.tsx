import '@fontsource-variable/inter-tight';
import '@fontsource-variable/manrope';
import '../../../packages/ui/src/styles/base.css';
import './globals.css';
import { site } from './site';

export const viewport = site.viewport;
export const metadata = site.baseMetadata();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <site.Layout>{children}</site.Layout>;
}
