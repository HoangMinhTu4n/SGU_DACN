import { MongoMemoryServer } from "mongodb-memory-server";

// Chạy binary mongod thật, DB tạm, tự dọn sau khi test xong.
export default async ({ provide }) => {
    const mongod = await MongoMemoryServer.create();
    provide("mongoUri", mongod.getUri("joychat_test"));

    return async () => {
        await mongod.stop();
    };
};
