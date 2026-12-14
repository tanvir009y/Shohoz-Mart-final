import './globals.css';
import { CartProvider } from '@/context/CartContext';
import StickyHeader from '@/components/StickyHeader';
import CartDrawer from '@/components/CartDrawer';
import FloatingCartButton from '@/components/FloatingCartButton';

export const metadata = {
  title: 'Shohoz Mart | Fresh Grocery Store',
  description: 'Order fresh groceries, daily essentials, and household items from Shohoz Mart.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          <StickyHeader />
          {children}
          <FloatingCartButton />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}