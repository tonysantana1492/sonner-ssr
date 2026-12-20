import 'sonner-ssr/presets.css';
import { Toaster } from 'sonner-ssr/json/next';
import { templates } from './templates';
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster templates={templates} />
      </body>
    </html>
  );
}
