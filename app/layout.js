import './globals.css';

export const metadata = {
  title: 'THE BACKROOMS — Уровень 0',
  description: '3D-хоррор в лиминальных пространствах бэкрумсов',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
