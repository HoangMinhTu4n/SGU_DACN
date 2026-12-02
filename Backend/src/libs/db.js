import mongoose from "mongoose";
import { logger } from "./logger.js";

export const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
        logger.info("MongoDB connected");
    } catch (error) {
        logger.error("MongoDB connection error", { error });
        process.exit(1);
    }
};

export const disconnectDB = async () => {
    try {
        await mongoose.disconnect();
        logger.info("MongoDB disconnected");
    } catch (error) {
        logger.error("MongoDB disconnect error", { error });
    }
};
