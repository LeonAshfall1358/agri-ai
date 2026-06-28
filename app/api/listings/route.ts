import { NextResponse } from 'next/server';
import { prisma } from '../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { farmerName, cropName, quantityTons, pricePerTon, harvestDate, location, regionId, phone } = body;

    if (!farmerName || !cropName || !quantityTons || !harvestDate || !location || !regionId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const listing = await prisma.cropListing.create({
      data: {
        farmerName,
        cropName,
        quantityTons: Number(quantityTons),
        pricePerTon: Number(pricePerTon),
        harvestDate,
        location,
        regionId,
        phone: phone || '+1 (555) 000-0000',
        status: 'available',
      },
    });

    return NextResponse.json(listing);
  } catch (error: any) {
    console.error('Error creating listing:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create listing' }, { status: 500 });
  }
}
