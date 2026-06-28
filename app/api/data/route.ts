import { NextResponse } from 'next/server';
import { prisma } from '../../utils/db';

export async function GET() {
  try {
    const regions = await prisma.region.findMany({
      orderBy: { id: 'asc' },
    });

    const listings = await prisma.cropListing.findMany({
      orderBy: { id: 'desc' },
    });

    const foodBanks = await prisma.foodBank.findMany({
      orderBy: { id: 'asc' },
    });

    const logistics = await prisma.logisticsRoute.findMany({
      orderBy: { id: 'desc' },
    });

    const rawProduction = await prisma.regionProduction.findMany();

    // Map raw production list to Record<string, Record<string, number>>
    // format: { [regionId]: { [cropName]: productionTons } }
    const regionProduction: Record<string, Record<string, number>> = {};
    for (const prod of rawProduction) {
      if (!regionProduction[prod.regionId]) {
        regionProduction[prod.regionId] = {};
      }
      regionProduction[prod.regionId][prod.cropName] = prod.productionTons;
    }

    return NextResponse.json({
      regions,
      listings,
      foodBanks,
      logistics,
      regionProduction,
    });
  } catch (error: any) {
    console.error('Error fetching data:');
    console.dir(error, { depth: null });
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch data' },
      { status: 500 }
    );
  }
}
