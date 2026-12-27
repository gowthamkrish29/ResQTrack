import mongoose from 'mongoose';

export const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/resqtrack';

  try {
    console.log(`[Database] Connecting to local MongoDB at ${mongoURI}...`);
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[Database] Successfully connected to Local MongoDB: ${mongoURI}`);
  } catch (err) {
    console.error(`[Database] Failed to connect to Local MongoDB at ${mongoURI}: ${err.message}`);
    console.error('[Database] Ensure the local MongoDB service is running on 127.0.0.1:27017.');
    process.exit(1);
  }
};

export const closeDB = async () => {
  await mongoose.disconnect();
};
