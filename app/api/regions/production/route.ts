import { NextResponse } from 'next/server';
import { prisma } from '../../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { regionId, cropName, val } = body;

    if (!regionId || !cropName || val === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const upserted = await prisma.regionProduction.upsert({
      where: {
        regionId_cropName: {
          regionId,
          cropName,
        },
      },
      update: {
        productionTons: Number(val),
      },
      create: {
        regionId,
        cropName,
        productionTons: Number(val),
      },
    });

    return NextResponse.json(upserted);
  } catch (error: any) {
    console.error('Error updating region production:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update region production' }, { status: 500 });
  }
}
