import { NextResponse } from 'next/server';
import { db } from '@/lib/firebaseAdmin';

export async function GET() {
  try {
    const snapshot = await db.collection('orders').get();

    let totalSales = 0;
    let totalOrders = 0;
    const deliveredOrders = [];
    const cancelledOrders = [];
    const pendingOrAcceptedOrders = [];

    snapshot.forEach(doc => {
      const order = { id: doc.id, ...doc.data() };
      totalOrders++;

      if (order.status === 'delivered') {
        totalSales += Number(order.grandTotal || 0);
        deliveredOrders.push(order);
      } else if (order.status === 'cancelled') {
        cancelledOrders.push(order);
      } else {
        pendingOrAcceptedOrders.push(order);
      }
    });

    return NextResponse.json({
      success: true,
      summary: {
        totalSales,
        totalOrders,
        deliveredCount: deliveredOrders.length,
        cancelledCount: cancelledOrders.length,
        activeCount: pendingOrAcceptedOrders.length,
      },
      history: {
        deliveredOrders,
        cancelledOrders,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
