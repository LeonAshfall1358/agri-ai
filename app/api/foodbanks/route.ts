import { NextResponse } from 'next/server';
import { prisma } from '../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, regionId, beneficiariesCount, contactPerson, urgentlyNeededCrops } = body;

    if (!name || !regionId || !contactPerson) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const newFb = await prisma.foodBank.create({
      data: {
        name,
        regionId,
        beneficiariesCount: Number(beneficiariesCount),
        contactPerson,
        urgentlyNeededCrops: urgentlyNeededCrops || [],
      },
    });

    return NextResponse.json(newFb);
  } catch (error: any) {
    console.error('Error creating food bank:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create food bank' }, { status: 500 });
  }
}
