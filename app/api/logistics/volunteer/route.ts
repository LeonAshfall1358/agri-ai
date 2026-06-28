import { NextResponse } from 'next/server';
import { prisma } from '../../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { routeId, volunteerName } = body;

    if (!routeId || !volunteerName) {
      return NextResponse.json({ error: 'Missing routeId or volunteerName' }, { status: 400 });
    }

    const route = await prisma.logisticsRoute.findUnique({
      where: { id: routeId },
    });
    if (!route) {
      return NextResponse.json({ error: 'Route not found' }, { status: 404 });
    }

    const nextStatus = route.status === 'pending_pickup' ? 'in_transit' : 'delivered';

    // If setting to delivered, we also transition the listing to delivered status
    const result = await prisma.$transaction(async (tx: any) => {
      const updatedRoute = await tx.logisticsRoute.update({
        where: { id: routeId },
        data: {
          status: nextStatus,
          volunteerName,
        },
      });

      if (nextStatus === 'delivered') {
        await tx.cropListing.update({
          where: { id: route.listingId },
          data: {
            status: 'delivered',
          },
        });
      }

      return updatedRoute;
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error volunteering/updating route:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update route' }, { status: 500 });
  }
}
