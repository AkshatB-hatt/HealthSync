import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

// Standalone script support: Load .env.local if running outside Next.js lifecycle (e.g. CLI testing)
if (!process.env.MONGODB_URI) {
  try {
    const envPath = path.resolve(process.cwd(), '.env.local');
    if (fs.existsSync(envPath)) {
      const envConfig = fs.readFileSync(envPath, 'utf8');
      envConfig.split('\n').forEach(line => {
        const parts = line.split('=');
        if (parts.length >= 2) {
          const key = parts[0].trim();
          const value = parts.slice(1).join('=').trim().replace(/^['"]|['"]$/g, '');
          if (key && !key.startsWith('#')) {
            process.env[key] = value;
          }
        }
      });
    }
  } catch (err: any) {
    console.warn('[MONGODB] Warning loading .env.local manually:', err.message);
  }
}

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI environment variable is missing in .env.local');
}

/*
  DNS-over-HTTPS (DoH) RESOLVER:
  Next.js route handlers run inside a Node.js process where the local network router or ISP DNS
  may block/refuse SRV lookup queries. This function contacts Google's secure DNS over HTTPS API
  to resolve shard hosts and reconstructs a standard mongodb:// string.
*/
async function resolveSrvToStandardUri(srvUri: string): Promise<string> {
  if (!srvUri.startsWith('mongodb+srv://')) {
    return srvUri;
  }

  try {
    // Parse credentials and host
    const matches = srvUri.match(/mongodb\+srv:\/\/([^:]+):([^@]+)@([^/?#]+)(.*)/);
    if (!matches) return srvUri;

    const [_, user, pwd, host, rest] = matches;
    const srvRecordName = `_mongodb._tcp.${host}`;
    
    console.log(`[MONGODB DNS-HTTPS] Resolving SRV records for ${host} via Google DoH...`);
    const dnsUrl = `https://dns.google/resolve?name=${encodeURIComponent(srvRecordName)}&type=SRV`;
    const res = await fetch(dnsUrl);
    
    if (!res.ok) {
      throw new Error(`Google DNS API returned status: ${res.status}`);
    }

    const data = await res.json();
    if (!data.Answer || data.Answer.length === 0) {
      throw new Error('No SRV answer records returned from Google DNS');
    }

    // Extract hosts and ports from data fields
    const hostsList = data.Answer.map((ans: any) => {
      const parts = ans.data.split(' ');
      const port = parts[2];
      const target = parts[3].replace(/\.$/, ''); // remove trailing dot
      return `${target}:${port}`;
    }).join(',');

    // Reconstruct standard mongodb:// URI with SSL and replica parameters
    const standardUri = `mongodb://${user}:${pwd}@${hostsList}/${rest || ''}`;
    const separator = standardUri.includes('?') ? '&' : '?';
    
    const finalUri = `${standardUri}${separator}ssl=true&authSource=admin`;
    console.log('[MONGODB DNS-HTTPS] SRV resolved. Connecting via standard replica uri.');
    return finalUri;
  } catch (err: any) {
    console.warn('[MONGODB DNS-HTTPS FAILED] Fallback resolution failed. Using raw URI:', err.message);
    return srvUri;
  }
}

const globalWithMongo = global as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
  _cachedStandardUri?: string;
};

// Fast connection helper that caches the resolved replica URI
async function connectToMongo(uri: string): Promise<MongoClient> {
  const options = {
    connectTimeoutMS: 5000,
    socketTimeoutMS: 30000
  };

  // If we already resolved the SRV to standard URI previously, use it directly
  if (globalWithMongo._cachedStandardUri) {
    const client = new MongoClient(globalWithMongo._cachedStandardUri, options);
    await client.connect();
    return client;
  }

  // 1. Try standard connection
  try {
    const client = new MongoClient(uri, options);
    await client.connect();
    return client;
  } catch (err: any) {
    // 2. If SRV resolution failed (e.g. ECONNREFUSED on local network DNS), resolve via DoH and cache
    try {
      const resolvedUri = await resolveSrvToStandardUri(uri);
      globalWithMongo._cachedStandardUri = resolvedUri;
      const client = new MongoClient(resolvedUri, options);
      await client.connect();
      return client;
    } catch (fallbackErr: any) {
      console.error('[MONGODB Connection Error]:', fallbackErr.message);
      throw fallbackErr;
    }
  }
}

const rawUri: string = process.env.MONGODB_URI;

if (!globalWithMongo._mongoClientPromise) {
  globalWithMongo._mongoClientPromise = connectToMongo(rawUri);
}

const clientPromise: Promise<MongoClient> = globalWithMongo._mongoClientPromise;

export default clientPromise;
