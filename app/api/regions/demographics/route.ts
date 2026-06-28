import { NextResponse } from 'next/server';
import { prisma } from '../../../utils/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, field, val } = body;

    if (!id || !field || val === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Supported fields for update
    const allowedFields = ['population', 'povertyRate', 'dominantDiet', 'scarcityIndex'];
    if (!allowedFields.includes(field)) {
      return NextResponse.json({ error: 'Invalid update field' }, { status: 400 });
    }

    const updated = await prisma.region.update({
      where: { id },
      data: {
        [field]: field === 'dominantDiet' ? val : Number(val),
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error('Error updating region demographics:', error);
    return NextResponse.json({ error: error?.message || 'Failed to update region demographics' }, { status: 500 });
  }
}
