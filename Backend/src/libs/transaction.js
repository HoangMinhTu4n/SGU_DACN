import mongoose from "mongoose";
import { config } from "../config/index.js";

const isUnsupportedError = (error) => /transaction numbers are only allowed|does not support transactions|transactions are not supported/i
    .test(error?.message || "");

// MONGODB_TRANSACTIONS=true khi chạy replica set / Atlas.
// Với standalone local, caller tự compensating rollback.
// QUAN TRỌNG: không tự chạy lại `work` khi transaction unsupported. Callback có
// thể đã có side-effect (emit, Cloudinary...); chạy lại sẽ lặp side-effect.
export const withMongoTransaction = async (work) => {
    if (!config.transactionsEnabled) {
        return work(null);
    }

    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result;
    } catch (error) {
        if (isUnsupportedError(error)) {
            throw new Error(
                "MONGODB_TRANSACTIONS=true nhưng MongoDB không hỗ trợ transaction. "
                + "Hãy dùng replica set/Atlas hoặc đặt MONGODB_TRANSACTIONS=false.",
            );
        }
        throw error;
    } finally {
        await session.endSession();
    }
};
