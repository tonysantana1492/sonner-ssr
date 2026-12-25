import { Toaster } from 'sonner-ssr/next';
import { templates } from './templates';
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster realtime visibleToasts={4} templates={templates} />
      </body>
    </html>
  );
}
