const mongoose = require("mongoose");

const connectMongo = async (mongoUri) => {
  if (!mongoUri) {
    const err = new Error("Missing required environment variable: MONGO_URI");
    err.statusCode = 500;
    throw err;
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });
  return mongoose;
};

module.exports = {
  connectMongo,
};

