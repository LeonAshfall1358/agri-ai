import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { listingId, foodBankId } = body;

    if (!listingId || !foodBankId) {
      return NextResponse.json({ error: 'Missing listingId or foodBankId' }, { status: 400 });
    }

    const listing = await prisma.cropListing.findUnique({
      where: { id: listingId },
    });
    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const foodBank = await prisma.foodBank.findUnique({
      where: { id: foodBankId },
      include: { region: true },
    });
    if (!foodBank) {
      return NextResponse.json({ error: 'Food bank not found' }, { status: 404 });
    }

    const toLocation = `${foodBank.name}, ${foodBank.region?.name || 'Local Center'}`;

    // Update listing and create logistics route in a transaction
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updatedListing = await tx.cropListing.update({
        where: { id: listingId },
        data: {
          status: 'claimed',
          claimedBy: foodBank.name,
        },
      });

      const newRoute = await tx.logisticsRoute.create({
        data: {
          listingId: listing.id,
          cropName: listing.cropName,
          quantityTons: listing.quantityTons,
          fromLocation: listing.location,
          toLocation,
          status: 'pending_pickup',
        },
      });

      return { listing: updatedListing, route: newRoute };
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('Error claiming listing:', error);
    return NextResponse.json({ error: error?.message || 'Failed to claim listing' }, { status: 500 });
  }
}
