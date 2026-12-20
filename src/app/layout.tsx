import type { ReactNode } from 'react';
import '../../design/tokens.css';
import './styles/event.css';
import './styles/screens.css';

export const metadata = { title: 'Seats' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
