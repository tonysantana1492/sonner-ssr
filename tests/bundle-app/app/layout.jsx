import { Toaster } from 'sonner-ssr/next';

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
