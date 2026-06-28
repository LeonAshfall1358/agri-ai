import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { Signer } from '@aws-sdk/rds-signer';
import fs from 'fs';
import path from 'path';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let prismaInstance: PrismaClient;

if (globalForPrisma.prisma) {
  prismaInstance = globalForPrisma.prisma;
} else {
  let pool: Pool;

  console.log('db.ts: process.cwd() is', process.cwd());
  const caPaths = [
    path.resolve(process.cwd(), 'global-bundle.pem'),
    path.resolve(process.cwd(), 'agrilink-ai/global-bundle.pem'),
    path.resolve(__dirname, '../../../global-bundle.pem'),
    path.resolve(__dirname, '../../global-bundle.pem'),
    path.resolve(__dirname, '../global-bundle.pem'),
    path.resolve(__dirname, 'global-bundle.pem'),
  ];
  let caContent: string | null = null;
  for (const p of caPaths) {
    const exists = fs.existsSync(p);
    console.log(`db.ts: checking path ${p} - exists: ${exists}`);
    if (exists) {
      caContent = fs.readFileSync(p).toString();
      break;
    }
  }

  const sslConfig: any = {
    rejectUnauthorized: true,
  };
  if (caContent) {
    sslConfig.ca = caContent;
    console.log('db.ts: Successfully loaded CA content.');
  } else {
    sslConfig.rejectUnauthorized = false; // Fallback if cert file is missing
    console.log('db.ts: WARNING: CA content not found, using rejectUnauthorized: false fallback');
  }

  if (process.env.USE_IAM_AUTH === 'true') {
    const host = process.env.DB_HOST || 'database-1.cluster-c2hg2o8287sq.us-east-1.rds.amazonaws.com';
    const port = Number(process.env.DB_PORT || '5432');
    const user = process.env.DB_USER || 'postgres';
    const database = process.env.DB_NAME || 'postgres';
    const region = process.env.AWS_REGION || 'us-east-1';

    const signer = new Signer({
      region,
      hostname: host,
      port,
      username: user,
    });

    pool = new Pool({
      host,
      port,
      user,
      database,
      ssl: sslConfig,
      password: async () => {
        return await signer.getAuthToken();
      },
    });
  } else {
    let connectionString = process.env.DATABASE_URL;
    if (connectionString) {
      connectionString = connectionString.split('?')[0];
    }
    pool = new Pool({
      connectionString,
      ssl: sslConfig,
    });
  }

  pool.on('error', (err) => {
    console.error('db.ts: Unexpected error on idle pg client', err);
  });

  const adapter = new PrismaPg(pool);
  
  prismaInstance = new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = prismaInstance;
  }
}

export const prisma = prismaInstance;


