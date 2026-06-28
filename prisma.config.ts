import { Signer } from '@aws-sdk/rds-signer';
import "dotenv/config";
import { defineConfig } from "prisma/config";

let databaseUrl = process.env.DATABASE_URL;

if (process.env.USE_IAM_AUTH === 'true') {
  const host = process.env.DB_HOST || 'database-1.cluster-c2hg2o8287sq.us-east-1.rds.amazonaws.com';
  const port = Number(process.env.DB_PORT || '5432');
  const user = process.env.DB_USER || 'postgres';
  const region = process.env.AWS_REGION || 'us-east-1';
  const dbName = process.env.DB_NAME || 'postgres';

  try {
    const signer = new Signer({
      region,
      hostname: host,
      port,
      username: user,
    });
    const token = await signer.getAuthToken();
    const encodedToken = encodeURIComponent(token);
    databaseUrl = `postgresql://${user}:${encodedToken}@${host}:${port}/${dbName}?sslmode=verify-full&sslrootcert=global-bundle.pem`;
  } catch (err) {
    console.error('Failed to generate AWS RDS IAM Auth Token using SDK:', err);
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});


