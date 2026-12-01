import mongoose from "mongoose";

const isUnsupportedError = (error) => /transaction numbers are only allowed|does not support transactions|transactions are not supported/i
    .test(error?.message || "");

// MONGODB_TRANSACTIONS=true khi chạy replica set / Atlas.
// Với standalone local, tự fallback về compensating rollback trong caller.
export const withMongoTransaction = async (work) => {
    if (process.env.MONGODB_TRANSACTIONS !== "true") {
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
        if (!isUnsupportedError(error)) {
            throw error;
        }

        console.warn("MongoDB không hỗ trợ transaction, fallback compensating rollback");
        return work(null);
    } finally {
        await session.endSession();
    }
};
